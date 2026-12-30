import type { Grense } from '../felles/veiledning.ts'

export type Innstillinger = { varsel: Grense | 'av'; claude: boolean }
const nøkkel = 'veiledning'

export function lesInnstillinger(): Innstillinger {
  let lagret: Partial<Innstillinger> = {}
  try {
    lagret = JSON.parse(localStorage.getItem(nøkkel) ?? '{}')
  } catch {}
  const varsel = lagret.varsel
  return {
    varsel: varsel === 'av' || varsel === 'små' ? varsel : 'store',
    claude: lagret.claude !== false,
  }
}

export function lagreInnstillinger(i: Innstillinger) {
  localStorage.setItem(nøkkel, JSON.stringify(i))
}
