import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { git, kjor, lesSpor, repo, skrivSpor, sporMappe, stopp } from './felles.ts'
import { spor } from './modell.ts'

const oppgave = process.argv[2]
if (!oppgave || !/^\d+$/.test(oppgave)) {
  console.error('Bruk: pnpm kontroll <nummeret på saken>')
  process.exit(1)
}
if (git('status', '--porcelain')) stopp(oppgave, 'urent tre', 'Alt må være sjekket inn før kontrollen.')
const avvist = lesSpor().filter((h) => h.oppgave === oppgave && h.type === 'avvist').length
if (avvist >= 2) stopp(oppgave, 'avvist to ganger', 'Oppgaven er avvist to ganger. Roger avgjør.')

git('fetch', '-q', 'origin', 'main')
const sha = git('rev-parse', 'HEAD')
const base = git('merge-base', 'origin/main', sha)
const sak = kjor('gh', [
  'issue',
  'view',
  oppgave,
  '-R',
  repo,
  '--json',
  'title,body',
  '-q',
  '.title+"\\n\\n"+.body',
])
const regler = git('show', 'origin/main:.agents/skills/kontroll/SKILL.md')
const tidligere = lesSpor()
  .filter((h) => h.oppgave === oppgave && h.type === 'avvist')
  .map((h) => h.hva)

const tmp = mkdtempSync(join(tmpdir(), 'chessmentor-kontroll-'))
const kopi = join(tmp, 'kopi')
type Dom = { dom: 'godkjent' | 'avvist'; konklusjon: string; funn: string[]; merknader: string[] }
let dom: Dom
try {
  git('worktree', 'add', '-q', '--detach', kopi, sha)
  kjor('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], kopi)
  dom = spor<Dom>(
    `${regler}

# Oppgaven
${sak}

# Endringen
Du står i en egen arbeidskopi av ${sha}. Se endringen med \`git diff ${base} ${sha}\`.
Beviset er testene i tests/ og e2e/. Du kan kjøre \`pnpm sjekk\` og \`pnpm exec vitest run\`. Nettleseren virker kanskje ikke i sandkassen, og GitHub kjører den før landing. Ikke avvis på grunn av begrensninger i sandkassen.
${tidligere.length ? `\n# Funn fra forrige runde\nSe bare på om disse er rettet:\n${tidligere.join('\n')}` : ''}

Svar på norsk bokmål. "funn" er bare feil som kan gjenskapes. Alt annet er "merknader".`,
    {
      type: 'object',
      additionalProperties: false,
      required: ['dom', 'konklusjon', 'funn', 'merknader'],
      properties: {
        dom: { type: 'string', enum: ['godkjent', 'avvist'] },
        konklusjon: { type: 'string' },
        funn: { type: 'array', items: { type: 'string' } },
        merknader: { type: 'array', items: { type: 'string' } },
      },
    },
    kopi,
    true,
  )
} finally {
  git('worktree', 'remove', '--force', kopi)
  rmSync(tmp, { recursive: true, force: true })
}

const mappe = join(sporMappe, 'dommer')
mkdirSync(mappe, { recursive: true })
writeFileSync(join(mappe, `${sha}.json`), JSON.stringify({ oppgave, sha, ...dom }, null, 2))
skrivSpor({
  oppgave,
  type: dom.dom,
  nokkel: 'kontroll',
  hva: dom.funn.length ? dom.funn.join('\n') : dom.konklusjon,
})
console.log(`${dom.dom.toUpperCase()} ${sha.slice(0, 8)}: ${dom.konklusjon}`)
for (const f of dom.funn) console.log(`FUNN: ${f}`)
for (const m of dom.merknader) console.log(`Merknad: ${m}`)
process.exit(dom.dom === 'godkjent' ? 0 : 1)
