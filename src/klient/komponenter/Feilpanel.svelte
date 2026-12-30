<script lang="ts">
import type { Fasit, Feil, Forklaring } from '../../felles/veiledning.ts'

type Props = {
  feil: Feil
  forklaring: Forklaring | null
  fasit: Fasit | null
  opptatt: boolean
  prøvIgjen: () => void
  spillVidere: () => void
  visFasit: () => void
}
let { feil, forklaring, fasit, opptatt, prøvIgjen, spillVidere, visFasit }: Props = $props()
</script>

<section class="panel" aria-label="Veiledning">
  <h2>{feil.san} svekker stillingen</h2>
  <p class="sjanse">
    Vinnersjansen din falt fra <b>{Math.round(feil.vinnFør)} %</b> til <b>{Math.round(feil.vinnEtter)} %</b>.
  </p>
  <div class="tekst" aria-live="polite">
    {#if forklaring}
      <p>{forklaring.tekst}</p>
      <small>{forklaring.kilde === 'claude' ? 'Forklart av Claude ut fra Stockfish' : 'Fra Stockfish'}</small>
    {:else}
      <p class="venter">Lager en forklaring</p>
    {/if}
  </div>
  {#if fasit}
    <p class="fasit">Best var <b>{fasit.san}</b>. Videre: {fasit.linje.slice(1).join(' ')}</p>
  {/if}
  <div class="knapper">
    <button type="button" class="hoved" disabled={opptatt} onclick={prøvIgjen}>Prøv igjen</button>
    <button type="button" disabled={opptatt} onclick={spillVidere}>Spill videre</button>
    {#if !fasit}<button type="button" class="lenke" onclick={visFasit}>Vis det beste trekket</button>{/if}
  </div>
</section>

<style>
.panel {
  display: grid;
  gap: 10px;
  padding: 16px;
  border-radius: 12px;
  background: var(--flate-høy);
  animation: inn 180ms ease-out;
}
@keyframes inn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
h2 {
  margin: 0;
  font-size: 1.1rem;
}
p {
  margin: 0;
  line-height: 1.45;
}
.sjanse {
  color: var(--dempet);
}
.sjanse b {
  color: var(--tekst);
}
.tekst {
  display: grid;
  gap: 6px;
  min-height: 72px;
  align-content: start;
}
small {
  color: var(--dempet);
}
.venter {
  color: var(--dempet);
  animation: puls 0.9s infinite alternate;
}
@keyframes puls {
  from {
    opacity: 0.45;
  }
}
.fasit {
  padding-top: 10px;
  border-top: 1px solid var(--kant);
}
.knapper {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.lenke {
  grid-column: 1 / -1;
  border-color: transparent;
  background: none;
  color: var(--dempet);
}
@media (prefers-reduced-motion: reduce) {
  .panel,
  .venter {
    animation: none;
  }
}
</style>
