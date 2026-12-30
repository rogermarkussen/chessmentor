import { execFileSync, spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const repo = 'rogermarkussen/chessmentor'
export const sporMappe = process.env.CHESSMENTOR_SPOR ?? join(homedir(), '.local/state/chessmentor')
export const sporFil = join(sporMappe, 'hendelser.jsonl')

export type Hendelse = {
  tid: string
  oppgave: string
  type: string
  nokkel?: string
  hva: string
  kostnad?: string
  årsak?: string
  alvorlig?: boolean
}

export function skrivSpor(h: Omit<Hendelse, 'tid'>) {
  if (process.env.CI) return
  mkdirSync(sporMappe, { recursive: true })
  appendFileSync(sporFil, `${JSON.stringify({ tid: new Date().toISOString(), ...h })}\n`)
}

export function lesSpor(): Hendelse[] {
  if (!existsSync(sporFil)) return []
  return readFileSync(sporFil, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Hendelse)
}

export function kjor(kommando: string, args: string[], cwd = process.cwd()): string {
  return execFileSync(kommando, args, { cwd, encoding: 'utf8', maxBuffer: 1e8 }).trim()
}

export function git(...args: string[]): string {
  return kjor('git', args)
}

export function gren(): string {
  return git('branch', '--show-current') || 'HEAD'
}

export type Resultat = { navn: string; kode: number; ut: string; ms: number }

export function kjorSteg(navn: string, kommando: string, args: string[]): Promise<Resultat> {
  const start = Date.now()
  return new Promise((ferdig) => {
    const p = spawn(kommando, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let ut = ''
    p.stdout.on('data', (d) => {
      ut += d
    })
    p.stderr.on('data', (d) => {
      ut += d
    })
    p.on('error', (e) => ferdig({ navn, kode: 127, ut: String(e), ms: Date.now() - start }))
    p.on('close', (kode) => ferdig({ navn, kode: kode ?? 1, ut, ms: Date.now() - start }))
  })
}

export function rapporter(hvor: string, resultater: Resultat[]) {
  for (const r of resultater) {
    console.log(`${r.kode === 0 ? '✓' : '✗'} ${r.navn} (${(r.ms / 1000).toFixed(1)} s)`)
    if (r.kode !== 0) console.log(r.ut)
  }
  const feil = resultater.filter((r) => r.kode !== 0)
  for (const r of feil) {
    skrivSpor({ oppgave: gren(), type: `${hvor} rød`, nokkel: r.navn, hva: r.ut.slice(-600) })
  }
  return feil.length === 0
}

export function stopp(oppgave: string, nokkel: string, hva: string): never {
  skrivSpor({ oppgave, type: 'stoppet', nokkel, hva })
  console.error(`STOPPET: ${hva}`)
  process.exit(1)
}
