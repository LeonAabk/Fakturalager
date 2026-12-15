import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mod11, sjekkKontonummer, formaterKontonummer } from '../validering.js';

test('mod11 regner kontrollsiffer', () => {
  assert.equal(mod11('1234567890', [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]), 3);
  assert.equal(mod11('00000000000'.slice(0, 10), [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]), 0);
});

test('gyldige kontonummer godtas, også med punktum og mellomrom', () => {
  for (const nr of ['12345678903', '1234.56.78903', '1234 56 78903', '86011117947', '15032080119']) {
    assert.deepEqual(sjekkKontonummer(nr), { ok: true, siffer: nr.replace(/\D/g, '') }, nr);
  }
});

test('tomt felt gir egen melding', () => {
  const r = sjekkKontonummer('  ');
  assert.equal(r.ok, false);
  assert.equal(r.tom, true);
});

test('bokstaver gir melding om at bare tall er lov', () => {
  assert.match(sjekkKontonummer('1234.56.7890A').melding, /bare inneholde tall/);
});

test('feil lengde sier hvor mange siffer som er skrevet', () => {
  assert.match(sjekkKontonummer('1234567890').melding, /11 siffer\. Du har skrevet 10\./);
  assert.match(sjekkKontonummer('123456789012').melding, /Du har skrevet 12\./);
});

test('ett feil siffer oppdages', () => {
  assert.equal(sjekkKontonummer('12345678904').ok, false);
  assert.equal(sjekkKontonummer('12345678930').ok, false);
  assert.match(sjekkKontonummer('12345678904').melding, /stemmer ikke/);
});

test('nummer der kontrollsifferet ville blitt 10 er ugyldig', () => {
  // 0000000006x: 6*2=12, 12 % 11 = 1, kontroll = 10 → finnes ikke
  for (let k = 0; k <= 9; k++) assert.equal(sjekkKontonummer(`000000000 6${k}`.replace(' ', '')).ok, false);
});

test('formaterKontonummer gir 1234.56.78903', () => {
  assert.equal(formaterKontonummer('12345678903'), '1234.56.78903');
  assert.equal(formaterKontonummer('1234 56 78903'), '1234.56.78903');
  assert.equal(formaterKontonummer('123'), '123');
});

import { sjekkOrgnr, formaterOrgnr } from '../validering.js';

test('gyldige org.nr. godtas', () => {
  for (const nr of ['938823014', '974760673', '938 823 014']) assert.equal(sjekkOrgnr(nr).ok, true, nr);
});

test('ugyldige org.nr. gir vennlige meldinger', () => {
  assert.equal(sjekkOrgnr('').tom, true);
  assert.match(sjekkOrgnr('93882301').melding, /9 siffer\. Du har skrevet 8\./);
  assert.match(sjekkOrgnr('93882301A').melding, /bare inneholde tall/);
  assert.match(sjekkOrgnr('938823015').melding, /stemmer ikke/);
});

test('formaterOrgnr gir 938 823 014', () => {
  assert.equal(formaterOrgnr('938823014'), '938 823 014');
  assert.equal(formaterOrgnr('12'), '12');
});
