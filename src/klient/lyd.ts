export type Lyd = 'trekk' | 'slag' | 'rokade' | 'forvandling' | 'sjakk' | 'slutt'

type Slag = { ved: number; tone: number; styrke: number; klang: number; støy: number }

const lyder: Record<Lyd, Slag[]> = {
  trekk: [{ ved: 0, tone: 260, styrke: 0.75, klang: 0.03, støy: 0.35 }],
  slag: [
    { ved: 0, tone: 340, styrke: 0.95, klang: 0.022, støy: 0.9 },
    { ved: 0.035, tone: 210, styrke: 0.7, klang: 0.035, støy: 0.4 },
  ],
  rokade: [
    { ved: 0, tone: 260, styrke: 0.75, klang: 0.03, støy: 0.35 },
    { ved: 0.12, tone: 225, styrke: 0.75, klang: 0.034, støy: 0.35 },
  ],
  forvandling: [
    { ved: 0, tone: 260, styrke: 0.6, klang: 0.03, støy: 0.35 },
    { ved: 0.08, tone: 520, styrke: 0.4, klang: 0.09, støy: 0 },
    { ved: 0.16, tone: 780, styrke: 0.4, klang: 0.13, støy: 0 },
  ],
  sjakk: [
    { ved: 0, tone: 300, styrke: 0.8, klang: 0.03, støy: 0.4 },
    { ved: 0.07, tone: 620, styrke: 0.5, klang: 0.07, støy: 0.1 },
  ],
  slutt: [
    { ved: 0, tone: 392, styrke: 0.5, klang: 0.16, støy: 0.15 },
    { ved: 0.14, tone: 330, styrke: 0.5, klang: 0.16, støy: 0 },
    { ved: 0.28, tone: 262, styrke: 0.55, klang: 0.26, støy: 0 },
  ],
}

export function hvilkenLyd(san: string, slutt: boolean): Lyd {
  if (slutt) return 'slutt'
  if (san.endsWith('+')) return 'sjakk'
  if (san.includes('=')) return 'forvandling'
  if (san.startsWith('O-O')) return 'rokade'
  return san.includes('x') ? 'slag' : 'trekk'
}

export function lagLyd(lyd: Lyd, takt: number): Float32Array<ArrayBuffer> {
  const slag = lyder[lyd]
  const varighet = Math.max(...slag.map((s) => s.ved + s.klang * 7))
  const ut = new Float32Array(Math.ceil(varighet * takt))
  for (const s of slag) {
    const fra = Math.round(s.ved * takt)
    let støy = 0
    let frø = 12345
    for (let i = 0; fra + i < ut.length; i++) {
      const t = i / takt
      const kropp =
        Math.sin(2 * Math.PI * s.tone * t) * Math.exp(-t / s.klang) +
        0.45 * Math.sin(2 * Math.PI * s.tone * 2.71 * t) * Math.exp(-t / (s.klang * 0.4)) +
        0.2 * Math.sin(2 * Math.PI * s.tone * 5.2 * t) * Math.exp(-t / (s.klang * 0.2))
      frø = (frø * 1103515245 + 12345) % 2147483648
      støy += 0.4 * (frø / 1073741824 - 1 - støy)
      const anslag = Math.min(1, t / 0.0008)
      const nå = ut[fra + i] ?? 0
      ut[fra + i] = nå + 0.5 * s.styrke * anslag * (kropp + s.støy * støy * Math.exp(-t / 0.006))
    }
  }
  return ut.map((x) => Math.tanh(x))
}

let kontekst: AudioContext | null = null
const ferdige = new Map<Lyd, AudioBuffer>()

export function spillLyd(lyd: Lyd) {
  kontekst ??= new AudioContext({ latencyHint: 'interactive' })
  if (kontekst.state === 'suspended') kontekst.resume().catch(() => {})
  let buffer = ferdige.get(lyd)
  if (!buffer) {
    const prøver = lagLyd(lyd, kontekst.sampleRate)
    buffer = kontekst.createBuffer(1, prøver.length, kontekst.sampleRate)
    buffer.copyToChannel(prøver, 0)
    ferdige.set(lyd, buffer)
  }
  const kilde = kontekst.createBufferSource()
  kilde.buffer = buffer
  kilde.connect(kontekst.destination)
  kilde.start()
}
