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
