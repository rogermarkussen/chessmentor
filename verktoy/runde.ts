import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { git, lesSpor, skrivSpor, sporMappe } from './felles.ts'
import { spor } from './modell.ts'

const alle = lesSpor()
const siden = alle.slice(alle.findLastIndex((h) => h.type === 'runde') + 1)
const grupper = Map.groupBy(
  siden.filter((h) => !['landet', 'godkjent', 'kort'].includes(h.type)),
  (h) => `${h.type} / ${h.nokkel ?? 'uten nøkkel'}`,
)
const gjentatt = [...grupper].filter(([, h]) => h.length >= 2 || h.some((x) => x.alvorlig))
console.log(`${siden.length} hendelser siden forrige runde, ${gjentatt.length} mønstre`)
for (const [n, h] of gjentatt) console.log(`- ${n}: ${h.length}`)

const kjernen = git('show', 'origin/main:docs/kjernen.md')
const svar = spor<{ mønster: string; årsak: string; tiltak: string; bevis: string; tall: string }>(
  `Du er den ytre loopen i prosjektet. Du endrer ingenting, men foreslår ett tiltak i oppsettet.

${kjernen}

# Hendelser siden forrige runde
${siden.map((h) => JSON.stringify(h)).join('\n')}

# Mønstre som går igjen
${gjentatt.map(([n, h]) => `${n}: ${h.length}`).join('\n') || 'ingen'}

Følg punktene for runden. Foreslå det sterkeste tiltaket mot mønsteret som koster mest, ikke en retting av enkeltfeilen. Svar på norsk bokmål.`,
  {
    type: 'object',
    additionalProperties: false,
    required: ['mønster', 'årsak', 'tiltak', 'bevis', 'tall'],
    properties: Object.fromEntries(
      ['mønster', 'årsak', 'tiltak', 'bevis', 'tall'].map((k) => [k, { type: 'string' }]),
    ),
  },
  process.cwd(),
  false,
)
const mappe = join(sporMappe, 'runder')
mkdirSync(mappe, { recursive: true })
const fil = join(mappe, `${new Date().toISOString().slice(0, 19).replaceAll(':', '')}.md`)
writeFileSync(
  fil,
  `# Forslag fra runden\n\n${Object.entries(svar)
    .map(([k, v]) => `**${k}:** ${v}`)
    .join('\n\n')}\n`,
)
skrivSpor({ oppgave: 'runde', type: 'runde', nokkel: svar.mønster, hva: fil })
console.log(`Forslaget står i ${fil}\nTiltak: ${svar.tiltak}`)
