import type { Farge, Parti } from '../felles/parti.ts'

async function kall<T>(sti: string, data?: object): Promise<T> {
  const svar = await fetch(
    `/api${sti}`,
    data && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) },
  )
  const innhold = await svar.json()
  if (!svar.ok) throw new Error(innhold.feil ?? 'Tjeneren svarte ikke')
  return innhold as T
}

export const hentSiste = () => kall<Parti | null>('/partier/siste')
export const nyttParti = (farge: Farge, styrke: number) => kall<Parti>('/partier', { farge, styrke })
export const sendTrekk = (id: number, uci: string, antall: number) =>
  kall<Parti>(`/partier/${id}/trekk`, { uci, antall })
export const hentMotortrekk = (id: number, antall: number) =>
  kall<Parti>(`/partier/${id}/motortrekk`, { antall })
export const giOpp = (id: number) => kall<Parti>(`/partier/${id}/gi-opp`, {})
