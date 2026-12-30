import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'

const flagg = [
  '-p',
  '--safe-mode',
  '--no-session-persistence',
  '--model',
  'opus',
  '--effort',
  'low',
  '--output-format',
  'json',
  '--tools',
  '',
]

export function spørClaude(system: string, bestilling: string, ms = 30_000): Promise<string> {
  const { ANTHROPIC_API_KEY: _nøkkel, ANTHROPIC_AUTH_TOKEN: _token, ...env } = process.env
  return new Promise((ferdig, feil) => {
    const p = spawn(process.env.CHESSMENTOR_CLAUDE ?? 'claude', [...flagg, '--system-prompt', system], {
      env,
      cwd: tmpdir(),
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: ms,
    })
    let ut = ''
    let logg = ''
    p.stdout.on('data', (d) => {
      ut += d
    })
    p.stderr.on('data', (d) => {
      logg += d
    })
    p.on('error', feil)
    p.stdin.on('error', () => {})
    p.on('close', (kode) => {
      if (kode !== 0) return feil(new Error(`claude avsluttet med ${kode}: ${(logg || ut).slice(-300)}`))
      try {
        const svar = JSON.parse(ut)
        if (svar.is_error || typeof svar.result !== 'string') throw new Error(String(svar.result))
        ferdig(svar.result)
      } catch (e) {
        feil(e instanceof Error ? e : new Error(String(e)))
      }
    })
    p.stdin.end(bestilling)
  })
}
