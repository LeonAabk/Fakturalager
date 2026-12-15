import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lesProfil, lagreProfil, lesFakturaer, lagreFaktura, slettAlt, lesSisteNummer, lagreSisteNummer, PREFIKS } from '../lagring.js';

const mem = (init = {}) => {
  const d = { ...init };
  return {
    d,
    getItem: k => (k in d ? d[k] : null),
    setItem: (k, v) => { d[k] = String(v); },
    removeItem: k => { delete d[k]; },
    get length() { return Object.keys(d).length; },
    key: i => Object.keys(d)[i] ?? null,
  };
};
const kaster = { getItem() { throw new Error('nei'); }, setItem() { throw new Error('nei'); }, removeItem() { throw new Error('nei'); }, get length() { throw new Error('nei'); }, key() { throw new Error('nei'); } };

const skjema = {
  harOrgnr: true, erMva: false, erAs: false, orgnr: '938823014', konto: '12345678903', nummer: '3', dato: '2026-12-15', forfall: '2026-12-29', melding: 'Hei',
  fra: { navn: 'Ola', adresse: 'Storgata 1', postnr: '2317', sted: 'Hamar', epost: '', telefon: '' },
  til: { navn: 'Kari', adresse: '', postnr: '', sted: '', epost: '', orgnr: '' },
  linjer: [{ beskrivelse: 'A', antall: '1', pris: '100', mva: '25' }],
};

test('profil lagres og leses: bare dine opplysninger, ikke kunden', () => {
  const s = mem();
  lagreProfil(s, skjema);
  const p = lesProfil(s);
  assert.deepEqual(p.fra, skjema.fra);
  assert.equal(p.konto, '12345678903');
  assert.equal(p.orgnr, '938823014');
  assert.equal(p.harOrgnr, true);
  assert.equal(p.til, undefined);
  assert.equal(p.linjer, undefined);
});

test('tom eller ødelagt lagring gir null og tom liste', () => {
  assert.equal(lesProfil(mem()), null);
  assert.equal(lesProfil(mem({ [`${PREFIKS}profil`]: '{ødelagt' })), null);
  assert.deepEqual(lesFakturaer(mem({ [`${PREFIKS}fakturaer`]: 'null' })), []);
  assert.deepEqual(lesFakturaer(mem({ [`${PREFIKS}fakturaer`]: '{"a":1}' })), []);
});

test('lagring som kaster (privat modus) krasjer ikke', () => {
  assert.equal(lesProfil(kaster), null);
  assert.deepEqual(lesFakturaer(kaster), []);
  assert.equal(lagreProfil(kaster, skjema), false);
  assert.equal(lagreFaktura(kaster, skjema, 12500), false);
  assert.equal(lesSisteNummer(kaster), null);
  assert.equal(slettAlt(kaster), false);
});

test('fakturaer lagres nyeste først, med kunde og sum', () => {
  const s = mem();
  lagreFaktura(s, skjema, 10000, new Date('2026-12-15T10:00:00Z'));
  lagreFaktura(s, { ...skjema, nummer: '4', til: { ...skjema.til, navn: 'Per' } }, 20000, new Date('2026-12-16T10:00:00Z'));
  const liste = lesFakturaer(s);
  assert.deepEqual(liste.map(f => f.nummer), ['4', '3']);
  assert.equal(liste[0].kunde, 'Per');
  assert.equal(liste[0].sum, 20000);
  assert.deepEqual(liste[1].skjema.linjer, skjema.linjer);
});

test('samme fakturanummer erstattes i stedet for å bli dobbelt', () => {
  const s = mem();
  lagreFaktura(s, skjema, 10000);
  lagreFaktura(s, { ...skjema, melding: 'Rettet' }, 11000);
  const liste = lesFakturaer(s);
  assert.equal(liste.length, 1);
  assert.equal(liste[0].sum, 11000);
  assert.equal(liste[0].skjema.melding, 'Rettet');
});

test('siste fakturanummer går bare oppover', () => {
  const s = mem();
  assert.equal(lesSisteNummer(s), null);
  lagreSisteNummer(s, 5);
  lagreSisteNummer(s, 3);
  assert.equal(lesSisteNummer(s), 5);
  lagreSisteNummer(s, 6);
  assert.equal(lesSisteNummer(s), 6);
});

test('slett alt fjerner bare Fakturalager sine nøkler', () => {
  const s = mem({ annet: 'behold' });
  lagreProfil(s, skjema);
  lagreFaktura(s, skjema, 1);
  lagreSisteNummer(s, 3);
  assert.equal(slettAlt(s), true);
  assert.deepEqual(Object.keys(s.d), ['annet']);
});
