import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { gjørTrekk, type Parti, spillAv } from '../src/felles/parti.ts'
import { type Vurdering, vinnersjanse } from '../src/felles/veiledning.ts'
import { fyllUt, lagBestilling } from '../src/tjener/forklaring.ts'
import { Lager, type LagretFeil } from '../src/tjener/lager.ts'
import { lesVurdering, Motor } from '../src/tjener/motor.ts'
import { motorSti } from '../src/tjener/stier.ts'
import { Veileder } from '../src/tjener/veileder.ts'

let mappe: string
let lager: Lager
beforeEach(() => {
  mappe = mkdtempSync(join(tmpdir(), 'chessmentor-veiledning-'))
  lager = new Lager(mappe)
})
afterEach(() => {
  lager.lukk()
  rmSync(mappe, { recursive: true, force: true })
})

function lagParti(trekk: string): Parti {
  const uci = trekk.split(' ')
  const { id } = lager.nytt(uci.length % 2 ? 'w' : 'b', 1320)
  uci.forEach((u, nr) => {
    const sjakk = spillAv(uci.slice(0, nr).map((x) => ({ uci: x })))
    lager.leggTil(id, nr, gjørTrekk(sjakk, u), null)
  })
  return lager.hent(id) as Parti
}

const tabbe = 'e2e4 e7e5 f1c4 b8c6 d1f3 c6d4'
const falsk = {
  analyser: async (uci: readonly string[]): Promise<Vurdering> =>
    uci.length === 6
      ? { cp: null, matt: 1, linje: ['f3f7'] }
      : { cp: -20, matt: null, linje: ['g8f6', 'b1c3', 'f8c5'] },
}

function lagFeil(): LagretFeil {
  return lager.lagreFeil({
    partiId: lagParti(tabbe).id,
    nr: 5,
    uci: 'c6d4',
    san: 'Nd4',
    fen: spillAv(
      tabbe
        .split(' ')
        .slice(0, 5)
        .map((uci) => ({ uci })),
    ).fen(),
    vinnFør: 48,
    vinnEtter: 0,
    beste: ['g8f6'],
    svar: ['f3f7'],
  })
}

test('vinnersjansen følger vurderingen', () => {
  expect(vinnersjanse({ cp: 0, matt: null })).toBe(50)
  expect(vinnersjanse({ cp: 300, matt: null })).toBeCloseTo(75.1, 0)
  expect(vinnersjanse({ cp: null, matt: -2 })).toBe(0)
})

test('leser vurderinger, men ikke grenser', () => {
  expect(lesVurdering('info depth 20 seldepth 30 multipv 1 score cp -31 nodes 1 pv e2e4 e7e5')).toEqual({
    cp: -31,
    matt: null,
    linje: ['e2e4', 'e7e5'],
  })
  expect(lesVurdering('info depth 9 score mate 1 nodes 1 pv f3f7')?.matt).toBe(1)
  expect(lesVurdering('info depth 9 score cp 40 lowerbound nodes 1 pv e2e4')).toBeNull()
  expect(lesVurdering('info depth 9 currmove e2e4 currmovenumber 1')).toBeNull()
})

test('ekte motor stopper en tabbe og slipper gjennom gode trekk', { timeout: 20_000 }, async () => {
  const motor = new Motor(motorSti())
  try {
    const v = new Veileder(lager, motor, async () => '')
    const feil = await v.vurder(lagParti(tabbe), 'store')
    expect(feil).toMatchObject({ san: 'Nd4', vinnEtter: 0 })
    for (const bra of ['e2e4', 'd2d4', 'e2e4 d7d5', 'e2e4 e7e5 g1f3', 'e2e4 c7c5 c2c3']) {
      expect(await v.vurder(lagParti(bra), 'små')).toBeNull()
    }
  } finally {
    motor.stopp()
  }
})

test('grensen avgjør om mindre feil stopper partiet', async () => {
  const litt = {
    analyser: async (uci: readonly string[]): Promise<Vurdering> =>
      uci.length === 1
        ? { cp: 100, matt: null, linje: ['e7e5'] }
        : { cp: 20, matt: null, linje: ['e2e4', 'e7e5'] },
  }
  const v = new Veileder(lager, litt, async () => '')
  const p = lagParti('g2g4')
  expect(await v.vurder(p, 'store')).toBeNull()
  expect(await v.vurder(p, 'små')).toMatchObject({ san: 'g4' })
})

test('trekkene settes inn av appen, og modellen får ikke skrive dem selv', () => {
  const feil = lagFeil()
  expect(fyllUt('Etter {0} slår dronningen bonden med {1}.', feil)).toEqual({
    tekst: 'Etter Nd4 slår dronningen bonden med Qxf7#.',
    brudd: [],
  })
  const dårlige = [
    'Hvit svarer {1}, men Nf6 hadde stoppet matten.',
    'Hvit vinner med d4 i neste trekk.',
    'Hvit svarer Bxf7+ og vinner en bonde.',
    'Hvit får kontroll over feltet h5 etter {1}.',
    'Hvit rokerer med O-O og står bedre.',
    'Vurderingen faller med 4,5 bønder etter {1}.',
    'Du burde dekket bonden før {1} kom.',
    'Hvit følger opp med {2} og vinner partiet.',
  ]
  for (const svar of dårlige) expect(fyllUt(svar, feil).brudd, svar).not.toEqual([])
})

test('bestillingen røper ikke det beste trekket og har bare stilling og trekk', () => {
  const { system, bestilling } = lagBestilling(lagFeil())
  expect(system + bestilling).not.toContain('Nf6')
  expect(bestilling).toContain('Qxf7# (hvit: dronningen fra f3 slår bonden på f7, sjakk matt)')
})

test('modellen får ett nytt forsøk, og så forklarer motoren', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const feil = lagFeil()
  const lovlig = 'Bonden sto udekket, og Qxf7# er matt.'
  const svar = ['Nf6 var mye bedre enn det du spilte.', 'Bonden sto udekket, og {1} er matt.']
  const bra = new Veileder(lager, falsk, async () => svar.shift() ?? '')
  expect(await bra.forklar(feil, true)).toEqual({ tekst: lovlig, kilde: 'claude' })
  expect(lager.hentFeil(feil.id)?.forklaring).toBe(lovlig)

  const annen = lagFeil()
  const ulydig = new Veileder(lager, falsk, async () => 'Nf6 var mye bedre enn det du spilte.')
  expect((await ulydig.forklar(annen, true)).kilde).toBe('motor')
  const borte = new Veileder(lager, falsk, async () => {
    throw new Error('ikke innlogget')
  })
  expect(await borte.forklar(annen, true)).toMatchObject({
    kilde: 'motor',
    tekst: expect.stringContaining('Qxf7#'),
  })
  expect(lager.hentFeil(annen.id)?.forklaring).toBeNull()
})

test('en lagret forklaring fra Claude vises ikke når Claude er av', async () => {
  const feil = lagFeil()
  lager.lagreForklaring(feil.id, 'Trusselen mot f7 sto igjen.', 'claude')
  const lagret = lager.hentFeil(feil.id) as LagretFeil
  const v = new Veileder(lager, falsk, async () => '')
  expect((await v.forklar(lagret, false)).kilde).toBe('motor')
  expect((await v.forklar(lagret, true)).kilde).toBe('claude')
})

test('to vinduer som vurderer samtidig, får samme feil', async () => {
  const p = lagParti(tabbe)
  const v = new Veileder(lager, falsk, async () => '')
  const [a, b] = await Promise.all([v.vurder(p, 'store'), v.vurder(p, 'store')])
  expect(a).toMatchObject({ san: 'Nd4' })
  expect(b).toEqual(a)
})

test('feilen blir liggende når trekket tas tilbake', async () => {
  const p = lagParti(tabbe)
  const v = new Veileder(lager, falsk, async () => '')
  const feil = await v.vurder(p, 'store')
  lager.taTilbake(lager.hentFeil(feil?.id ?? 0) as LagretFeil)
  expect(lager.hent(p.id)?.trekk).toHaveLength(5)
  expect(lager.hentFeil(feil?.id ?? 0)).toMatchObject({ san: 'Nd4', angret: true })
})
