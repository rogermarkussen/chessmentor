import { git } from './felles.ts'

const vernet =
  /^(verktoy\/|\.github\/|\.agents\/|docs\/kjernen\.md|AGENTS\.md|biome\.json|tsconfig\.json|playwright\.config\.ts|vite\.config\.ts)/

function skript(rev: string): string {
  return JSON.stringify(JSON.parse(git('show', `${rev}:package.json`)).scripts)
}

export function svekkelser(base: string, sha: string): string[] {
  const funn: string[] = []
  const slettet = new Set(
    git('diff', '--no-renames', '--name-only', '--diff-filter=D', '-z', base, sha).split('\0'),
  )
  for (const linje of git('diff', '--no-renames', '--numstat', '-z', base, sha).split('\0').filter(Boolean)) {
    const [, fjernet, ...rest] = linje.split('\t')
    const fil = rest.join('\t')
    if (vernet.test(fil)) funn.push(`${fil} er en del av sperrene`)
    else if (/^(tests|e2e)\//.test(fil) && slettet.has(fil)) funn.push(`${fil} er slettet`)
    else if (/^(tests|e2e)\//.test(fil) && fjernet !== '0')
      funn.push(`${fil} har fått fjernet ${fjernet} linjer`)
  }
  if (skript(base) !== skript(sha)) funn.push('skriptene i package.json er endret')
  return funn
}
