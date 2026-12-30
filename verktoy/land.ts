import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as vent } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { git, gren, kjor, lesSpor, repo, skrivSpor, sporMappe, stopp } from './felles.ts'
import { svekkelser } from './vern.ts'

git('fetch', '-q', 'origin', 'main')
if (!process.env.CHESSMENTOR_LAND_FRA_MAIN) {
  const tmp = mkdtempSync(join(tmpdir(), 'chessmentor-land-'))
  const arkiv = execFileSync('git', ['archive', 'origin/main', 'verktoy', 'package.json'])
  execFileSync('tar', ['x', '-C', tmp], { input: arkiv })
  const r = spawnSync('node', [join(tmp, 'verktoy/land.ts'), ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: { ...process.env, CHESSMENTOR_LAND_FRA_MAIN: '1' },
  })
  rmSync(tmp, { recursive: true, force: true })
  process.exit(r.status ?? 1)
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { godkjent: { type: 'string' }, sperreendring: { type: 'string' } },
})
const oppgave = positionals[0]
if (!oppgave) {
  console.error('Bruk: pnpm land <sak> [--godkjent "<Rogers ord>"] [--sperreendring "<Rogers ord>"]')
  process.exit(1)
}

const grenen = gren()
const sha = git('rev-parse', 'HEAD')
const hoved = git('rev-parse', 'origin/main')
if (grenen === 'main' || grenen === 'HEAD') stopp(oppgave, 'feil gren', 'Land fra en egen gren.')
if (git('status', '--porcelain')) stopp(oppgave, 'urent tre', 'Alt må være sjekket inn.')
if (git('merge-base', hoved, sha) !== hoved)
  stopp(oppgave, 'gammel gren', 'Grenen mangler det nyeste på main.')

const { nivå, kontroll } = JSON.parse(git('show', 'origin/main:verktoy/autonomi.json'))
const svekket = svekkelser(hoved, sha, kontroll !== false)
if (svekket.length && !values.sperreendring) {
  stopp(oppgave, 'svekket sperre', `Roger må godkjenne endringen i sperrene:\n${svekket.join('\n')}`)
}

if (kontroll !== false) {
  const domFil = join(sporMappe, 'dommer', `${sha}.json`)
  if (!existsSync(domFil)) stopp(oppgave, 'mangler kontroll', `Ingen har kontrollert ${sha.slice(0, 8)}.`)
  const dom = JSON.parse(readFileSync(domFil, 'utf8'))
  if (dom.dom !== 'godkjent' || dom.sha !== sha || dom.oppgave !== oppgave) {
    stopp(oppgave, 'ikke godkjent', 'Kontrollen har ikke godkjent denne versjonen for denne saken.')
  }
}

if (nivå === 1 && !values.godkjent)
  stopp(oppgave, 'mangler godkjenning', 'På nivå 1 godkjenner Roger hver landing.')

git('push', '-q', '--force-with-lease', 'origin', `HEAD:refs/heads/${grenen}`)
const frist = Date.now() + 15 * 60_000
const krav = ['sjekk', 'bevis']
for (;;) {
  const svar = JSON.parse(kjor('gh', ['api', `repos/${repo}/commits/${sha}/check-runs`])).check_runs as {
    name: string
    status: string
    conclusion: string | null
  }[]
  const tilstand = krav.map((k) => svar.find((s) => s.name === k))
  const rød = tilstand.find((t) => t?.status === 'completed' && t.conclusion !== 'success')
  if (rød) stopp(oppgave, `${rød.name} på GitHub`, `${rød.name} svarte ${rød.conclusion} på GitHub.`)
  if (tilstand.every((t) => t?.conclusion === 'success')) break
  if (Date.now() > frist) stopp(oppgave, 'svar mangler', 'GitHub svarte ikke innen 15 minutter.')
  await vent(5000)
}

if (kontroll !== false) {
  kjor('gh', [
    'api',
    `repos/${repo}/statuses/${sha}`,
    '-f',
    'state=success',
    '-f',
    'context=kontroll',
    '-f',
    'description=Godkjent av en annen modell',
  ])
}
git('push', '-q', 'origin', `${sha}:refs/heads/main`)
skrivSpor({ oppgave, type: 'landet', nokkel: sha.slice(0, 8), hva: values.godkjent ?? `nivå ${nivå}` })
kjor('gh', ['issue', 'close', oppgave, '-R', repo, '-c', `Landet i ${sha}`])
git('fetch', '-q', 'origin', 'main')
git('push', '-q', 'origin', '--delete', grenen)
console.log(`LANDET ${sha.slice(0, 8)} på main`)

const alle = lesSpor()
const siden = alle.slice(alle.findLastIndex((h) => h.type === 'runde') + 1)
if (siden.filter((h) => h.type === 'landet').length >= 10 || siden.some((h) => h.alvorlig)) {
  spawnSync('node', ['verktoy/runde.ts'], { stdio: 'inherit' })
}
