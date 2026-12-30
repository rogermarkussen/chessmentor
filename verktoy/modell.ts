import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export function spor<T>(bestilling: string, skjema: object, cwd: string, skriv: boolean): T {
  const tmp = mkdtempSync(join(tmpdir(), 'chessmentor-modell-'))
  try {
    const skjemaFil = join(tmp, 'skjema.json')
    const svarFil = join(tmp, 'svar.json')
    writeFileSync(skjemaFil, JSON.stringify(skjema))
    const r = spawnSync(
      'codex',
      [
        'exec',
        '-m',
        'gpt-6.3-astra',
        '-c',
        'model_reasoning_effort=medium',
        '--ephemeral',
        '--ignore-user-config',
        '--skip-git-repo-check',
        '-s',
        skriv ? 'workspace-write' : 'read-only',
        '-C',
        cwd,
        '--output-schema',
        skjemaFil,
        '-o',
        svarFil,
        '-',
      ],
      { input: bestilling, encoding: 'utf8', timeout: 20 * 60_000, maxBuffer: 1e8 },
    )
    if (r.status !== 0) throw new Error(`Modellen svarte ikke: ${(r.stderr || String(r.error)).slice(-800)}`)
    return JSON.parse(readFileSync(svarFil, 'utf8')) as T
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}
