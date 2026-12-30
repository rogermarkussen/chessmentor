---
name: project-goals
description: Målene for ChessMentor i prioritert rekkefølge, med grensene som avgjør om noe er godt nok. Les når du prioriterer, skriver hva ferdig betyr, eller rapporterer resultater.
---

# Mål for ChessMentor

**Formålet:** en lokal sjakkhjelper der Roger spiller, får veiledning og blir bedre av sine egne partier.

**Ikke mål:** hjelp i pågående partier andre steder, flere brukere, mobil, eller en egen motor.

| # | Mål | Grense | Slik måles det |
|---|---|---|---|
| 1 | Rådene er riktige | Ingen ulovlige trekk eller vurderinger i strid med motoren i et fast prøvesett | Test av hver forklaring mot reglene og Stockfish. Kommer med veiledningen |
| 2 | Ingenting går tapt | Alle fullførte trekk finnes etter en brå stopp, og en sikkerhetskopi kan hentes tilbake | Test som dreper programmet midt i et parti |
| 3 | Brettet er raskt | Brikken begynner å flytte seg innen 50 ms i 95 av 100 trekk på Rogers maskin | Måling i nettlesertesten |
| 4 | Treningen treffer | Hvert forslag viser til minst tre av Rogers egne stillinger | Test på forslagene. Kommer med treningen |
| 5 | Roger blir bedre | Færre feil av typen det er trent på, målt over 20 nye partier | Historikken i appen. Kommer med treningen |

- Et lavere mål forbedres aldri på bekostning av et høyere.
- Tjener oppgaven ingen av målene, er den nytt omfang. Si det før du bygger.
- Er noe ikke målt, skriver du «ikke målt».

Roger eier målene.
