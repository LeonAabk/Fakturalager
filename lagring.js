// Alt lagres bare i nettleseren (localStorage). Tåler at lagring mangler eller er ødelagt.
export const PREFIKS = 'fakturalager:';
const K = { profil: `${PREFIKS}profil`, fakturaer: `${PREFIKS}fakturaer`, sisteNummer: `${PREFIKS}sisteNummer` };
const MAKS_FAKTURAER = 500;

function les(storage, nokkel) {
  try {
    const t = storage.getItem(nokkel);
    return t === null ? null : JSON.parse(t);
  } catch {
    return null;
  }
}

function skriv(storage, nokkel, verdi) {
  try {
    storage.setItem(nokkel, JSON.stringify(verdi));
    return true;
  } catch {
    return false;
  }
}

// Dine opplysninger: ikke kunden, linjene eller datoene.
export function lagreProfil(storage, s) {
  const { fra, harOrgnr, erMva, erAs, orgnr, konto } = s;
  return skriv(storage, K.profil, { fra, harOrgnr, erMva, erAs, orgnr, konto });
}

export function lesProfil(storage) {
  const p = les(storage, K.profil);
  return p && typeof p === 'object' && !Array.isArray(p) ? p : null;
}

export function lesFakturaer(storage) {
  const l = les(storage, K.fakturaer);
  return Array.isArray(l) ? l.filter(f => f && typeof f === 'object' && f.skjema) : [];
}

export function lagreFaktura(storage, skjema, sum, naa = new Date()) {
  const post = { nummer: String(skjema.nummer), kunde: skjema.til?.navn || '', dato: skjema.dato, sum, lagret: naa.toISOString(), skjema };
  const liste = [post, ...lesFakturaer(storage).filter(f => f.nummer !== post.nummer)].slice(0, MAKS_FAKTURAER);
  return skriv(storage, K.fakturaer, liste);
}

export function lesSisteNummer(storage) {
  const n = les(storage, K.sisteNummer);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function lagreSisteNummer(storage, n) {
  if (!Number.isInteger(n) || n < 1) return false;
  if (n <= (lesSisteNummer(storage) || 0)) return true;
  return skriv(storage, K.sisteNummer, n);
}

export function slettAlt(storage) {
  try {
    const nokler = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k?.startsWith(PREFIKS)) nokler.push(k);
    }
    for (const k of nokler) storage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}
