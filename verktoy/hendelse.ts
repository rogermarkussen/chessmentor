import { parseArgs } from 'node:util'
import { skrivSpor } from './felles.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    kostnad: { type: 'string' },
    aarsak: { type: 'string' },
    alvorlig: { type: 'boolean', default: false },
  },
})
const [oppgave, type, nokkel, hva] = positionals
if (!oppgave || !type || !nokkel || !hva) {
  console.error(
    'Bruk: pnpm hendelse <oppgave> <type> <nøkkel> "<hva>" [--kostnad …] [--aarsak …] [--alvorlig]',
  )
  process.exit(1)
}
skrivSpor({
  oppgave,
  type,
  nokkel,
  hva,
  kostnad: values.kostnad,
  årsak: values.aarsak,
  alvorlig: values.alvorlig || undefined,
})
