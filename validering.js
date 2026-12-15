// Sjekk av norske kontonummer (og senere org.nr.) med MOD11.

const KONTO_VEKTER = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

// Gir kontrollsifferet for sifrene, eller 10 hvis nummeret ikke kan finnes.
export function mod11(siffer, vekter) {
  let sum = 0;
  for (let i = 0; i < vekter.length; i++) sum += Number(siffer[i]) * vekter[i];
  const rest = sum % 11;
  return rest === 0 ? 0 : 11 - rest;
}

export function sjekkKontonummer(tekst) {
  const rent = String(tekst ?? '').replace(/[\s.\u00a0]/g, '');
  if (!rent) return { ok: false, tom: true, melding: 'Skriv inn kontonummeret som kunden skal betale til.' };
  if (!/^\d+$/.test(rent)) return { ok: false, melding: 'Kontonummeret kan bare inneholde tall (punktum og mellomrom går fint).' };
  if (rent.length !== 11) {
    return { ok: false, melding: `Et kontonummer har 11 siffer. Du har skrevet ${rent.length}.` };
  }
  if (mod11(rent, KONTO_VEKTER) !== Number(rent[10])) {
    return { ok: false, melding: 'Kontonummeret stemmer ikke. Sjekk sifrene mot nettbanken, det er lett å bytte om to tall.' };
  }
  return { ok: true, siffer: rent };
}

export function formaterKontonummer(tekst) {
  const rent = String(tekst ?? '').replace(/[\s.\u00a0]/g, '');
  if (!/^\d{11}$/.test(rent)) return String(tekst ?? '').trim();
  return `${rent.slice(0, 4)}.${rent.slice(4, 6)}.${rent.slice(6)}`;
}

const ORG_VEKTER = [3, 2, 7, 6, 5, 4, 3, 2];

export function sjekkOrgnr(tekst) {
  const rent = String(tekst ?? '').replace(/[\s.\u00a0]/g, '');
  if (!rent) return { ok: false, tom: true, melding: 'Skriv inn organisasjonsnummeret ditt.' };
  if (!/^\d+$/.test(rent)) return { ok: false, melding: 'Org.nr. kan bare inneholde tall.' };
  if (rent.length !== 9) return { ok: false, melding: `Et org.nr. har 9 siffer. Du har skrevet ${rent.length}.` };
  if (mod11(rent, ORG_VEKTER) !== Number(rent[8])) {
    return { ok: false, melding: 'Org.nr. stemmer ikke. Sjekk det i Enhetsregisteret (brreg.no).' };
  }
  return { ok: true, siffer: rent };
}

export function formaterOrgnr(tekst) {
  const rent = String(tekst ?? '').replace(/[\s.\u00a0]/g, '');
  if (!/^\d{9}$/.test(rent)) return String(tekst ?? '').trim();
  return `${rent.slice(0, 3)} ${rent.slice(3, 6)} ${rent.slice(6)}`;
}
