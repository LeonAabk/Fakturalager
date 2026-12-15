# Fakturalager

Gratis verktøy for å lage en faktura og laste den ned som PDF. Statisk side uten server, database eller innlogging. Ingenting sendes noe sted; alt lagres bare i nettleseren (localStorage).

Live: https://aabakstudio.com/Fakturalager/ · Hjelp: https://aabakstudio.com/Fakturalager/hjelp.html

## Filer
- `index.html`, `hjelp.html`, `style.css`, `favicon.svg`
- `app.js`: skjema, forhåndsvisning, faner, nedlasting, lagret-liste
- `beregning.js`: tall, sum og MVA i hele øre
- `validering.js`: kontonummer og org.nr. (MOD11)
- `faktura.js`: fakturanummer, datoer, `fakturaModell()` (brukes av både forhåndsvisning og PDF)
- `pdf.js`: A4-PDF med pdf-lib
- `lagring.js`: localStorage (`fakturalager:`-nøkler)
- `vendor/`: pdf-lib og fontkit (MIT), lastes først ved nedlasting
- `fonts/`: Inter og Plus Jakarta Sans (OFL). `fonts/pdf/` er TTF til PDF-en.

## Utvikling
- `npm test` kjører testene (`node --test`, ingen avhengigheter).
- Push til `main` publiserer via GitHub Actions (`.github/workflows/deploy.yml`). Nye filer må legges til i `cp`-linjen der.
- Plan og senere ideer: `docs/plan.md`.
