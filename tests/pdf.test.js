import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as PDFLib from '../vendor/pdf-lib.esm.min.js';
import { lagPdf, brytTekst, filnavn, A4, MARG } from '../pdf.js';
import { fakturaModell } from '../faktura.js';

const fontkit = createRequire(import.meta.url)('../vendor/fontkit/fontkit.umd.min.js');
const les = f => readFileSync(new URL(`../fonts/pdf/${f}`, import.meta.url));
const fonter = {
  vanlig: les('inter-latin-400-normal.ttf'),
  halvfet: les('inter-latin-600-normal.ttf'),
  tittel: les('plus-jakarta-sans-latin-700-normal.ttf'),
};
const libs = { PDFLib, fontkit, fonter };

const grunn = {
  nummer: '12', dato: '2026-12-15', forfall: '2026-12-29', konto: '12345678903', melding: 'Takk for oppdraget!',
  fra: { navn: 'Ola Nordmann', adresse: 'Storgata 12', postnr: '2317', sted: 'Hamar', epost: 'ola@example.no', telefon: '912 34 567' },
  til: { navn: 'Kari Hansen', adresse: 'Parkveien 3', postnr: '2318', sted: 'Hamar', epost: '' },
  linjer: [{ beskrivelse: 'Plenklipping', antall: '2', pris: '300' }],
};

function innenforMarg(poster) {
  for (const p of poster) {
    assert.ok(p.x >= MARG.side - 0.01, `for langt til venstre: «${p.tekst}» x=${p.x}`);
    assert.ok(p.x + p.bredde <= A4.bredde - MARG.side + 0.01, `for langt til høyre: «${p.tekst}» slutter på ${p.x + p.bredde}`);
    assert.ok(p.y >= 20 && p.y <= A4.hoyde - MARG.topp + 1, `utenfor arket i høyden: «${p.tekst}» y=${p.y}`);
  }
}

test('PDF-en er A4 og én side for en vanlig faktura', async () => {
  const r = await lagPdf(fakturaModell(grunn), libs, { logg: true });
  const doc = await PDFLib.PDFDocument.load(r.bytes);
  assert.equal(doc.getPageCount(), 1);
  const { width, height } = doc.getPage(0).getSize();
  assert.ok(Math.abs(width - 595.28) < 0.1 && Math.abs(height - 841.89) < 0.1);
  assert.equal(doc.getTitle(), 'Faktura 12');
  innenforMarg(r.poster);
  const tekster = r.poster.map(p => p.tekst);
  for (const t of ['Faktura', 'Ola Nordmann', 'Kari Hansen', '1234.56.78903', 'Merk betalingen med fakturanummer 12.']) {
    assert.ok(tekster.includes(t), t);
  }
});

test('mange linjer går over på flere sider med tabellhode og sidetall', async () => {
  const linjer = Array.from({ length: 70 }, (_, i) => ({ beskrivelse: `Arbeid dag ${i + 1}`, antall: '1', pris: '100' }));
  const r = await lagPdf(fakturaModell({ ...grunn, linjer }), libs, { logg: true });
  assert.ok(r.antallSider >= 2);
  innenforMarg(r.poster);
  for (let s = 1; s <= r.antallSider; s++) {
    assert.ok(r.poster.some(p => p.side === s && p.tekst === `Side ${s} av ${r.antallSider}`));
  }
  const hoder = r.poster.filter(p => p.tekst === 'BESKRIVELSE').map(p => p.side);
  assert.ok(hoder.includes(2), 'tabellhodet gjentas på side 2');
  // Alle 70 linjer og summen er med
  assert.equal(r.poster.filter(p => p.tekst.startsWith('Arbeid dag')).length, 70);
  assert.ok(r.poster.some(p => p.tekst === 'Å betale'));
});

test('lange navn, ord og meldinger holder seg innenfor margen', async () => {
  const lang = 'Ekstremtlangtordutenmellomromsomikkefårplasspåénlinjeiheletatt'.repeat(3);
  const r = await lagPdf(fakturaModell({
    ...grunn,
    harOrgnr: true, erMva: true, orgnr: '938823014', levering: lang,
    fra: { ...grunn.fra, navn: `Ola ${lang}`, epost: `${lang}@example.no` },
    til: { ...grunn.til, navn: lang },
    melding: `Første linje\n${lang} ${lang}`,
    linjer: [{ beskrivelse: lang, antall: '1234,5', pris: '99999,99', mva: '25' }],
  }), libs, { logg: true });
  innenforMarg(r.poster);
});

test('MVA-spesifikasjon kommer med i PDF-en', async () => {
  const r = await lagPdf(fakturaModell({ ...grunn, harOrgnr: true, erMva: true, orgnr: '938823014',
    linjer: [{ beskrivelse: 'A', antall: '1', pris: '100', mva: '25' }, { beskrivelse: 'B', antall: '1', pris: '100', mva: '12' }] }), libs, { logg: true });
  const t = r.poster.map(p => p.tekst);
  assert.ok(t.includes('Org.nr. 938 823 014 MVA'));
  assert.ok(t.some(x => x.startsWith('MVA 25 % av')));
  assert.ok(t.some(x => x.startsWith('MVA 12 % av')));
});

test('tom faktura lager likevel en gyldig PDF', async () => {
  const r = await lagPdf(fakturaModell({ fra: {}, til: {}, linjer: [] }), libs, { logg: true });
  assert.equal(r.antallSider, 1);
  innenforMarg(r.poster);
});

test('brytTekst deler lange ord og beholder linjeskift', async () => {
  const font = { widthOfTextAtSize: (s, n) => s.length * n * 0.5 };
  assert.deepEqual(brytTekst('a b c', font, 10, 100), ['a b c']);
  assert.deepEqual(brytTekst('en\nto', font, 10, 100), ['en', 'to']);
  const ut = brytTekst('x'.repeat(50), font, 10, 100);
  assert.ok(ut.every(l => l.length <= 20) && ut.join('') === 'x'.repeat(50));
});

test('filnavn bruker fakturanummeret', () => {
  assert.equal(filnavn({ nummer: '12' }), 'Faktura-12.pdf');
  assert.equal(filnavn({ nummer: '' }), 'Faktura-uten-nummer.pdf');
});
