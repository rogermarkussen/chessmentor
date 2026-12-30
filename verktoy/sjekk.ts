import { kjorSteg, rapporter } from './felles.ts'

const resultater = await Promise.all([
  kjorSteg('format og lint', 'pnpm', ['exec', 'biome', 'ci', '--error-on-warnings', '.']),
  kjorSteg('typer', 'pnpm', ['exec', 'tsc', '--runExternalCode']),
  kjorSteg('svelte', 'pnpm', ['exec', 'svelte-check', '--fail-on-warnings', '--output', 'human']),
])
process.exit(rapporter('sjekk', resultater) ? 0 : 1)
