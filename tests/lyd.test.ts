import { expect, test } from 'vitest'
import { hvilkenLyd, lagLyd } from '../src/klient/lyd.ts'

test.each([
  ['e4', false, 'trekk'],
  ['Nxe5', false, 'slag'],
  ['O-O-O', false, 'rokade'],
  ['bxa8=Q', false, 'forvandling'],
  ['Qxf7+', false, 'sjakk'],
  ['O-O+', false, 'sjakk'],
  ['Qh4#', true, 'slutt'],
  ['Kxe2', true, 'slutt'],
] as const)('%s gir riktig lyd', (san, slutt, lyd) => {
  expect(hvilkenLyd(san, slutt)).toBe(lyd)
})

test.each(['trekk', 'slag', 'rokade', 'forvandling', 'sjakk', 'slutt'] as const)(
  '%s er hørbar og ren',
  (lyd) => {
    const prøver = lagLyd(lyd, 48_000)
    const topp = prøver.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
    expect(topp).toBeGreaterThan(0.2)
    expect(topp).toBeLessThan(0.95)
    expect(Math.abs(prøver.at(-1) ?? 1)).toBeLessThan(0.01)
    expect(prøver.length / 48_000).toBeLessThan(lyd === 'slutt' ? 2.2 : 1.2)
  },
)
