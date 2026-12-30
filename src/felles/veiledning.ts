export type Grense = 'store' | 'små'
export const grenser: Record<Grense, number> = { store: 15, små: 8 }

export type Feil = { id: number; nr: number; san: string; vinnFør: number; vinnEtter: number }
export type Forklaring = { tekst: string; kilde: 'claude' | 'motor' }
export type Fasit = { uci: string; san: string; linje: string[] }

export type Vurdering = { cp: number | null; matt: number | null; linje: string[] }

export function vinnersjanse(v: { cp: number | null; matt: number | null }): number {
  if (v.matt !== null) return v.matt > 0 ? 100 : 0
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * (v.cp ?? 0))) - 1)
}
