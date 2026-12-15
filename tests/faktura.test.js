import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iDag, leggTilDager, nesteFakturanummer, sjekkFakturanummer, sjekkDatoer, FORFALL_DAGER } from '../faktura.js';
import { formatDato } from '../format.js';

test('forfall er 14 dager som standard', () => {
  assert.equal(FORFALL_DAGER, 14);
  assert.equal(leggTilDager('2026-12-15', FORFALL_DAGER), '2026-12-29');
});

test('forfall over månedsskifte, nyttår og skuddår', () => {
  assert.equal(leggTilDager('2026-01-25', 14), '2026-02-08');
  assert.equal(leggTilDager('2026-12-25', 14), '2027-01-08');
  assert.equal(leggTilDager('2028-02-20', 14), '2028-03-05');
  assert.equal(leggTilDager('2027-02-20', 14), '2027-03-06');
});

test('forfall påvirkes ikke av sommertid', () => {
  assert.equal(leggTilDager('2026-03-20', 14), '2026-04-03');
  assert.equal(leggTilDager('2026-10-20', 14), '2026-11-03');
});

test('iDag bruker lokal dato', () => {
  assert.equal(iDag(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
  assert.equal(iDag(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
});

test('fakturanummer starter på 1 og øker', () => {
  assert.equal(nesteFakturanummer(null), 1);
  assert.equal(nesteFakturanummer(undefined), 1);
  assert.equal(nesteFakturanummer(1), 2);
  assert.equal(nesteFakturanummer(41), 42);
  assert.equal(nesteFakturanummer('7'), 8);
  assert.equal(nesteFakturanummer('tull'), 1);
  assert.equal(nesteFakturanummer(-3), 1);
});

test('fakturanummer må være et positivt heltall', () => {
  assert.equal(sjekkFakturanummer('12').ok, true);
  assert.equal(sjekkFakturanummer('12').nummer, 12);
  assert.equal(sjekkFakturanummer(' 3 ').nummer, 3);
  for (const s of ['', '0', '-1', '1,5', 'A12']) assert.equal(sjekkFakturanummer(s).ok, false, s);
});

test('forfall før fakturadato gir melding', () => {
  assert.equal(sjekkDatoer('2026-12-15', '2026-12-29').ok, true);
  assert.equal(sjekkDatoer('2026-12-15', '2026-12-15').ok, true);
  assert.match(sjekkDatoer('2026-12-15', '2026-12-01').melding, /før fakturadatoen/);
  assert.equal(sjekkDatoer('', '2026-12-01').ok, false);
});

test('formatDato viser norsk dato', () => {
  assert.equal(formatDato('2026-01-05'), '05.01.2026');
  assert.equal(formatDato(''), '');
});

import { fakturaModell } from '../faktura.js';

const skjema = {
  nummer: '7', dato: '2026-12-15', forfall: '2026-12-29', konto: '12345678903', melding: '  Takk!  ',
  fra: { navn: ' Ola Nordmann ', adresse: 'Storgata 1', postnr: '2317', sted: 'Hamar', epost: 'ola@example.no', telefon: '' },
  til: { navn: 'Kari', adresse: '', postnr: '', sted: '', epost: '' },
  linjer: [
    { beskrivelse: 'Plenklipping', antall: '2', pris: '300' },
    { beskrivelse: '', antall: '', pris: '' },
    { beskrivelse: 'Kantklipping', antall: '1,5', pris: '199,90' },
  ],
};

test('fakturaModell samler og rydder data til visning og PDF', () => {
  const m = fakturaModell(skjema);
  assert.equal(m.nummer, '7');
  assert.equal(m.fra.navn, 'Ola Nordmann');
  assert.deepEqual(m.fra.postlinje, '2317 Hamar');
  assert.equal(m.til.postlinje, '');
  assert.equal(m.konto, '1234.56.78903');
  assert.equal(m.melding, 'Takk!');
  assert.equal(m.linjer.length, 2);
  assert.deepEqual(m.linjer[1], { beskrivelse: 'Kantklipping', antall: 1.5, prisOre: 19990, belop: 29985 });
  assert.equal(m.sum, 89985);
});

test('fakturaModell tar med linje uten beskrivelse hvis den har beløp', () => {
  const m = fakturaModell({ ...skjema, linjer: [{ beskrivelse: '', antall: '1', pris: '50' }] });
  assert.equal(m.linjer.length, 1);
  assert.equal(m.sum, 5000);
});

test('uten org.nr. vises verken org.nr. eller MVA, selv om MVA er krysset av', () => {
  const m = fakturaModell({ ...skjema, harOrgnr: false, erMva: true, orgnr: '938823014', linjer: [{ beskrivelse: 'A', antall: '1', pris: '100', mva: '25' }] });
  assert.equal(m.fra.orgLinje, '');
  assert.equal(m.erMva, false);
  assert.equal(m.mvaSum, 0);
  assert.equal(m.sum, 10000);
});

test('org.nr. uten MVA', () => {
  const m = fakturaModell({ ...skjema, harOrgnr: true, orgnr: '938823014' });
  assert.equal(m.fra.orgLinje, 'Org.nr. 938 823 014');
});

test('org.nr. med MVA får «MVA» etter nummeret og MVA på linjene', () => {
  const m = fakturaModell({ ...skjema, harOrgnr: true, erMva: true, orgnr: '938823014', linjer: [{ beskrivelse: 'A', antall: '1', pris: '100', mva: '25' }] });
  assert.equal(m.fra.orgLinje, 'Org.nr. 938 823 014 MVA');
  assert.equal(m.linjer[0].sats, 25);
  assert.equal(m.netto, 10000);
  assert.equal(m.mvaSum, 2500);
  assert.equal(m.sum, 12500);
});

test('aksjeselskap får «Foretaksregisteret»', () => {
  const m = fakturaModell({ ...skjema, harOrgnr: true, erAs: true, orgnr: '938823014' });
  assert.equal(m.fra.orgLinje, 'Foretaksregisteret  ·  Org.nr. 938 823 014');
});

test('kundens org.nr. og levering tas med når de er fylt ut', () => {
  const m = fakturaModell({ ...skjema, harOrgnr: true, orgnr: '938823014', levering: ' Hagen, uke 50 ', til: { ...skjema.til, orgnr: '974760673' } });
  assert.equal(m.til.orgLinje, 'Org.nr. 974 760 673');
  assert.equal(m.levering, 'Hagen, uke 50');
});
