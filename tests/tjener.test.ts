import { type ChildProcess, spawn } from 'node:child_process'
import { once } from 'node:events'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import type { Parti } from '../src/felles/parti.ts'
import { Lager } from '../src/tjener/lager.ts'
import { motorSti } from '../src/tjener/stier.ts'
import { lagTjener } from '../src/tjener/tjener.ts'

let mappe: string
beforeEach(() => {
  mappe = mkdtempSync(join(tmpdir(), 'chessmentor-test-'))
})
afterEach(() => rmSync(mappe, { recursive: true, force: true }))

async function post(base: string, sti: string, data: object): Promise<{ kode: number; data: Parti }> {
  const r = await fetch(base + sti, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
  })
  return { kode: r.status, data: (await r.json()) as Parti }
}

async function medTjener(svar: string, bruk: (base: string, port: number, lager: Lager) => Promise<void>) {
  const lager = new Lager(mappe)
  const tjener = lagTjener(mappe, lager, { velgTrekk: async () => svar })
  tjener.listen(0, '127.0.0.1')
  await once(tjener, 'listening')
  const { port } = tjener.address() as AddressInfo
  try {
    await bruk(`http://127.0.0.1:${port}`, port, lager)
  } finally {
    tjener.closeAllConnections()
    tjener.close()
    lager.lukk()
  }
}

test('avviser ulovlige trekk, feil tur og gamle vinduer', async () => {
  await medTjener('e7e5', async (base) => {
    const { data: p } = await post(base, '/api/partier', { farge: 'w', styrke: 1600 })
    expect((await post(base, `/api/partier/${p.id}/trekk`, { uci: 'e2e5', antall: 0 })).kode).toBe(422)
    expect((await post(base, `/api/partier/${p.id}/trekk`, { uci: 'e2e4q', antall: 0 })).kode).toBe(422)
    expect((await post(base, `/api/partier/${p.id}/motortrekk`, { antall: 0 })).kode).toBe(409)
    expect((await post(base, `/api/partier/${p.id}/trekk`, { uci: 'e2e4', antall: 0 })).kode).toBe(200)
    expect((await post(base, `/api/partier/${p.id}/trekk`, { uci: 'e7e5', antall: 1 })).kode).toBe(409)
    expect((await post(base, `/api/partier/${p.id}/motortrekk`, { antall: 0 })).kode).toBe(409)
    expect((await post(base, `/api/partier/${p.id}/gi-opp`, { antall: 0 })).kode).toBe(409)
    expect((await post(base, `/api/partier/${p.id}/gi-opp`, {})).kode).toBe(409)
    const r = await post(base, `/api/partier/${p.id}/motortrekk`, { antall: 1 })
    expect(r.data.trekk.map((t) => t.san)).toEqual(['e4', 'e5'])
  })
})

test('et ulovlig trekk fra motoren blir ikke lagret', async () => {
  await medTjener('e7e2', async (base, _, lager) => {
    const { data: p } = await post(base, '/api/partier', { farge: 'b', styrke: 1600 })
    expect((await post(base, `/api/partier/${p.id}/motortrekk`, { antall: 0 })).kode).toBe(422)
    expect(lager.hent(p.id)?.trekk).toEqual([])
  })
})

test('andre nettsider kan ikke styre tjeneren', async () => {
  await medTjener('e2e4', async (base, port, lager) => {
    const kropp = JSON.stringify({ farge: 'w', styrke: 1600 })
    const send = (headers: Record<string, string>) =>
      new Promise<number>((ferdig, feil) => {
        const r = request({ port, host: '127.0.0.1', method: 'POST', path: '/api/partier', headers }, (s) => {
          s.resume()
          ferdig(s.statusCode ?? 0)
        })
        r.on('error', feil)
        r.end(kropp)
      })
    const json = { 'content-type': 'application/json' }
    expect(await send({ ...json, origin: 'https://ond.example' })).toBe(403)
    expect(await send({ ...json, host: 'ond.example' })).toBe(403)
    expect(await send({ 'content-type': 'text/plain' })).toBe(415)
    expect(lager.siste()).toBeNull()
    expect(await send({ ...json, origin: base })).toBe(200)
  })
})

test('sikkerhetskopien kan hentes tilbake, og bare de nyeste beholdes', async () => {
  const lager = new Lager(mappe)
  const p = lager.nytt('w', 1600)
  lager.leggTil(p.id, 0, { uci: 'e2e4', san: 'e4', fen: 'x' }, null)
  for (const dag of ['2026-01-01', '2026-01-02', '2026-01-03']) await lager.sikkerhetskopier(dag, 2)
  lager.lukk()
  expect(readdirSync(join(mappe, 'kopier'))).toEqual(['partier-2026-01-02.db', 'partier-2026-01-03.db'])
  const ny = join(mappe, 'gjenopprettet')
  mkdirSync(ny)
  copyFileSync(join(mappe, 'kopier/partier-2026-01-03.db'), join(ny, 'partier.db'))
  const tilbake = new Lager(ny)
  expect(tilbake.siste()?.trekk.map((t) => t.uci)).toEqual(['e2e4'])
  tilbake.lukk()
})

async function startProgram(port: number): Promise<ChildProcess> {
  const p = spawn('node', ['src/tjener/start.ts'], {
    env: { ...process.env, PORT: String(port), CHESSMENTOR_DATA: mappe, CHESSMENTOR_MOTOR: motorSti() },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await once(p.stdout as NodeJS.ReadableStream, 'data')
  return p
}

test('alle fullførte trekk finnes etter at programmet er drept', { timeout: 20_000 }, async () => {
  const port = 20_000 + (process.pid % 20_000)
  const base = `http://127.0.0.1:${port}`
  let program = await startProgram(port)
  try {
    const { data: p } = await post(base, '/api/partier', { farge: 'w', styrke: 1600 })
    const etterEn = await post(base, `/api/partier/${p.id}/trekk`, { uci: 'e2e4', antall: 0 })
    const etterTo = await post(base, `/api/partier/${p.id}/motortrekk`, { antall: 1 })
    expect(etterEn.kode).toBe(200)
    expect(etterTo.data.trekk).toHaveLength(2)
    program.kill('SIGKILL')
    await once(program, 'exit')
    program = await startProgram(port)
    const siste = (await (await fetch(`${base}/api/partier/siste`)).json()) as Parti
    expect(siste).toEqual(etterTo.data)
  } finally {
    program.kill('SIGKILL')
  }
})
