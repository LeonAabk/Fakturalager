# Fakturalager – plan for første versjon

Sist oppdatert: 2026-12-15. **Status: steg 1–9 ferdig, første versjon er live.**

## Mål
Gratis verktøy der ungdom, privatpersoner og små enkeltpersonforetak lager en ryddig faktura og laster den ned som PDF. Alt på bokmål. Skjemaet er forsiden.

## Rammer
- Statisk side, 0 kr i drift. Ingen server, database, innlogging, sporing, annonser eller betaling.
- Ingen data sendes noe sted. Fonter og bibliotek ligger i repoet (ingen Google Fonts eller CDN, de ser brukerens IP).
- Repo `LeonAabk/Fakturalager`, live på `aabakstudio.com/Fakturalager/`. Domenet dekkes allerede av `leonaabk.github.io` (CNAME), så ingen domeneoppsett trengs.
- Publisering med GitHub Actions: test → bygg → publiser (samme oppsett som Dagens).

## Teknikk (gjenbruk)
- Som Dagens: ren HTML/CSS/JS med ES-moduler, ingen byggesteg, tester med `node --test`. Ingen `node_modules` i OneDrive.
- Ren logikk i egne moduler som testes: `beregning.js` (sum, MVA, avrunding i hele øre), `validering.js` (kontonummer og org.nr. med MOD11), `faktura.js` (fakturanummer, datoer), `lagring.js` (localStorage).
- PDF: ekte nedlasting med `pdf-lib` (MIT) og innebygd Inter-font, lagt i `vendor/`. Vektortekst, A4.
- Designsystem fra Dagens: samme fargevariabler-oppsett, 1px-linjer, Plus Jakarta Sans + Inter (selvhostet), Lucide-ikoner som inline SVG, lys/mørk modus, redusert bevegelse.
- Én dempet aksentfarge (petrol, ca. `#0F766E`) for både side og faktura. Fakturaen er alltid hvit, også i mørk modus.

## Steg
Hvert steg: bygg → test → push → sjekk live (375 px og PC, lys og mørk) → oppdater Obsidian → vent på «neste».

1. **Grunnmur live.** Repo, Actions-flyt, side med topptekst og bunntekst (lenke til aabakstudio.com), designvariabler, lys/mørk modus, selvhostede fonter. Én første test slik at testsjekken i Actions virker.
   *Live:* tom, ferdig stylet side på `aabakstudio.com/Fakturalager/`.

2. **Skjema og automatisk sum.** Felt for mine opplysninger, kunden og fakturalinjer (beskrivelse, antall, pris), legg til og fjern linjer. Tåler komma («1,5»). Sum regnes i hele øre.
   *Tester:* sum, avrunding, tomme og ugyldige linjer.
   *Live:* fyll ut og se summen oppdateres.

3. **Datoer, fakturanummer og kontonummer.** Fakturadato i dag, forfall 14 dager etter (kan endres). Fakturanummer starter på 1 og øker for hver lagrede faktura. Kontonummer sjekkes med MOD11, med vennlig feilmelding rett under feltet (f.eks. «Kontonummeret har 11 siffer. Du har skrevet 10.»). Valgfri melding.
   *Tester:* fakturanummer, forfall over månedsskifte og nyttår, MOD11 med ekte gyldige og ugyldige nummer.

4. **Forhåndsvisning.** Fakturaen vises og oppdateres mens man skriver. PC: skjema og faktura side ved side. Mobil: to faner, «Skjema» og «Forhåndsvisning». Fakturaen alltid hvit.
   *Live:* sjekk begge oppsett.

5. **Org.nr. og MVA.** Avkryssing «Jeg har org.nr.» og «Jeg er MVA-registrert». Org.nr. sjekkes med MOD11. MVA-sats per linje (25/15/12/0 %), MVA-spesifikasjon og sum å betale. Uten org.nr.: riktig tekst for privatpersoner (sjekkes hos Skatteetaten/Brønnøysund i dette steget, ikke fra hukommelsen). «Foretaksregisteret» og «MVA» etter org.nr. bare når det er riktig.
   *Tester:* MVA per sats, blandede satser, avrunding, org.nr.-sjekk.

6. **PDF-nedlasting.** Knappen laster ned `Faktura-<nr>.pdf` i A4 som ser ut som fra et ordentlig firma: avsender, mottaker, fakturainfo, tydelig tabell, sum, betalingsinfo. Lange navn brytes, mange linjer går over på side 2 med tabellhode på nytt.
   *Tester:* A4-størrelse, antall sider ved mange linjer, at ingen tekst går utenfor margen.
   *Live:* last ned på mobil og PC, åpne og sjekk.

7. **Lagring i nettleseren.** «Mine opplysninger» huskes. Lagrede fakturaer i en liste (åpne, kopier som ny). Knapp «Slett alt lagret» med bekreftelse brukeren selv utløser. Tåler privat modus og ødelagt lagring uten å krasje.
   *Tester:* lagring, ødelagt JSON, sletting.

8. **Hjelpeside.** Kort side: hva en faktura må inneholde, og når man må registrere seg eller betale skatt for småjobber. Skrives etter å ha lest gjeldende regler hos Skatteetaten og Brønnøysundregistrene, med lenker til kildene og dato for når de ble sjekket. Ingen beløp fra hukommelsen.

9. **Ferdigpuss.** Full gjennomgang 375 px og PC, lys og mørk, tastatur og skjermleser, meta-tekster, tom-tilstander. Spør Leon før et kort legges inn på porteføljen aabakstudio.com.

## Senere (ikke i v1)
- **Sporing:** cookiefri telling (f.eks. GoatCounter eller Plausible) kun av sidevisninger og nedlastinger, aldri innholdet i skjemaet. Krever en personvernlinje på siden.
- **Annonser:** bare på hjelpesiden, aldri ved skjemaet, forhåndsvisningen eller i PDF-en.
- **Betaling/støtte:** frivillig «Støtt med Vipps» (QR som i Reiseregning) nederst. Eventuelle betalte ekstra (logo på faktura, flere maler, eksport/import) kan selges via betalingslenke, men å låse funksjoner krever server og bryter 0 kr-rammen.
- **Andre ideer:** KID, egen logo, eksport/import av lagrede fakturaer som fil, kreditnota.
