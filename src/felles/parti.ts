import { Chess } from 'chess.js'

export type Farge = 'w' | 'b'
export type Resultat = '1-0' | '0-1' | '1/2-1/2'
export type Slutt = 'matt' | 'patt' | 'gjentakelse' | 'materiale' | '50 trekk' | 'oppgitt'
export type Trekk = { uci: string; san: string; fen: string }
export type Parti = {
  id: number
  startet: string
  farge: Farge
  styrke: number
  resultat: Resultat | null
  slutt: Slutt | null
  trekk: Trekk[]
}

export const styrkeMin = 1320
export const styrkeMaks = 3190
export const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

export function delUci(uci: string): { from: string; to: string; promotion?: string } {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) throw new Error(`Ugyldig trekk: ${uci}`)
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci[4] ? { promotion: uci[4] } : {}) }
}

export function spillAv(trekk: readonly { uci: string }[]): Chess {
  const sjakk = new Chess()
  for (const t of trekk) sjakk.move(delUci(t.uci))
  return sjakk
}

export function gjørTrekk(sjakk: Chess, uci: string): Trekk {
  const t = sjakk.move(delUci(uci))
  if (t.lan !== uci) throw new Error(`Ugyldig trekk: ${uci}`)
  return { uci: t.lan, san: t.san, fen: sjakk.fen() }
}

export function vurderSlutt(sjakk: Chess): { resultat: Resultat; slutt: Slutt } | null {
  if (sjakk.isCheckmate()) return { resultat: sjakk.turn() === 'w' ? '0-1' : '1-0', slutt: 'matt' }
  if (sjakk.isStalemate()) return { resultat: '1/2-1/2', slutt: 'patt' }
  if (sjakk.isInsufficientMaterial()) return { resultat: '1/2-1/2', slutt: 'materiale' }
  if (sjakk.isThreefoldRepetition()) return { resultat: '1/2-1/2', slutt: 'gjentakelse' }
  if (sjakk.isDrawByFiftyMoves()) return { resultat: '1/2-1/2', slutt: '50 trekk' }
  return null
}
