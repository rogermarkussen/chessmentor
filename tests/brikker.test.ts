import { expect, test } from 'vitest'
import { type Brikke, flyttBrikker, materiell } from '../src/felles/brikker.ts'
import { spillAv, startFen } from '../src/felles/parti.ts'

function følg(trekk: string): { ved: (felt: string) => Brikke | undefined; antall: number; start: Brikke[] } {
  let n = 0
  const start = flyttBrikker([], startFen, () => n++)
  let brikker = start
  const uci = trekk.split(' ').map((u) => ({ uci: u }))
  for (let i = 1; i <= uci.length; i++) {
    brikker = flyttBrikker(brikker, spillAv(uci.slice(0, i)).fen(), () => n++)
  }
  return { ved: (f) => brikker.find((b) => b.felt === f), antall: brikker.length, start }
}
const idVed = (b: Brikke[], felt: string) => b.find((x) => x.felt === felt)?.id

test('brikken beholder identiteten når den flytter og slår', () => {
  const r = følg('e2e4 d7d5 e4d5 d8d5')
  expect(r.ved('d5')?.id).toBe(idVed(r.start, 'd8'))
  expect(r.antall).toBe(30)
})

test('kongen og tårnet beholder identiteten ved rokade', () => {
  const r = følg('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1')
  expect(r.ved('g1')?.id).toBe(idVed(r.start, 'e1'))
  expect(r.ved('f1')?.id).toBe(idVed(r.start, 'h1'))
})

test('en passant fjerner riktig bonde', () => {
  const r = følg('e2e4 a7a6 e4e5 d7d5 e5d6')
  expect(r.ved('d6')?.id).toBe(idVed(r.start, 'e2'))
  expect(r.ved('d5')).toBeUndefined()
})

test('bonden beholder identiteten når den forvandles', () => {
  const r = følg('a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 b8c6 b7a8q')
  expect(r.ved('a8')).toMatchObject({ id: idVed(r.start, 'a2'), type: 'wQ' })
})

test('materiellet telles', () => {
  const { tatt, fordel } = materiell(spillAv([{ uci: 'e2e4' }, { uci: 'd7d5' }, { uci: 'e4d5' }]))
  expect(tatt).toEqual({ w: ['bP'], b: [] })
  expect(fordel).toBe(1)
})

test('en forvandlet bonde telles ikke som tatt', () => {
  const uci = 'a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 b8c6 b7a8n'.split(' ').map((u) => ({ uci: u }))
  const { tatt, fordel } = materiell(spillAv(uci))
  expect(tatt).toEqual({ w: ['bR', 'bB', 'bP', 'bP'], b: [] })
  expect(fordel).toBe(12)
})
