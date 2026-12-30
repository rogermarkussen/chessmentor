import { Chess, type Move } from 'chess.js'
import { lesFen } from '../felles/brikker.ts'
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
- Nevn bare trekk som står i linja, med nøyaktig samme skrivemåte.
- Ikke foreslå hva som burde vært spilt, og ikke si at du vet det.
- Ikke oppgi tall for vurderingen.
- Svar bare med forklaringen, uten overskrift og uten formatering.`,
    bestilling: `Spilleren har ${trekk.color === 'w' ? 'hvit' : 'svart'}.
Stillingen før trekket (FEN): ${feil.fen}
Spilleren spilte: ${beskriv(trekk)}
Stillingen etter trekket (FEN): ${etter}
Motorens beste fortsettelse for motstanderen, trekk for trekk:
${linje.map((t, i) => `${i + 1}. ${beskriv(t)}`).join('\n')}`,
  }
}

const trekkmønster =
  /(?<![\p{L}\d])(?:O-O(?:-O)?|0-0(?:-0)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][18]=[QRBN])[+#]?/gu
const norsk = /(?<![\p{L}\d])[SDLT][a-h]?[1-8]?x?[a-h][1-8]/gu
const felt = /(?<![\p{L}=])[a-h][1-8](?![\d=])/gu
const fraTil = /([a-h][1-8])\s*(?:-|–|→|x|til)?\s*([a-h][1-8])/gu
const nyttFelt = /(?<!\p{L})til\s+(?:feltet\s+)?([a-h][1-8])/giu
const sted =
  /(?<!\p{L})(?:på|fra|til|mot|felt(?:et|ene)?|over|rundt|ved|bak|foran|mellom)\s+(?:[a-h][1-8]\s*(?:,|og|eller)\s*)*$/iu
const råd =
  /(?<!\p{L})(?:burde|heller|i stedet|istedenfor|skulle du|du skulle|kunne du|du kunne|bedre å|beste trekk\p{L}*)(?!\p{L})/giu

export function finnBrudd(tekst: string, feil: LagretFeil): string[] {
  const { trekk, linje, etter } = utspill(feil)
  const alle = [trekk, ...linje]
  const ren = (s: string) => s.replace(/[+#]$/, '')
  const lov = new Set(alle.map((t) => ren(t.san)))
  const felter = new Set([
    ...alle.flatMap((t) => [t.from, t.to]),
    ...lesFen(feil.fen).keys(),
    ...lesFen(etter).keys(),
  ])
  const brudd: string[] = []
  if (tekst.length < 20) brudd.push('for kort svar')
  if (tekst.length > 600) brudd.push('for langt svar')
  for (const [t] of tekst.matchAll(trekkmønster)) if (!lov.has(ren(t))) brudd.push(`${t} er ikke i linja`)
  for (const [t] of tekst.matchAll(norsk)) brudd.push(`${t} har feil skrivemåte`)
  const uten = tekst.replace(trekkmønster, ' ').replace(norsk, ' ')
  for (const [t] of uten.matchAll(felt)) if (!felter.has(t)) brudd.push(`${t} har ikke noe med linja å gjøre`)
  const mål = new Set<string>(alle.map((t) => t.to))
  const par = new Set(alle.map((t) => t.from + t.to))
  for (const [t, fra, til] of uten.matchAll(fraTil))
    if (!par.has(`${fra}${til}`)) brudd.push(`${t} er ikke i linja`)
  for (const [t, til] of uten.matchAll(nyttFelt)) if (!mål.has(til ?? '')) brudd.push(`${t} er ikke i linja`)
  for (const { 0: t, index } of uten.matchAll(felt)) {
    if (!lov.has(t) && !sted.test(uten.slice(0, index))) brudd.push(`${t} er ikke i linja`)
  }
  for (const [t] of tekst.matchAll(råd)) brudd.push(`«${t}» foreslår et annet trekk`)
  if (/[-+]?\d+[.,]\d+|\d+\s?%/.test(tekst)) brudd.push('oppgir en tallvurdering')
  return [...new Set(brudd)]
}
