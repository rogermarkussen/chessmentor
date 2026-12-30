import { kjorSteg, type Resultat, rapporter } from './felles.ts'

const resultater: Resultat[] = [await kjorSteg('motor', 'node', ['verktoy/hent-stockfish.ts'])]
if (resultater[0]?.kode === 0) {
  resultater.push(
    ...(await Promise.all([
      kjorSteg('regler og motor', 'pnpm', ['exec', 'vitest', 'run']),
      kjorSteg('bygg', 'pnpm', ['exec', 'vite', 'build']),
    ])),
  )
}
if (resultater.every((r) => r.kode === 0)) {
  resultater.push(await kjorSteg('brukerflyt i nettleser', 'pnpm', ['exec', 'playwright', 'test']))
}
process.exit(rapporter('bevis', resultater) ? 0 : 1)
