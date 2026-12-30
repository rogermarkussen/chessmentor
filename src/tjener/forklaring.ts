import { Chess, type Move } from 'chess.js'
import { delUci } from '../felles/parti.ts'
import type { LagretFeil } from './lager.ts'

const navn: Record<string, string> = {
  k: 'kongen',
  q: 'dronningen',
  r: 'tårnet',
  b: 'løperen',
  n: 'springeren',
  p: 'bonden',
}
const ubestemt: Record<string, string> = {
  q: 'en dronning',
  r: 'et tårn',
  b: 'en løper',
  n: 'en springer',
}
const maksLinje = 5

function utspill(feil: LagretFeil): { trekk: Move; linje: Move[]; etter: string } {
  const sjakk = new Chess(feil.fen)
  const trekk = sjakk.move(delUci(feil.uci))
  const etter = sjakk.fen()
  return { trekk, etter, linje: feil.svar.slice(0, maksLinje).map((u) => sjakk.move(delUci(u))) }
}

function beskriv(t: Move): string {
  const hvem = `${t.color === 'w' ? 'hvit' : 'svart'}: ${navn[t.piece]} fra ${t.from}`
  const hva = t.isKingsideCastle() || t.isQueensideCastle() ? 'rokerer til' : t.captured ? 'slår' : 'går til'
  const mål = t.captured ? `${navn[t.captured]} på ${t.to}` : t.to
  const blir = t.promotion ? ` og blir ${ubestemt[t.promotion]}` : ''
  const slutt = t.san.endsWith('#') ? ', sjakk matt' : t.san.endsWith('+') ? ', sjakk' : ''
  return `${t.san} (${hvem} ${hva} ${mål}${blir}${slutt})`
}

export function motorForklaring(feil: LagretFeil): string {
  const { trekk, linje } = utspill(feil)
  const [svar, ...resten] = linje
  if (!svar) return `Stockfish mener at ${trekk.san} svekker stillingen din.`
  if (svar.san.endsWith('#')) return `Etter ${trekk.san} setter motstanderen matt med ${svar.san}.`
  const videre = resten.length ? ` Linja går videre med ${resten.map((t) => t.san).join(', ')}.` : ''
  const slag = svar.captured ? ` og slår ${navn[svar.captured]} på ${svar.to}` : ''
  return `Etter ${trekk.san} er ${svar.san} det sterkeste svaret${slag}.${videre}`
}

export function lagBestilling(feil: LagretFeil): { system: string; bestilling: string } {
  const { trekk, linje, etter } = utspill(feil)
  return {
    system: `Du er en rolig og presis sjakktrener for en klubbspiller. Du skriver norsk bokmål.
Du regner aldri selv. Alt du sier om stillingen, bygger på linja fra sjakkmotoren.
- Forklar i to eller tre korte setninger hvorfor trekket var svakt, og hvilken idé motstanderen får.
- Skriv til spilleren som «du».
- Skriv trekk bare som plassholdere: {0} er trekket til spilleren, {1} er det første trekket i linja, {2} det neste, og så videre. Appen setter inn trekkene.
- Skriv aldri navnet på et felt. Skriv «løperen», ikke hvor den står.
- Nevn bare trekk som står i linja, også når du beskriver dem med ord.
- Ikke foreslå hva som burde vært spilt, og ikke si at du vet det.
- Ikke oppgi tall for vurderingen.
- Svar bare med forklaringen, uten overskrift og uten formatering.`,
    bestilling: `Spilleren har ${trekk.color === 'w' ? 'hvit' : 'svart'}.
Stillingen før trekket (FEN): ${feil.fen}
Spilleren spilte {0}: ${beskriv(trekk)}
Stillingen etter trekket (FEN): ${etter}
Motorens beste fortsettelse for motstanderen, trekk for trekk:
${linje.map((t, i) => `{${i + 1}}: ${beskriv(t)}`).join('\n')}`,
  }
}

const forbudt: [RegExp, string][] = [
  [/[a-h]\s*[1-8](?!\p{L})/iu, 'skriver et felt eller et trekk selv'],
  [/[O0]-[O0]/, 'skriver en rokade selv'],
  [/\d+[.,]\d+|\d+\s?%/, 'oppgir en tallvurdering'],
  [
    /(?<!\p{L})(?:burde|heller|i stedet|skulle du|du skulle|kunne du|du kunne|beste trekk)/iu,
    'foreslår et annet trekk',
  ],
]

export function fyllUt(svar: string, feil: LagretFeil): { tekst: string; brudd: string[] } {
  const { trekk, linje } = utspill(feil)
  const alle = [trekk, ...linje]
  const tekst = svar.replace(/\{(\d)\}/g, (hele, nr) => alle[Number(nr)]?.san ?? hele)
  const brudd = forbudt.filter(([m]) => m.test(svar)).map(([, hva]) => hva)
  if (/[{}]/.test(tekst)) brudd.push('bruker et nummer som ikke finnes')
  if (tekst.length < 20 || tekst.length > 600) brudd.push('har feil lengde')
  return { tekst, brudd }
}
