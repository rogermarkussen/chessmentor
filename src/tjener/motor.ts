import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { styrkeMaks } from '../felles/parti.ts'
import type { Vurdering } from '../felles/veiledning.ts'

export function lesVurdering(linje: string): Vurdering | null {
  const treff = /^info .*?\bscore (cp|mate) (-?\d+)\b(?! (?:lower|upper)bound).*? pv (.+)$/.exec(linje)
  if (!treff) return null
  const verdi = Number(treff[2])
  return {
    cp: treff[1] === 'cp' ? verdi : null,
    matt: treff[1] === 'mate' ? verdi : null,
    linje: (treff[3] ?? '').split(' '),
  }
}

type Venter = { linje: (l: string) => boolean; ferdig: (l: string) => void; feil: (e: Error) => void }

export class Motor {
  readonly #fil: string
  #prosess: ChildProcessWithoutNullStreams | null = null
  #venter: Venter | null = null
  #kø: Promise<unknown> = Promise.resolve()

  constructor(fil: string) {
    this.#fil = fil
  }

  velgTrekk(uci: readonly string[], styrke: number, ms = 400): Promise<string> {
    return this.#iKø(async () => {
      this.#send(`setoption name UCI_LimitStrength value ${styrke < styrkeMaks}`)
      this.#send(`setoption name UCI_Elo value ${styrke}`)
      this.#send(`position startpos${uci.length ? ` moves ${uci.join(' ')}` : ''}`)
      const svar = await this.#til(`go movetime ${ms}`, 'bestmove', ms + 5000)
      const trekk = svar.split(' ')[1]
      if (!trekk || trekk === '(none)') throw new Error('Motoren fant ikke noe trekk')
      return trekk
    })
  }

  analyser(uci: readonly string[], ms = 500): Promise<Vurdering> {
    return this.#iKø(async () => {
      let siste: Vurdering | null = null
      this.#send('setoption name UCI_LimitStrength value false')
      this.#send(`position startpos${uci.length ? ` moves ${uci.join(' ')}` : ''}`)
      await this.#til(`go movetime ${ms}`, 'bestmove', ms + 5000, (l) => {
        siste = lesVurdering(l) ?? siste
      })
      if (!siste) throw new Error('Motoren ga ingen vurdering')
      return siste
    })
  }

  #iKø<T>(arbeid: () => Promise<T>): Promise<T> {
    const jobb = this.#kø.then(async () => {
      await this.#start()
      return arbeid()
    })
    this.#kø = jobb.catch(() => {})
    return jobb
  }

  stopp() {
    this.#prosess?.kill()
    this.#prosess = null
  }

  async #start() {
    if (this.#prosess) return
    const p = spawn(this.#fil, [], { stdio: 'pipe' })
    this.#prosess = p
    const død = (hva: string) => {
      if (this.#prosess === p) this.#prosess = null
      this.#venter?.feil(new Error(hva))
      this.#venter = null
    }
    p.on('error', (e) => død(`Motoren startet ikke: ${e.message}`))
    p.on('exit', () => død('Motoren stoppet'))
    p.stdin.on('error', () => {})
    createInterface({ input: p.stdout }).on('line', (l) => {
      const v = this.#venter
      if (!v?.linje(l)) return
      this.#venter = null
      v.ferdig(l)
    })
    await this.#til('uci', 'uciok', 10_000)
    this.#send('setoption name Threads value 2')
    this.#send('setoption name Hash value 128')
    await this.#til('isready', 'readyok', 10_000)
  }

  #send(linje: string) {
    this.#prosess?.stdin.write(`${linje}\n`)
  }

  #til(kommando: string, begynner: string, ms: number, hver?: (l: string) => void): Promise<string> {
    return new Promise((ferdig, feil) => {
      const klokke = setTimeout(() => {
        this.#venter = null
        this.stopp()
        feil(new Error('Motoren svarte ikke i tide'))
      }, ms)
      this.#venter = {
        linje: (l) => {
          hver?.(l)
          return l.startsWith(begynner)
        },
        ferdig: (l) => {
          clearTimeout(klokke)
          ferdig(l)
        },
        feil: (e) => {
          clearTimeout(klokke)
          feil(e)
        },
      }
      this.#send(kommando)
    })
  }
}
