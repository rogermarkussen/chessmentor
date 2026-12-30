import { git } from './felles.ts'

const vernet =
  /^(verktoy\/|\.github\/|\.agents\/|docs\/kjernen\.md|AGENTS\.md|biome\.json|tsconfig\.json|playwright\.config\.ts|vite\.config\.ts)/

function skript(rev: string): string {
  return JSON.stringify(JSON.parse(git('show', `${rev}:package.json`)).scripts)
}

export function svekkelser(base: string, sha: string, medTester: boolean): string[] {
  const funn: string[] = []
  for (const linje of git('diff', '--no-renames', '--numstat', base, sha).split('\n').filter(Boolean)) {
    const [, fjernet, fil = ''] = linje.split('\t')
    if (vernet.test(fil)) funn.push(`${fil} er en del av sperrene`)
    else if (medTester && /^(tests|e2e)\//.test(fil) && fjernet !== '0')
      funn.push(`${fil} har fått fjernet ${fjernet} linjer`)
  }
  if (skript(base) !== skript(sha)) funn.push('skriptene i package.json er endret')
  return funn
}
