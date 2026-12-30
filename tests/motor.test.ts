import { afterAll, expect, test } from 'vitest'
import { spillAv, styrkeMaks } from '../src/felles/parti.ts'
import { Motor } from '../src/tjener/motor.ts'
import { motorSti } from '../src/tjener/stier.ts'

const motor = new Motor(motorSti())
afterAll(() => motor.stopp())

test('finner matt i ett trekk ved full styrke', async () => {
  expect(await motor.velgTrekk('e2e4 e7e5 d1h5 b8c6 f1c4 g8f6'.split(' '), styrkeMaks, 200)).toBe('h5f7')
  expect(await motor.velgTrekk('f2f3 e7e5 g2g4'.split(' '), styrkeMaks, 200)).toBe('d8h4')
})

test('gir lovlige trekk ved lav styrke', async () => {
  const uci: string[] = []
  for (let i = 0; i < 10; i++) {
    uci.push(await motor.velgTrekk(uci, 1320, 30))
    spillAv(uci.map((u) => ({ uci: u })))
  }
  expect(uci).toHaveLength(10)
})

test('kommer i gang igjen etter at motoren er drept', async () => {
  const svar = motor.velgTrekk([], 1600, 2000)
  setTimeout(() => motor.stopp(), 100)
  await expect(svar).rejects.toThrow('Motoren stoppet')
  expect(await motor.velgTrekk([], 1600, 50)).toMatch(/^[a-h][1-8]/)
})

test('manglende motor gir en feil, ikke et krasj', async () => {
  await expect(new Motor('/finnes/ikke').velgTrekk([], 1600)).rejects.toThrow('Motoren startet ikke')
})
