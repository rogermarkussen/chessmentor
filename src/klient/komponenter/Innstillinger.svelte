<script lang="ts">
import type { Innstillinger } from '../innstillinger.ts'

type Props = { valg: Innstillinger; endre: (i: Innstillinger) => void; lukk: () => void }
let { valg, endre, lukk }: Props = $props()
const varsler: [Innstillinger['varsel'], string, string][] = [
  ['av', 'Aldri', 'Du kan fortsatt be om hint.'],
  ['store', 'Ved tydelige feil', 'Når vinnersjansen faller med minst 15 prosentpoeng.'],
  ['små', 'Også ved mindre feil', 'Når den faller med minst 8 prosentpoeng.'],
]

function åpne(d: HTMLDialogElement) {
  d.showModal()
}
</script>

<dialog aria-labelledby="veiledning" {@attach åpne} onclose={lukk}>
  <form method="dialog">
    <h2 id="veiledning">Veiledning</h2>
    <fieldset>
      <legend>Si fra om feil</legend>
      {#each varsler as [verdi, tittel, hjelp] (verdi)}
        <label>
          <input
            type="radio"
            name="varsel"
            value={verdi}
            checked={valg.varsel === verdi}
            onchange={() => endre({ ...valg, varsel: verdi })}
          />
          <span>{tittel}<small>{hjelp}</small></span>
        </label>
      {/each}
    </fieldset>
    <fieldset>
      <legend>Forklaring</legend>
      <label>
        <input
          type="checkbox"
          checked={valg.claude}
          onchange={(e) => endre({ ...valg, claude: e.currentTarget.checked })}
        />
        <span>La Claude forklare feilen<small>Stillingen og trekkene sendes til Anthropic. Uten dette får du motorens korte forklaring.</small></span>
      </label>
    </fieldset>
    <button type="submit" class="hoved">Ferdig</button>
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
  background: rgb(10 10 9 / 0.6);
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
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  padding: 0;
  margin-bottom: 10px;
  color: var(--dempet);
}
label {
  display: grid;
  grid-template-columns: 20px 1fr;
  gap: 10px;
  cursor: pointer;
}
input {
  width: 18px;
  height: 18px;
  margin: 2px 0 0;
  accent-color: var(--aksent);
}
small {
  display: block;
  margin-top: 2px;
  color: var(--dempet);
  font-size: 0.85rem;
}
.hoved {
  justify-self: end;
}
</style>
