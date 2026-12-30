import type { Farge, Parti } from '../felles/parti.ts'
import type { Fasit, Feil, Forklaring, Grense } from '../felles/veiledning.ts'

export class ApiFeil extends Error {
  readonly kode: number
  constructor(kode: number, melding: string) {
    super(melding)
    this.kode = kode
  }
}

async function kall<T>(sti: string, data?: object): Promise<T> {
  const svar = await fetch(
    `/api${sti}`,
    data && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) },
  )
  const innhold = await svar.json()
  if (!svar.ok) throw new ApiFeil(svar.status, innhold.feil ?? 'Tjeneren svarte ikke')
  return innhold as T
}

export const hentSiste = () => kall<Parti | null>('/partier/siste')
export const hentParti = (id: number) => kall<Parti>(`/partier/${id}`)
export const nyttParti = (farge: Farge, styrke: number) => kall<Parti>('/partier', { farge, styrke })
export const sendTrekk = (id: number, uci: string, antall: number) =>
  kall<Parti>(`/partier/${id}/trekk`, { uci, antall })
export const hentMotortrekk = (id: number, antall: number) =>
  kall<Parti>(`/partier/${id}/motortrekk`, { antall })
export const giOpp = (id: number, antall: number) => kall<Parti>(`/partier/${id}/gi-opp`, { antall })
export const vurder = (id: number, antall: number, grense: Grense) =>
  kall<Feil | null>(`/partier/${id}/vurder`, { antall, grense })
export const hentHint = (id: number, antall: number) => kall<Fasit>(`/partier/${id}/hint`, { antall })
export const forklar = (feilId: number, modell: boolean) =>
  kall<Forklaring>(`/feil/${feilId}/forklar`, { modell })
export const hentFasit = (feilId: number) => kall<Fasit>(`/feil/${feilId}/fasit`, {})
export const angre = (feilId: number, antall: number) => kall<Parti>(`/feil/${feilId}/angre`, { antall })
