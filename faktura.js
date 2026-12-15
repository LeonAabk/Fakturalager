import { beregn, lesTall, tilOre, lesSats } from './beregning.js';
import { formaterKontonummer, formaterOrgnr } from './validering.js';

// Fakturanummer og datoer. Datoer er tekst på formen ÅÅÅÅ-MM-DD.

export const FORFALL_DAGER = 14;

const to = n => String(n).padStart(2, '0');

export function iDag(naa = new Date()) {
  return `${naa.getFullYear()}-${to(naa.getMonth() + 1)}-${to(naa.getDate())}`;
}

// Regner i UTC så sommertid ikke flytter datoen.
export function leggTilDager(iso, dager) {
  const [a, m, d] = iso.split('-').map(Number);
  const dato = new Date(Date.UTC(a, m - 1, d + dager));
  return `${dato.getUTCFullYear()}-${to(dato.getUTCMonth() + 1)}-${to(dato.getUTCDate())}`;
}

export function nesteFakturanummer(sisteNummer) {
  const n = Number(sisteNummer);
  return Number.isInteger(n) && n > 0 ? n + 1 : 1;
}

export function sjekkFakturanummer(tekst) {
  const s = String(tekst ?? '').trim();
  if (!/^\d+$/.test(s) || Number(s) < 1) {
    return { ok: false, melding: 'Fakturanummeret må være et helt tall, for eksempel 1.' };
  }
  return { ok: true, nummer: Number(s) };
}

export function sjekkDatoer(fakturadato, forfall) {
  if (!fakturadato || !forfall) return { ok: false, melding: 'Velg både fakturadato og forfallsdato.' };
  if (forfall < fakturadato) return { ok: false, melding: 'Forfallsdatoen er før fakturadatoen.' };
  return { ok: true };
}

const rydd = v => String(v ?? '').trim();

function part(p = {}) {
  const ut = {};
  for (const k of ['navn', 'adresse', 'postnr', 'sted', 'epost', 'telefon']) ut[k] = rydd(p[k]);
  ut.postlinje = [ut.postnr, ut.sted].filter(Boolean).join(' ');
  ut.orgLinje = rydd(p.orgnr) ? `Org.nr. ${formaterOrgnr(p.orgnr)}` : '';
  return ut;
}

// Samler skjemaet til én ryddig modell som både forhåndsvisning og PDF bruker.
// Regler: bokføringsforskriften § 5-1-2 (org.nr., «MVA», «Foretaksregisteret» for AS),
// merverdiavgiftsloven § 15-11 (bare MVA-registrerte kan vise MVA).
export function fakturaModell(s) {
  const harOrgnr = Boolean(s.harOrgnr) && Boolean(rydd(s.orgnr));
  const erMva = harOrgnr && Boolean(s.erMva);
  const r = beregn(s.linjer || [], { mva: erMva });
  const linjer = r.linjer
    .filter(l => !l.tom && lesTall(l.antall) !== null && lesTall(l.pris) !== null)
    .map(l => ({
      beskrivelse: rydd(l.beskrivelse),
      antall: lesTall(l.antall),
      prisOre: tilOre(lesTall(l.pris)),
      belop: l.belop,
      ...(erMva ? { sats: lesSats(l.mva) } : {}),
    }));
  const fra = part({ ...s.fra, orgnr: harOrgnr ? s.orgnr : '' });
  if (fra.orgLinje) {
    if (erMva) fra.orgLinje += ' MVA';
    if (s.erAs) fra.orgLinje = `Foretaksregisteret  ·  ${fra.orgLinje}`;
  }
  return {
    nummer: rydd(s.nummer),
    dato: s.dato || '',
    forfall: s.forfall || '',
    fra,
    til: part(s.til),
    erMva,
    levering: harOrgnr ? rydd(s.levering) : '',
    linjer,
    netto: r.netto,
    mvaLinjer: r.mvaLinjer,
    mvaSum: r.mvaSum,
    sum: r.sum,
    konto: formaterKontonummer(s.konto),
    melding: rydd(s.melding),
  };
}
