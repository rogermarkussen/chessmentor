import { Chess, type Move } from 'chess.js'
import { delUci, type Parti } from '../felles/parti.ts'
import {
  type Fasit,
  type Feil,
  type Forklaring,
  type Grense,
  grenser,
  type Vurdering,
  vinnersjanse,
} from '../felles/veiledning.ts'
import { fyllUt, lagBestilling, motorForklaring } from './forklaring.ts'
import type { Lager, LagretFeil } from './lager.ts'

export type Analytiker = { analyser(uci: readonly string[]): Promise<Vurdering> }
export type Modell = (system: string, bestilling: string) => Promise<string>

export function spillLinje(fen: string, uci: readonly string[], maks: number): Move[] {
  const sjakk = new Chess(fen)
  return uci.slice(0, maks).map((u) => sjakk.move(delUci(u)))
}

export class Veileder {
  readonly #lager: Lager
  readonly #motor: Analytiker
  readonly #modell: Modell
  readonly #husk = new Map<string, Promise<Vurdering>>()
  readonly #forklarer = new Map<number, Promise<Forklaring>>()

  constructor(lager: Lager, motor: Analytiker, modell: Modell) {
    this.#lager = lager
    this.#motor = motor
    this.#modell = modell
  }

  varm(parti: Parti) {
    this.#analyser(parti.trekk.map((t) => t.uci)).catch(() => {})
  }

  async vurder(parti: Parti, grense: Grense): Promise<Feil | null> {
    const uci = parti.trekk.map((t) => t.uci)
    const nr = uci.length - 1
    const spilt = parti.trekk[nr]
    if (!spilt) return null
    let feil = this.#lager.finnFeil(parti.id, nr, spilt.uci)
    if (!feil) {
      const før = await this.#analyser(uci.slice(0, nr))
      if (før.linje[0] === spilt.uci) return null
      const etter = await this.#analyser(uci)
      const vinnFør = vinnersjanse(før)
      const vinnEtter = 100 - vinnersjanse(etter)
      if (vinnFør - vinnEtter < grenser.små) return null
      feil = this.#lager.lagreFeil({
        partiId: parti.id,
        nr,
        uci: spilt.uci,
        san: spilt.san,
        fen: parti.trekk[nr - 1]?.fen ?? new Chess().fen(),
        vinnFør,
        vinnEtter,
        beste: før.linje,
        svar: etter.linje,
      })
    }
    if (feil.angret) this.#lager.gjenta(feil.id)
    if (feil.vinnFør - feil.vinnEtter < grenser[grense]) return null
    return { id: feil.id, nr, san: feil.san, vinnFør: feil.vinnFør, vinnEtter: feil.vinnEtter }
  }

  fasit(feil: LagretFeil): Fasit {
    return this.#tilFasit(feil.fen, feil.beste)
  }

  async hint(parti: Parti): Promise<Fasit> {
    const v = await this.#analyser(parti.trekk.map((t) => t.uci))
    return this.#tilFasit(parti.trekk.at(-1)?.fen ?? new Chess().fen(), v.linje)
  }

  forklar(feil: LagretFeil, medModell: boolean): Promise<Forklaring> {
    if (!medModell) return Promise.resolve({ tekst: motorForklaring(feil), kilde: 'motor' })
    if (feil.forklaring && feil.kilde) return Promise.resolve({ tekst: feil.forklaring, kilde: feil.kilde })
    const pågår = this.#forklarer.get(feil.id)
    if (pågår) return pågår
    const jobb = this.#spørModellen(feil).finally(() => this.#forklarer.delete(feil.id))
    this.#forklarer.set(feil.id, jobb)
    return jobb
  }

  async #spørModellen(feil: LagretFeil): Promise<Forklaring> {
    const { system, bestilling } = lagBestilling(feil)
    let tillegg = ''
    for (let forsøk = 0; forsøk < 2; forsøk++) {
      let svar: string
      try {
        svar = (await this.#modell(system, bestilling + tillegg)).trim()
      } catch (e) {
        console.error('Språkmodellen svarte ikke:', e instanceof Error ? e.message : e)
        break
      }
      const { tekst, brudd } = fyllUt(svar, feil)
      if (!brudd.length) {
        this.#lager.lagreForklaring(feil.id, tekst, 'claude')
        return { tekst, kilde: 'claude' }
      }
      console.error('Forkastet forklaring:', brudd.join(', '))
      tillegg = `\n\nForrige forsøk ble forkastet: ${brudd.join(', ')}. Skriv en ny forklaring uten dette.`
    }
    return { tekst: motorForklaring(feil), kilde: 'motor' }
  }

  #tilFasit(fen: string, uci: readonly string[]): Fasit {
    const linje = spillLinje(fen, uci, 5)
    const første = linje[0]
    if (!første) throw new Error('Motoren ga ingen linje')
    return { uci: første.lan, san: første.san, linje: linje.map((t) => t.san) }
  }

  #analyser(uci: readonly string[]): Promise<Vurdering> {
    const nøkkel = uci.join(' ')
    const kjent = this.#husk.get(nøkkel)
    if (kjent) return kjent
    const jobb = this.#motor.analyser(uci)
    this.#husk.set(nøkkel, jobb)
    jobb.catch(() => this.#husk.delete(nøkkel))
    const eldste = this.#husk.keys().next().value
    if (this.#husk.size > 50 && eldste !== undefined) this.#husk.delete(eldste)
    return jobb
  }
}
