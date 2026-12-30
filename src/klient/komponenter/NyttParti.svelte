<script lang="ts">
import { type Farge, styrkeMaks, styrkeMin } from '../../felles/parti.ts'

type Props = {
  styrke: number
  kanAvbryte: boolean
  pågår: boolean
  start: (farge: Farge, styrke: number) => void
  lukk: () => void
}
let { styrke = $bindable(), kanAvbryte, pågår, start, lukk }: Props = $props()
let valg = $state<Farge | 'tilfeldig'>('w')
const farger: [Farge | 'tilfeldig', string][] = [
  ['w', 'Hvit'],
  ['tilfeldig', 'Tilfeldig'],
  ['b', 'Svart'],
]

function åpne(d: HTMLDialogElement) {
  d.showModal()
}

function send(e: SubmitEvent) {
  e.preventDefault()
  start(valg === 'tilfeldig' ? (Math.random() < 0.5 ? 'w' : 'b') : valg, styrke)
}
</script>

<dialog
  aria-labelledby="nytt-parti"
  {@attach åpne}
  oncancel={(e) => {
    e.preventDefault()
    if (kanAvbryte) lukk()
  }}
>
  <form onsubmit={send}>
    <h2 id="nytt-parti">Nytt parti</h2>
    <fieldset>
      <legend>Du spiller</legend>
      <div class="farger">
        {#each farger as [verdi, tekst] (verdi)}
          <label class={{ på: valg === verdi }}>
            <input type="radio" name="farge" value={verdi} bind:group={valg} />
            {#if verdi === 'tilfeldig'}
              <span class="to"><img src="/brikker/wK.svg" alt="" /><img src="/brikker/bK.svg" alt="" /></span>
            {:else}
              <img src="/brikker/{verdi}K.svg" alt="" />
            {/if}
            {tekst}
          </label>
        {/each}
      </div>
    </fieldset>
    <label class="styrke">
      <span>Styrken til Stockfish <output>{styrke === styrkeMaks ? 'Full styrke' : styrke}</output></span>
      <input
        type="range"
        min={styrkeMin}
        max={styrkeMaks}
        step="10"
        bind:value={styrke}
        aria-label="Styrken til Stockfish"
      />
      <small>Tallet er omtrentlig og ikke det samme som rating på Chess.com.</small>
    </label>
    {#if pågår}<p class="merk">Partiet du spiller nå, blir lagret som uavsluttet.</p>{/if}
    <div class="knapper">
      {#if kanAvbryte}<button type="button" onclick={lukk}>Avbryt</button>{/if}
      <button type="submit" class="hoved">Start partiet</button>
    </div>
  </form>
</dialog>

<style>
dialog {
  width: min(430px, 92vw);
  padding: 28px;
  border: 1px solid var(--kant);
  border-radius: 14px;
  background: var(--flate-høy);
  color: var(--tekst);
  box-shadow: 0 30px 90px rgb(0 0 0 / 0.55);
}
dialog::backdrop {
  background: rgb(8 12 11 / 0.6);
}
form {
  display: grid;
  gap: 22px;
}
h2 {
  margin: 0;
  font-size: 1.35rem;
}
fieldset {
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  padding: 0;
  margin-bottom: 8px;
  color: var(--dempet);
}
.farger {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.farger label {
  display: grid;
  justify-items: center;
  gap: 4px;
  padding: 12px 6px 10px;
  border: 1px solid var(--kant);
  border-radius: 10px;
  background: var(--flate);
  cursor: pointer;
}
.farger label.på {
  border-color: var(--aksent);
  background: color-mix(in srgb, var(--aksent) 16%, var(--flate));
}
.farger label:focus-within {
  outline: 2px solid var(--aksent);
  outline-offset: 2px;
}
.farger input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.farger img {
  width: 44px;
  height: 44px;
}
.to {
  display: flex;
}
.to img + img {
  margin-left: -16px;
}
.styrke {
  display: grid;
  gap: 8px;
}
.styrke span {
  display: flex;
  justify-content: space-between;
  color: var(--dempet);
}
output {
  color: var(--tekst);
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
input[type='range'] {
  width: 100%;
  accent-color: var(--aksent);
}
small,
.merk {
  margin: 0;
  color: var(--dempet);
  font-size: 0.85rem;
}
.knapper {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
