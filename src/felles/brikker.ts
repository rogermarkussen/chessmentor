import type { Chess } from 'chess.js'

export type Brikke = { id: number; type: string; felt: string }

export function lesFen(fen: string): Map<string, string> {
  const ut = new Map<string, string>()
  const rader = (fen.split(' ')[0] ?? '').split('/')
  rader.forEach((rad, r) => {
    let k = 0
    for (const tegn of rad) {
      if (/\d/.test(tegn)) k += Number(tegn)
      else {
        const farge = tegn === tegn.toUpperCase() ? 'w' : 'b'
        ut.set(`${'abcdefgh'[k]}${8 - r}`, farge + tegn.toUpperCase())
        k++
      }
    }
  })
  return ut
}

function avstand(a: string, b: string): number {
  return Math.hypot(a.charCodeAt(0) - b.charCodeAt(0), a.charCodeAt(1) - b.charCodeAt(1))
}

export function flyttBrikker(før: Brikke[], fen: string, nesteId: () => number): Brikke[] {
  const mål = lesFen(fen)
  const ut: Brikke[] = []
  const løse: Brikke[] = []
  for (const b of før) {
    if (mål.get(b.felt) === b.type) {
      ut.push(b)
      mål.delete(b.felt)
    } else løse.push(b)
  }
  const rest = [...mål]
  const ta = (passer: (b: Brikke, type: string) => boolean) => {
    for (let i = rest.length - 1; i >= 0; i--) {
      const [felt, type] = rest[i] as [string, string]
      const valg = løse
        .filter((b) => passer(b, type))
        .sort((a, b) => avstand(a.felt, felt) - avstand(b.felt, felt))[0]
      if (!valg) continue
      løse.splice(løse.indexOf(valg), 1)
      rest.splice(i, 1)
      ut.push({ id: valg.id, type, felt })
    }
  }
  ta((b, type) => b.type === type)
  ta((b, type) => b.type[0] === type[0] && (b.type[1] === 'P' || type[1] === 'P'))
  for (const [felt, type] of rest) ut.push({ id: nesteId(), type, felt })
  return ut.sort((a, b) => a.id - b.id)
}

const verdi: Record<string, number> = { P: 1, N: 3, B: 3, R: 5, Q: 9 }

export function materiell(sjakk: Chess): { tatt: { w: string[]; b: string[] }; fordel: number } {
  const tatt: { w: string[]; b: string[] } = { w: [], b: [] }
  for (const t of sjakk.history({ verbose: true })) {
    if (t.captured) tatt[t.color].push((t.color === 'w' ? 'b' : 'w') + t.captured.toUpperCase())
  }
  const rang = (b: string) => 'QRBNP'.indexOf(b.charAt(1))
  tatt.w.sort((a, b) => rang(a) - rang(b))
  tatt.b.sort((a, b) => rang(a) - rang(b))
  let fordel = 0
  for (const b of lesFen(sjakk.fen()).values()) fordel += (verdi[b.charAt(1)] ?? 0) * (b[0] === 'w' ? 1 : -1)
  return { tatt, fordel }
}
