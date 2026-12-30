import { tmpdir, userInfo } from 'node:os'
import { join } from 'node:path'
import { type Farge, gjørTrekk, type Parti, spillAv, vurderSlutt } from '../src/felles/parti.ts'
import { Lager } from '../src/tjener/lager.ts'

export function dataForTest(): string {
  return join(tmpdir(), `chessmentor-e2e-${userInfo().uid}`)
}

export function medLager<T>(bruk: (l: Lager) => T): T {
  const lager = new Lager(dataForTest())
  try {
    return bruk(lager)
  } finally {
    lager.lukk()
  }
}

export function spillUt(lager: Lager, id: number, uci: string): Parti {
  const parti = lager.hent(id)
  if (!parti) throw new Error('Mangler partiet')
  const sjakk = spillAv(parti.trekk)
  const trekk = gjørTrekk(sjakk, uci)
  lager.leggTil(id, parti.trekk.length, trekk, vurderSlutt(sjakk))
  return lager.hent(id) as Parti
}

export function lagParti(farge: Farge, trekk: string): Parti {
  return medLager((l) => {
    let parti = l.nytt(farge, 1320)
    for (const uci of trekk.split(' ').filter(Boolean)) parti = spillUt(l, parti.id, uci)
    return parti
  })
}
