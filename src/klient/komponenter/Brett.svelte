<script lang="ts">
import { untrack } from 'svelte'
import { type Brikke, flyttBrikker } from '../../felles/brikker.ts'
import type { Farge } from '../../felles/parti.ts'

type Props = {
  fen: string
  snudd: boolean
  kanFlytte: Farge | null
  lovlige: Map<string, { til: string; forvandling: boolean }[]>
  siste: { fra: string; til: string } | null
  sjakk: string | null
  pil: { fra: string; til: string | null } | null
  flytt: (uci: string) => void
}
let { fen, snudd, kanFlytte, lovlige, siste, sjakk, pil, flytt }: Props = $props()

const navn: Record<string, string> = {
  K: 'konge',
  Q: 'dronning',
  R: 'tårn',
  B: 'løper',
  N: 'springer',
  P: 'bonde',
}
const kolonner = 'abcdefgh'
let teller = 0
let brikker = $state.raw<Brikke[]>(untrack(() => flyttBrikker([], fen, () => teller++)))
let valgt = $state<string | null>(null)
let drar = $state<{ id: number; fra: string; x: number; y: number } | null>(null)
let sluppet = $state<number | null>(null)
let over = $state<string | null>(null)
let velger = $state<{ fra: string; til: string } | null>(null)
let brett: HTMLDivElement

$effect.pre(() => {
  const ny = fen
  untrack(() => {
    brikker = flyttBrikker(brikker, ny, () => teller++)
    valgt = null
    velger = null
  })
})

let påFelt = $derived(new Map(brikker.map((b) => [b.felt, b])))
let mål = $derived(new Set((valgt ? lovlige.get(valgt) : undefined)?.map((t) => t.til)))
let pilform = $derived.by(() => {
  if (!pil) return null
  const a = plass(pil.fra)
  const b = plass(pil.til ?? pil.fra)
  const vinkel = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
  return { ...a, vinkel, lengde: Math.hypot(b.x - a.x, b.y - a.y) }
})
let velgerPlass = $derived(velger && plass(velger.til))
let felter = $derived(
  Array.from({ length: 64 }, (_, i) => {
    const k = snudd ? 7 - (i % 8) : i % 8
    const r = snudd ? Math.floor(i / 8) + 1 : 8 - Math.floor(i / 8)
    return { felt: `${kolonner[k]}${r}`, mørk: (k + r) % 2 === 1, bunn: i >= 56, venstre: i % 8 === 0 }
  }),
)

function plass(felt: string): { x: number; y: number } {
  const k = kolonner.indexOf(felt.charAt(0))
  const r = Number(felt[1]) - 1
  return snudd ? { x: 7 - k, y: r } : { x: k, y: 7 - r }
}

function feltVed(e: PointerEvent): string | null {
  const b = brett.getBoundingClientRect()
  const x = Math.floor(((e.clientX - b.left) / b.width) * 8)
  const y = Math.floor(((e.clientY - b.top) / b.height) * 8)
  if (x < 0 || x > 7 || y < 0 || y > 7) return null
  return felter[y * 8 + x]?.felt ?? null
}

function prøv(fra: string, til: string): boolean {
  const trekk = lovlige.get(fra)?.find((t) => t.til === til)
  if (!trekk) return false
  if (trekk.forvandling) velger = { fra, til }
  else flytt(fra + til)
  return true
}

function trykk(felt: string): boolean {
  if (valgt && valgt !== felt && prøv(valgt, felt)) return true
  const egen = kanFlytte && påFelt.get(felt)?.type[0] === kanFlytte
  valgt = egen && valgt !== felt ? felt : null
  return false
}

function ned(e: PointerEvent) {
  if (e.button !== 0 || velger) return
  const felt = feltVed(e)
  if (!felt) return
  e.preventDefault()
  const forrige = valgt
  if (forrige && forrige !== felt && prøv(forrige, felt)) return
  const b = påFelt.get(felt)
  if (!b || !kanFlytte || b.type[0] !== kanFlytte) {
    valgt = null
    return
  }
  brett.setPointerCapture(e.pointerId)
  valgt = felt
  drar = { id: b.id, fra: felt, x: Number.NaN, y: Number.NaN }
  avvelg = forrige === felt
  start = { x: e.clientX, y: e.clientY }
}

let avvelg = false
let start = { x: 0, y: 0 }

function beveg(e: PointerEvent) {
  if (!drar) return
  if (Number.isNaN(drar.x) && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 4) return
  const b = brett.getBoundingClientRect()
  drar.x = ((e.clientX - b.left) / b.width) * 8 - 0.5
  drar.y = ((e.clientY - b.top) / b.height) * 8 - 0.5
  over = feltVed(e)
}

function opp(e: PointerEvent) {
  if (!drar) return
  const { id, fra, x } = drar
  const til = feltVed(e)
  drar = null
  over = null
  if (Number.isNaN(x)) {
    if (avvelg) valgt = null
    return
  }
  if (til && til !== fra && lovlige.get(fra)?.some((t) => t.til === til)) {
    sluppet = id
    prøv(fra, til)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        sluppet = null
      }),
    )
  }
}

function avbryt() {
  drar = null
  over = null
  valgt = null
  velger = null
}

function tast(e: KeyboardEvent, felt: string) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    if (!velger) trykk(felt)
    return
  }
  if (e.key === 'Escape') return avbryt()
  const steg = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key]
  if (steg === undefined) return
  e.preventDefault()
  e.stopPropagation()
  const i = felter.findIndex((f) => f.felt === felt) + steg
  const nytt = felter[i]
  if (nytt) brett.querySelector<HTMLElement>(`[data-felt="${nytt.felt}"]`)?.focus()
}

function beskriv(felt: string): string {
  const b = påFelt.get(felt)
  return b ? `${felt} ${b.type[0] === 'w' ? 'hvit' : 'svart'} ${navn[b.type.charAt(1)]}` : felt
}

function stil(b: Brikke): string {
  const dratt = drar?.id === b.id && !Number.isNaN(drar.x) ? drar : null
  const venter = velger?.fra === b.felt ? plass(velger.til) : null
  const p = dratt ?? venter ?? plass(b.felt)
  return `transform: translate(${p.x * 100}%, ${p.y * 100}%)`
}
</script>

<div
  class={['brett', { aktiv: kanFlytte !== null }]}
  bind:this={brett}
  role="group"
  aria-label="Sjakkbrett"
  onpointerdown={ned}
  onpointermove={beveg}
  onpointerup={opp}
  onpointercancel={avbryt}
>
  <div class="felter">
    {#each felter as f (f.felt)}
      <button
        type="button"
        class={[
          'felt',
          {
            mørk: f.mørk,
            siste: siste?.fra === f.felt || siste?.til === f.felt,
            valgt: valgt === f.felt,
            over: over === f.felt && mål.has(f.felt),
            mål: mål.has(f.felt),
            slag: mål.has(f.felt) && påFelt.has(f.felt),
            sjakk: sjakk === f.felt,
          },
        ]}
        data-felt={f.felt}
        aria-label={beskriv(f.felt)}
        aria-pressed={valgt === f.felt}
        onkeydown={(e) => tast(e, f.felt)}
      >
        {#if f.venstre}<span class="rad">{f.felt[1]}</span>{/if}
        {#if f.bunn}<span class="kolonne">{f.felt[0]}</span>{/if}
      </button>
    {/each}
  </div>
  {#each brikker as b (b.id)}
    <div
      class={['brikke', { dratt: drar?.id === b.id && !Number.isNaN(drar.x), sluppet: sluppet === b.id }]}
      data-brikke={b.type}
      data-pa={b.felt}
      style={stil(b)}
    >
      <img src="/brikker/{b.type}.svg" alt="" draggable="false" />
    </div>
  {/each}
  {#if pil && pilform}
    <svg class="pil" viewBox="0 0 8 8" aria-hidden="true" data-pil="{pil.fra}{pil.til ?? ''}">
      <g transform="translate({pilform.x + 0.5} {pilform.y + 0.5}) rotate({pilform.vinkel})">
        {#if pil.til}
          <line x1="0.3" y1="0" x2={pilform.lengde - 0.4} y2="0" />
          <polygon
            points="{pilform.lengde - 0.05},0 {pilform.lengde - 0.5},-0.26 {pilform.lengde - 0.5},0.26"
          />
        {:else}
          <circle r="0.45" />
        {/if}
      </g>
    </svg>
  {/if}
  {#if velgerPlass}
    <div
      class="forvandling"
      role="dialog"
      tabindex="-1"
      aria-label="Velg offiser"
      style="left: {velgerPlass.x * 12.5}%; {velgerPlass.y === 0 ? 'top: 0' : 'bottom: 0'}"
      onpointerdown={(e) => e.stopPropagation()}
    >
      {#each ['Q', 'N', 'R', 'B'] as t (t)}
        <button
          type="button"
          aria-label={navn[t]}
          onclick={() => {
            const v = velger
            velger = null
            if (v) flytt(v.fra + v.til + t.toLowerCase())
          }}
        >
          <img src="/brikker/{kanFlytte ?? 'w'}{t}.svg" alt="" />
        </button>
      {/each}
      <button type="button" class="avbryt" aria-label="Avbryt" onclick={avbryt}>×</button>
    </div>
  {/if}
</div>

<style>
.brett {
  position: relative;
  aspect-ratio: 1;
  width: 100%;
  border-radius: 4px;
  container-type: inline-size;
  user-select: none;
  touch-action: none;
}
.felter {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  border-radius: inherit;
  overflow: hidden;
}
.felt {
  all: unset;
  position: relative;
  aspect-ratio: 1;
  background: var(--lyst-felt);
  color: var(--mørkt-felt);
}
.felt.mørk {
  background: var(--mørkt-felt);
  color: var(--lyst-felt);
}
.felt::before {
  content: '';
  position: absolute;
  inset: 0;
}
.felt.siste::before {
  background: rgb(255 255 51 / 0.45);
}
.felt.valgt::before {
  background: rgb(255 255 51 / 0.5);
}
.felt.sjakk::before {
  background: radial-gradient(circle, rgb(222 60 48 / 0.95) 15%, rgb(222 60 48 / 0) 75%);
}
.felt.mål::after {
  content: '';
  position: absolute;
  inset: 35%;
  border-radius: 50%;
  background: rgb(0 0 0 / 0.2);
}
.felt.slag::after {
  inset: 4%;
  background: none;
  border: 0.45vmin solid rgb(0 0 0 / 0.25);
}
.felt.over::before {
  background: rgb(255 255 51 / 0.55);
}
.felt:focus-visible {
  outline: 3px solid var(--aksent);
  outline-offset: -3px;
  z-index: 1;
}
.rad,
.kolonne {
  position: absolute;
  font: 700 2.8cqw / 1 'Liberation Sans', Arial, sans-serif;
}
.rad {
  top: 9%;
  left: 6%;
}
.kolonne {
  right: 7%;
  bottom: 5%;
}
.brikke {
  position: absolute;
  top: 0;
  left: 0;
  width: 12.5%;
  height: 12.5%;
  pointer-events: none;
  transition: transform 190ms cubic-bezier(0.2, 0.75, 0.25, 1);
  will-change: transform;
}
.brikke img {
  width: 100%;
  height: 100%;
  display: block;
  transition: transform 120ms ease-out;
}
.brikke.dratt {
  z-index: 5;
  transition: none;
}
.brikke.dratt img {
  transform: scale(1.12);
  filter: drop-shadow(0 8px 8px rgb(0 0 0 / 0.35));
}
.brikke.sluppet {
  transition: none;
}
.brett.aktiv {
  cursor: pointer;
}
.brett:has(.dratt) {
  cursor: grabbing;
}
.pil {
  position: absolute;
  inset: 0;
  z-index: 6;
  pointer-events: none;
  opacity: 0.8;
}
.pil circle,
.pil line {
  fill: none;
  stroke: #15781b;
  stroke-width: 0.09;
}
.pil line {
  stroke-width: 0.18;
}
.pil polygon {
  fill: #15781b;
}
.forvandling {
  position: absolute;
  z-index: 10;
  width: 12.5%;
  display: grid;
  background: var(--flate-høy);
  border-radius: 6px;
  box-shadow: 0 12px 36px rgb(0 0 0 / 0.5);
  overflow: hidden;
}
.forvandling button {
  all: unset;
  aspect-ratio: 1;
  cursor: pointer;
}
.forvandling button:hover,
.forvandling button:focus-visible {
  background: var(--aksent);
}
.forvandling img {
  width: 100%;
  height: 100%;
  display: block;
}
.forvandling .avbryt {
  aspect-ratio: 2.4;
  display: grid;
  place-items: center;
  line-height: 1;
  color: var(--tekst);
  font-size: 1.3rem;
}
@media (prefers-reduced-motion: reduce) {
  .brikke,
  .brikke img {
    transition: none;
  }
}
</style>
