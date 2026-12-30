<script lang="ts">
import type { Chess } from 'chess.js'
import { tick } from 'svelte'
import { materiell } from '../felles/brikker.ts'
import {
  delUci,
  type Farge,
  gjørTrekk,
  type Parti,
  type Slutt,
  spillAv,
  startFen,
  styrkeMaks,
  vurderSlutt,
} from '../felles/parti.ts'
import { ApiFeil, giOpp, hentMotortrekk, hentParti, hentSiste, nyttParti, sendTrekk } from './api.ts'
import Brett from './komponenter/Brett.svelte'
import NyttParti from './komponenter/NyttParti.svelte'
import { hvilkenLyd, spillLyd } from './lyd.ts'

let parti = $state.raw<Parti | null>(null)
let vist = $state(0)
let snudd = $state(false)
let styrke = $state(1600)
let velgerNytt = $state(false)
let bekrefter = $state(false)
let tenker = $state(false)
let venter = $state(false)
let feil = $state<string | null>(null)
let liste = $state<HTMLOListElement>()
let lyd = $state(localStorage.getItem('lyd') !== 'av')

let trekk = $derived(parti?.trekk ?? [])
let nå = $derived(vist === trekk.length)
let fen = $derived(vist === 0 ? startFen : (trekk[vist - 1]?.fen ?? startFen))
let sjakk = $derived<Chess>(spillAv(trekk.slice(0, vist)))
let minTur = $derived(
  parti !== null && !parti.resultat && (trekk.length % 2 === 0 ? 'w' : 'b') === parti.farge,
)
let kanFlytte = $derived(parti && minTur && nå && !venter ? parti.farge : null)
let lovlige = $derived.by(() => {
  const ut = new Map<string, { til: string; forvandling: boolean }[]>()
  if (!kanFlytte) return ut
  for (const t of sjakk.moves({ verbose: true })) {
    const til = ut.get(t.from) ?? []
    if (!til.some((x) => x.til === t.to)) til.push({ til: t.to, forvandling: t.isPromotion() })
    ut.set(t.from, til)
  }
  return ut
})
let siste = $derived.by(() => {
  const t = trekk[vist - 1]
  if (!t) return null
  const { from, to } = delUci(t.uci)
  return { fra: from, til: to }
})
let kongeISjakk = $derived(
  sjakk.inCheck() ? (sjakk.findPiece({ type: 'k', color: sjakk.turn() })[0] ?? null) : null,
)
let par = $derived(
  Array.from({ length: Math.ceil(trekk.length / 2) }, (_, i) => ({
    nr: i + 1,
    hvit: i * 2 + 1,
    svart: i * 2 + 2,
  })),
)
let stoff = $derived(materiell(sjakk))
let øverst = $derived<Farge>(snudd ? 'w' : 'b')

const slutter: Record<Slutt, string> = {
  matt: 'Sjakk matt',
  patt: 'Patt',
  gjentakelse: 'Samme stilling tre ganger',
  materiale: 'For få brikker til å sette matt',
  '50 trekk': 'Femti trekk uten slag eller bondetrekk',
  oppgitt: 'Du ga opp',
}
let status = $derived.by(() => {
  if (!parti) return ''
  if (parti.resultat && parti.slutt) {
    const uavgjort = parti.resultat === '1/2-1/2'
    const vant = (parti.resultat === '1-0') === (parti.farge === 'w')
    return `${uavgjort ? 'Remis' : vant ? 'Du vant' : 'Du tapte'}. ${slutter[parti.slutt]}.`
  }
  if (tenker) return 'Stockfish tenker'
  return minTur ? 'Din tur' : 'Venter på Stockfish'
})

function ta(p: Parti) {
  parti = p
  vist = p.trekk.length
}

function hør(p: Parti, nr = p.trekk.length) {
  const t = p.trekk[nr - 1]
  if (lyd && t) spillLyd(hvilkenLyd(t.san, p.resultat !== null && nr === p.trekk.length))
}

function byttLyd() {
  lyd = !lyd
  localStorage.setItem('lyd', lyd ? 'på' : 'av')
  if (lyd) spillLyd('trekk')
}

async function forsøk(jobb: () => Promise<void>) {
  try {
    feil = null
    await jobb()
  } catch (e) {
    feil = e instanceof Error ? e.message : 'Noe gikk galt'
  }
}

async function hentPåNytt(id: number) {
  const lagret = await hentParti(id)
  if (parti?.id === id) ta(lagret)
}

async function motorSpiller() {
  const p = parti
  if (!p || p.resultat || (p.trekk.length % 2 === 0 ? 'w' : 'b') === p.farge) return
  tenker = true
  try {
    const ny = await hentMotortrekk(p.id, p.trekk.length)
    if (parti?.id === p.id && !parti.resultat) {
      ta(ny)
      hør(ny)
    }
  } catch (e) {
    if (!(e instanceof ApiFeil) || e.kode !== 409) throw e
    await hentPåNytt(p.id)
  } finally {
    if (parti?.id === p.id) tenker = false
  }
}

function flytt(uci: string) {
  const p = parti
  if (!p || !kanFlytte) return
  const før = p
  const s = spillAv(p.trekk)
  const t = gjørTrekk(s, uci)
  const etter = { ...p, ...vurderSlutt(s), trekk: [...p.trekk, t] }
  ta(etter)
  hør(etter)
  venter = true
  forsøk(async () => {
    try {
      const lagret = await sendTrekk(p.id, uci, p.trekk.length)
      if (parti?.id !== p.id) return
      parti = lagret
    } catch (e) {
      if (parti?.id === p.id) ta(før)
      await hentPåNytt(p.id).catch(() => {})
      throw e
    } finally {
      venter = false
    }
    await motorSpiller()
  })
}

function startNytt(farge: Farge, s: number) {
  forsøk(async () => {
    const p = await nyttParti(farge, s)
    ta(p)
    snudd = farge === 'b'
    tenker = false
    velgerNytt = false
    await motorSpiller()
  })
}

function giOppNå() {
  bekrefter = false
  const p = parti
  if (!p) return
  forsøk(async () => {
    try {
      const ferdig = await giOpp(p.id, p.trekk.length)
      if (parti?.id !== p.id) return
      ta(ferdig)
      if (lyd) spillLyd('slutt')
      tenker = false
    } catch (e) {
      await hentPåNytt(p.id).catch(() => {})
      throw e
    }
  })
}

function bla(til: number) {
  const nytt = Math.max(0, Math.min(trekk.length, til))
  if (parti && nytt === vist + 1) hør(parti, nytt)
  vist = nytt
}

function tast(e: KeyboardEvent) {
  if (velgerNytt || e.ctrlKey || e.altKey || e.metaKey) return
  if (e.target instanceof HTMLInputElement) return
  if (e.key === 'ArrowLeft') bla(vist - 1)
  else if (e.key === 'ArrowRight') bla(vist + 1)
  else if (e.key === 'Home') bla(0)
  else if (e.key === 'End') bla(trekk.length)
  else if (e.key === 'f') snudd = !snudd
  else if (e.key === 'm') byttLyd()
  else return
  e.preventDefault()
}

$effect(() => {
  vist
  tick().then(() => liste?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }))
})

forsøk(async () => {
  const p = await hentSiste()
  if (!p) {
    velgerNytt = true
    return
  }
  ta(p)
  styrke = p.styrke
  snudd = p.farge === 'b'
  await motorSpiller()
})
</script>

<svelte:window onkeydown={tast} />

{#snippet spiller(farge: Farge)}
  <div class="spiller">
    <strong>{parti?.farge === farge ? 'Deg' : 'Stockfish'}</strong>
    {#if parti && parti.farge !== farge}
      <span class="dempet">{parti.styrke === styrkeMaks ? 'full styrke' : parti.styrke}</span>
    {/if}
    <span class="tatt" aria-label="Tatte brikker">
      {#each stoff.tatt[farge] as b, i (i)}<img src="/brikker/{b}.svg" alt="" />{/each}
      {#if (farge === 'w' ? stoff.fordel : -stoff.fordel) > 0}
        <span class="dempet">+{Math.abs(stoff.fordel)}</span>
      {/if}
    </span>
  </div>
{/snippet}

<main>
  <section class="bord" aria-label="Partiet">
    {@render spiller(øverst)}
    <Brett {fen} {snudd} {kanFlytte} {lovlige} {siste} sjakk={kongeISjakk} {flytt} />
    {@render spiller(øverst === 'w' ? 'b' : 'w')}
  </section>

  <aside>
    <header>
      <h1>ChessMentor</h1>
      <button type="button" class="lyd" aria-label="Lyd" aria-pressed={lyd} title={lyd ? 'Slå av lyden' : 'Slå på lyden'} onclick={byttLyd}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
          {#if lyd}<path d="M15 9a4.2 4.2 0 0 1 0 6M17.5 6.5a7.8 7.8 0 0 1 0 11" />{:else}<path d="m15.5 9.5 5 5m0-5-5 5" />{/if}
        </svg>
      </button>
    </header>
    <p class={['status', { ferdig: parti?.resultat }]} role="status">
      {status}{#if tenker}<span class="prikker" aria-hidden="true"><i></i><i></i><i></i></span>{/if}
    </p>
    {#if feil}
      <div class="feil" role="alert">
        <span>{feil}</span>
        {#if parti && !parti.resultat && !minTur}
          <button type="button" onclick={() => forsøk(motorSpiller)}>Prøv igjen</button>
        {/if}
      </div>
    {/if}
    <ol bind:this={liste} aria-label="Trekk">
      {#each par as p (p.nr)}
        <li>
          <span class="nr">{p.nr}</span>
          {#each [p.hvit, p.svart] as n (n)}
            {#if trekk[n - 1]}
              <button type="button" aria-current={vist === n ? 'true' : undefined} onclick={() => bla(n)}>
                {trekk[n - 1]?.san}
              </button>
            {/if}
          {/each}
        </li>
      {:else}
        <li class="tom">Trekkene kommer her når partiet er i gang.</li>
      {/each}
    </ol>
    <div class="bla" role="group" aria-label="Bla i partiet">
      <button type="button" aria-label="Til starten" disabled={vist === 0} onclick={() => bla(0)}>«</button>
      <button type="button" aria-label="Forrige trekk" disabled={vist === 0} onclick={() => bla(vist - 1)}>‹</button>
      <button type="button" aria-label="Neste trekk" disabled={nå} onclick={() => bla(vist + 1)}>›</button>
      <button type="button" aria-label="Til siste trekk" disabled={nå} onclick={() => bla(trekk.length)}>»</button>
    </div>
    <div class="valg">
      {#if bekrefter}
        <button type="button" class="fare" onclick={giOppNå}>Ja, gi opp</button>
        <button type="button" onclick={() => { bekrefter = false }}>Spill videre</button>
      {:else}
        <button type="button" class="hoved" onclick={() => { velgerNytt = true }}>Nytt parti</button>
        <button type="button" onclick={() => { snudd = !snudd }}>Snu brettet</button>
        <button type="button" disabled={!parti || !!parti.resultat || venter} onclick={() => { bekrefter = true }}>
          Gi opp
        </button>
      {/if}
    </div>
  </aside>
</main>

{#if velgerNytt}
  <NyttParti
    bind:styrke
    kanAvbryte={parti !== null}
    pågår={parti !== null && !parti.resultat && trekk.length > 0}
    start={startNytt}
    lukk={() => { velgerNytt = false }}
  />
{/if}

<style>
main {
  --side: min(calc(100vh - 128px), calc(100vw - 420px));
  min-height: 100vh;
  display: grid;
  grid-template-columns: var(--side) 320px;
  gap: 36px;
  justify-content: center;
  align-content: center;
  padding: 16px 24px;
}
.bord {
  display: grid;
  gap: 8px;
}
.spiller {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 32px;
}
.dempet {
  color: var(--dempet);
  font-variant-numeric: tabular-nums;
}
.tatt {
  display: flex;
  align-items: center;
  margin-left: auto;
}
.tatt img {
  width: 22px;
  height: 22px;
  margin-left: -6px;
}
.tatt .dempet {
  margin-left: 8px;
}
aside {
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: calc(var(--side) + 80px);
  min-height: 0;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.lyd {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border-color: transparent;
  background: none;
  color: var(--dempet);
}
.lyd svg {
  width: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
h1 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--dempet);
  line-height: 32px;
}
.status {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 650;
  line-height: 1.25;
  text-wrap: balance;
}
.status.ferdig {
  color: var(--aksent);
}
.prikker i {
  display: inline-block;
  width: 5px;
  height: 5px;
  margin-left: 5px;
  border-radius: 50%;
  background: var(--aksent);
  animation: puls 1s infinite alternate;
}
.prikker i:nth-child(2) {
  animation-delay: 0.2s;
}
.prikker i:nth-child(3) {
  animation-delay: 0.4s;
}
@keyframes puls {
  from {
    opacity: 0.25;
  }
}
@media (prefers-reduced-motion: reduce) {
  .prikker i {
    animation: none;
  }
}
.feil {
  display: grid;
  gap: 8px;
  padding: 12px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--fare) 22%, var(--flate));
}
ol {
  flex: 1;
  min-height: 80px;
  margin: 0;
  padding: 8px;
  overflow-y: auto;
  list-style: none;
  border-radius: 12px;
  background: var(--flate);
}
li {
  display: grid;
  grid-template-columns: 34px 1fr 1fr;
  align-items: center;
}
li.tom {
  display: block;
  padding: 10px;
  color: var(--dempet);
}
.nr {
  padding-left: 8px;
  color: var(--dempet);
  font-variant-numeric: tabular-nums;
}
li button {
  all: unset;
  padding: 5px 10px;
  border-radius: 6px;
  cursor: pointer;
}
li button:hover {
  background: var(--flate-høy);
}
li button[aria-current] {
  background: var(--aksent);
  color: var(--på-aksent);
  font-weight: 650;
}
li button:focus-visible {
  outline: 2px solid var(--aksent);
}
.bla {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.bla button {
  font-size: 1.2rem;
  line-height: 1;
}
.valg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.valg .hoved {
  grid-column: 1 / -1;
}
</style>
