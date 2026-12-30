import { readFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { gjørTrekk, type Parti, spillAv, styrkeMaks, styrkeMin, vurderSlutt } from '../felles/parti.ts'
import type { Lager } from './lager.ts'
import type { Veileder } from './veileder.ts'

const typer: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
}

export type Spiller = { velgTrekk(uci: readonly string[], styrke: number): Promise<string> }

class Avvist extends Error {
  readonly kode: number
  constructor(kode: number, melding: string) {
    super(melding)
    this.kode = kode
  }
}

async function lesJson(inn: IncomingMessage): Promise<Record<string, unknown>> {
  if (inn.headers['content-type'] !== 'application/json') throw new Avvist(415, 'Bare JSON')
  let tekst = ''
  for await (const bit of inn) {
    tekst += bit
    if (tekst.length > 10_000) throw new Avvist(413, 'For mye data')
  }
  try {
    const data = JSON.parse(tekst)
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch {}
  throw new Avvist(400, 'Ugyldig JSON')
}

export function lagTjener(dist: string, lager: Lager, motor: Spiller, veileder?: Veileder): Server {
  const iGang = (id: number, antall: unknown): Parti => {
    const parti = lager.hent(id)
    if (!parti) throw new Avvist(404, 'Partiet finnes ikke')
    if (parti.resultat) throw new Avvist(409, 'Partiet er ferdig')
    if (antall !== parti.trekk.length) {
      throw new Avvist(409, 'Partiet har endret seg i et annet vindu')
    }
    return parti
  }

  const trener = (): Veileder => {
    if (!veileder) throw new Avvist(503, 'Veiledningen er ikke tilgjengelig')
    return veileder
  }

  const spill = (parti: Parti, uci: string): Parti => {
    const sjakk = spillAv(parti.trekk)
    let trekk: ReturnType<typeof gjørTrekk>
    try {
      trekk = gjørTrekk(sjakk, uci)
    } catch {
      throw new Avvist(422, 'Trekket er ikke lovlig')
    }
    lager.leggTil(parti.id, parti.trekk.length, trekk, vurderSlutt(sjakk))
    return lager.hent(parti.id) as Parti
  }

  const api = async (metode: string, sti: string, inn: IncomingMessage): Promise<unknown> => {
    if (metode === 'GET' && sti === '/api/helse') return { ok: true, app: 'chessmentor' }
    if (metode === 'GET' && sti === '/api/partier/siste') return lager.siste()
    const ett = /^\/api\/partier\/(\d+)$/.exec(sti)
    if (metode === 'GET' && ett) {
      const parti = lager.hent(Number(ett[1]))
      if (!parti) throw new Avvist(404, 'Partiet finnes ikke')
      return parti
    }
    if (metode !== 'POST') throw new Avvist(404, 'Finnes ikke')
    const data = await lesJson(inn)
    const omFeil = /^\/api\/feil\/(\d+)\/(forklar|fasit|angre)$/.exec(sti)
    if (omFeil) {
      const feil = lager.hentFeil(Number(omFeil[1]))
      if (!feil) throw new Avvist(404, 'Feilen finnes ikke')
      if (omFeil[2] === 'fasit') return trener().fasit(feil)
      if (omFeil[2] === 'forklar') return trener().forklar(feil, data.modell === true)
      const parti = iGang(feil.partiId, data.antall)
      if (parti.trekk.length !== feil.nr + 1 || parti.trekk[feil.nr]?.uci !== feil.uci) {
        throw new Avvist(409, 'Trekket kan ikke tas tilbake lenger')
      }
      lager.taTilbake(feil)
      return lager.hent(feil.partiId)
    }
    if (sti === '/api/partier') {
      const { farge, styrke } = data
      if (farge !== 'w' && farge !== 'b') throw new Avvist(400, 'Ugyldig farge')
      if (!Number.isInteger(styrke) || Number(styrke) < styrkeMin || Number(styrke) > styrkeMaks) {
        throw new Avvist(400, 'Ugyldig styrke')
      }
      return lager.nytt(farge, Number(styrke))
    }
    const treff = /^\/api\/partier\/(\d+)\/(trekk|motortrekk|gi-opp|vurder|hint)$/.exec(sti)
    if (!treff) throw new Avvist(404, 'Finnes ikke')
    const id = Number(treff[1])
    const parti = iGang(id, data.antall)
    if (treff[2] === 'gi-opp') {
      lager.avslutt(id, parti.farge === 'w' ? '0-1' : '1-0', 'oppgitt')
      return lager.hent(id)
    }
    const minTur = (parti.trekk.length % 2 === 0 ? 'w' : 'b') === parti.farge
    if (treff[2] === 'trekk') {
      if (!minTur) throw new Avvist(409, 'Det er motstanderens tur')
      return spill(parti, String(data.uci))
    }
    if (treff[2] === 'hint') {
      if (!minTur) throw new Avvist(409, 'Det er motstanderens tur')
      return trener().hint(parti)
    }
    if (minTur) throw new Avvist(409, 'Det er din tur')
    if (treff[2] === 'vurder') {
      if (data.grense !== 'store' && data.grense !== 'små') throw new Avvist(400, 'Ugyldig grense')
      if (!parti.trekk.length) return null
      return trener().vurder(parti, data.grense)
    }
    const uci = await motor.velgTrekk(
      parti.trekk.map((t) => t.uci),
      parti.styrke,
    )
    const ny = spill(iGang(id, parti.trekk.length), uci)
    if (!ny.resultat) veileder?.varm(ny)
    return ny
  }

  return createServer(async (inn, ut) => {
    const svar = (kode: number, data: unknown) =>
      ut.writeHead(kode, { 'content-type': 'application/json' }).end(JSON.stringify(data))
    try {
      const vert = inn.headers.host ?? ''
      if (!/^(127\.0\.0\.1|localhost):\d+$/.test(vert)) throw new Avvist(403, 'Ukjent vert')
      const kilde = inn.headers.origin
      if (kilde && kilde !== `http://${vert}`) throw new Avvist(403, 'Ukjent kilde')
      const sti = new URL(inn.url ?? '/', 'http://lokal').pathname
      if (sti.startsWith('/api/')) {
        svar(200, await api(inn.method ?? 'GET', sti, inn))
        return
      }
      const fil = normalize(sti === '/' || sti === '/chessmentor' ? '/index.html' : sti)
      const innhold = await readFile(join(dist, fil)).catch(() => {
        throw new Avvist(404, 'Finnes ikke')
      })
      ut.writeHead(200, {
        'content-type': typer[extname(fil)] ?? 'application/octet-stream',
        'x-frame-options': 'DENY',
        'cache-control': fil.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache',
      }).end(innhold)
    } catch (feil) {
      if (feil instanceof Avvist) svar(feil.kode, { feil: feil.message })
      else {
        console.error(feil)
        svar(500, { feil: feil instanceof Error ? feil.message : 'Ukjent feil' })
      }
    }
  })
}
