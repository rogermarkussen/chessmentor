# ChessMentor

En lokal sjakkhjelper for Linux: brett, Stockfish som motstander, veiledning, åpninger og trening på egne feil. Målene står i skillen `project-goals`, prinsippene i `design-principles`, og flyten i `docs/kjernen.md`.

## Kommandoer

- `pnpm sjekk`: format, lint og typer. Kjør etter hver endring.
- `pnpm bevis`: regler mot fasit, motor, bygg og brukerflyt i nettleser. Kjør før kontroll.
- `pnpm kontroll <sak>`: en annen modell kontrollerer det som er sjekket inn.
- `pnpm land <sak> --godkjent "<Rogers ord>"`: eneste vei til `main`.
- `pnpm hendelse <sak> <type> <nøkkel> "<hva>"`: skriv ned noe som gikk tregt eller galt.
- `pnpm runde`: den ytre loopen. `land` starter den etter ti landinger eller en alvorlig feil.
- `pnpm start`: bygg og åpne appen.

## Fra oppgave til landing

1. Oppgaven er en sak på GitHub med hva som skal være sant når den er ferdig.
2. Lag grenen `sak-<nummer>-<stikkord>` fra `origin/main`. Jobber flere samtidig, har hver sitt worktree.
3. Bygg med en test som er rød uten endringen. Kjør `sjekk` og `bevis`, og sjekk inn.
4. Kjør `kontroll`. Rett funnene og kjør på nytt. Etter to avslag avgjør Roger.
5. Vis resultatet til Roger, og kjør `land` når Roger har sagt ja.

Endrer du sperrene, spør du Roger om akkurat det og bruker `--sperreendring "<Rogers ord>"`. Skriv aldri inn en godkjenning Roger ikke har gitt.

## Autonomi

Nivå 1: Roger godkjenner hver landing. Bare Roger endrer nivået i `verktoy/autonomi.json`.

## Spør alltid Roger før du

- sletter eller endrer lagrede partier på en måte som ikke kan angres
- bruker penger, API-nøkler eller nye kontoer
- deler appen eller gjør noe nytt offentlig
- sender andre opplysninger enn stillinger og trekk til språkmodellene
- endrer mål, grenser, sperrer eller regelsettet på GitHub

## Husk

- Repoet er offentlig: ingen partier, brukernavn, e-postadresser eller hemmeligheter i kode, saker eller commiter.
- Bruk `pnpm`. Kode skrives uten kommentarer. Tekst til Roger er på norsk bokmål.
- `claude` og `codex` startes som de er, med Rogers egen innlogging. Appen leser aldri innloggingsfilene.
- Chess.com hentes med én forespørsel om gangen, med pause og nytt forsøk ved 429.
- Partier og motor ligger i `~/.local/share/chessmentor/`, spor i `~/.local/state/chessmentor/`.
- Valg som binder andre, står i `docs/beslutninger.md`.
