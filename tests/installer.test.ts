import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { motorSti } from '../src/tjener/stier.ts'

test('den installerte kopien starter uten repoet og ligger i programmenyen', {
  timeout: 40_000,
}, async () => {
  const hjem = mkdtempSync(join(tmpdir(), 'chessmentor-hjem-'))
  const data = join(hjem, 'data')
  mkdirSync(data)
  const env = {
    ...process.env,
    HOME: hjem,
    CHESSMENTOR_DATA: data,
    CHESSMENTOR_MOTOR: motorSti(),
    CHESSMENTOR_UTEN_SYSTEMD: '1',
    PATH: `${process.env.PATH}:/med 100%/bin`,
  }
  const port = 41_000 + (process.pid % 10_000)
  try {
    for (let i = 0; i < 2; i++) execFileSync('node', ['src/oppsett/installer.ts'], { env, stdio: 'pipe' })
    const snarvei = readFileSync(join(hjem, '.local/share/applications/chessmentor.desktop'), 'utf8')
    expect(snarvei).toContain('Name=ChessMentor\nGenericName=Chess Mentor')
    const enhet = readFileSync(join(hjem, '.config/systemd/user/chessmentor.service'), 'utf8')
    const åpne = readFileSync(join(data, 'app/åpne'), 'utf8')
    const installertPort = /PORT=(\d+)/.exec(enhet)?.[1]
    expect(installertPort).not.toBe('4174')
    expect(enhet).toContain('/med 100%%/bin"')
    expect(new Set(åpne.match(/127\.0\.0\.1:\d+/g))).toEqual(new Set([`127.0.0.1:${installertPort}`]))
    const p = spawn('node', [join(data, 'app/src/tjener/start.ts')], {
      cwd: hjem,
      env: { ...env, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    try {
      await once(p.stdout, 'data')
      for (const sti of ['/chessmentor', '/ikon.svg', '/brikker/wN.svg']) {
        expect((await fetch(`http://127.0.0.1:${port}${sti}`)).status).toBe(200)
      }
    } finally {
      p.kill('SIGKILL')
      await once(p, 'exit')
    }
  } finally {
    rmSync(hjem, { recursive: true, force: true })
  }
})
