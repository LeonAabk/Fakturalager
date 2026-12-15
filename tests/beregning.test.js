import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lesTall, tilOre, linjeBelop, beregn } from '../beregning.js';

test('lesTall godtar komma, punktum og mellomrom', () => {
  assert.equal(lesTall('1,5'), 1.5);
  assert.equal(lesTall('1.5'), 1.5);
  assert.equal(lesTall(' 1 500,50 '), 1500.5);
  assert.equal(lesTall('1\u00a0500'), 1500);
  assert.equal(lesTall('1.500,50'), 1500.5);
  assert.equal(lesTall('-200'), -200);
  assert.equal(lesTall('250 kr'), 250);
});

test('lesTall gir null for tomt eller ugyldig', () => {
  assert.equal(lesTall(''), null);
  assert.equal(lesTall('   '), null);
  assert.equal(lesTall('abc'), null);
  assert.equal(lesTall('1,2,3'), null);
  assert.equal(lesTall(undefined), null);
});

test('tilOre runder til nærmeste øre uten flyttallsfeil', () => {
  assert.equal(tilOre(1.005), 101);
  assert.equal(tilOre(0.1 + 0.2), 30);
  assert.equal(tilOre(99.99), 9999);
  assert.equal(tilOre(1500.5), 150050);
});

test('linjeBelop ganger antall med pris i øre', () => {
  assert.equal(linjeBelop(3, 25000), 75000);
  assert.equal(linjeBelop(1.5, 19900), 29850);
  assert.equal(linjeBelop(0.333, 100), 33);
  assert.equal(linjeBelop(2, -5000), -10000);
});

test('beregn summerer linjene', () => {
  const r = beregn([
    { beskrivelse: 'Plenklipping', antall: '2', pris: '300' },
    { beskrivelse: 'Kantklipping', antall: '1,5', pris: '199,90' },
  ]);
  assert.deepEqual(r.linjer.map(l => l.belop), [60000, 29985]);
  assert.equal(r.sum, 89985);
  assert.equal(r.antallGyldige, 2);
});

test('beregn hopper over tomme linjer og merker ugyldige felt', () => {
  const r = beregn([
    { beskrivelse: '', antall: '', pris: '' },
    { beskrivelse: 'Snømåking', antall: 'to', pris: '200' },
    { beskrivelse: 'Barnevakt', antall: '', pris: '150' },
    { beskrivelse: 'Leksehjelp', antall: '1', pris: '250' },
  ]);
  assert.equal(r.linjer[0].tom, true);
  assert.deepEqual(r.linjer[1].feil, { antall: true });
  assert.equal(r.linjer[1].belop, 0);
  assert.equal(r.linjer[2].belop, 0);
  assert.deepEqual(r.linjer[2].feil, {});
  assert.equal(r.sum, 25000);
  assert.equal(r.antallGyldige, 1);
});

test('beregn av ingen linjer gir 0', () => {
  assert.equal(beregn([]).sum, 0);
});

import { MVA_SATSER } from '../beregning.js';

test('MVA-satsene er 25, 15, 12 og 0 %', () => {
  assert.deepEqual(MVA_SATSER, [25, 15, 12, 0]);
});

test('uten MVA er sum lik netto og ingen MVA-linjer', () => {
  const r = beregn([{ beskrivelse: 'A', antall: '1', pris: '100', mva: '25' }]);
  assert.equal(r.netto, 10000);
  assert.equal(r.mvaSum, 0);
  assert.deepEqual(r.mvaLinjer, []);
  assert.equal(r.sum, 10000);
});

test('MVA 25 % legges på netto', () => {
  const r = beregn([{ beskrivelse: 'A', antall: '2', pris: '300', mva: '25' }], { mva: true });
  assert.equal(r.netto, 60000);
  assert.deepEqual(r.mvaLinjer, [{ sats: 25, grunnlag: 60000, mva: 15000 }]);
  assert.equal(r.mvaSum, 15000);
  assert.equal(r.sum, 75000);
});

test('blandede satser spesifiseres per sats, høyeste først', () => {
  const r = beregn([
    { beskrivelse: 'Transport', antall: '1', pris: '100', mva: '12' },
    { beskrivelse: 'Arbeid', antall: '1', pris: '200', mva: '25' },
    { beskrivelse: 'Mat', antall: '1', pris: '50', mva: '15' },
    { beskrivelse: 'Mer arbeid', antall: '1', pris: '100', mva: '25' },
    { beskrivelse: 'Fritatt', antall: '1', pris: '10', mva: '0' },
  ], { mva: true });
  assert.deepEqual(r.mvaLinjer, [
    { sats: 25, grunnlag: 30000, mva: 7500 },
    { sats: 15, grunnlag: 5000, mva: 750 },
    { sats: 12, grunnlag: 10000, mva: 1200 },
    { sats: 0, grunnlag: 1000, mva: 0 },
  ]);
  assert.equal(r.netto, 46000);
  assert.equal(r.mvaSum, 9450);
  assert.equal(r.sum, 55450);
});

test('MVA rundes til nærmeste øre per sats', () => {
  // 3 × 33,33 = 99,99 → 25 % = 24,9975 → 25,00
  const r = beregn([{ beskrivelse: 'A', antall: '3', pris: '33,33', mva: '25' }], { mva: true });
  assert.equal(r.mvaLinjer[0].mva, 2500);
  assert.equal(r.sum, 12499);
  // 12 % av 0,99 = 0,1188 → 0,12
  const r2 = beregn([{ beskrivelse: 'B', antall: '1', pris: '0,99', mva: '12' }], { mva: true });
  assert.equal(r2.mvaLinjer[0].mva, 12);
});

test('ukjent eller manglende sats gir 25 %', () => {
  const r = beregn([{ beskrivelse: 'A', antall: '1', pris: '100' }, { beskrivelse: 'B', antall: '1', pris: '100', mva: '17' }], { mva: true });
  assert.deepEqual(r.mvaLinjer, [{ sats: 25, grunnlag: 20000, mva: 5000 }]);
});
