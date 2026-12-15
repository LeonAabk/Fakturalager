// Ren beregning. Alle beløp ut er hele øre (heltall).

// Leser tall slik folk skriver dem: «1,5», «1 500,50», «1.500,50», «250 kr».
export function lesTall(tekst) {
  if (typeof tekst !== 'string') return null;
  let s = tekst.replace(/[\s\u00a0\u202f]/g, '').replace(/kr\.?$/i, '').replace(/\u2212/g, '-');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// Runder til hele øre. toFixed fjerner flyttallsstøy (1.005 * 100 = 100.4999…).
const rund = n => Math.round(Number(n.toFixed(6)));

export function tilOre(kroner) {
  return rund(kroner * 100);
}

export function linjeBelop(antall, prisOre) {
  return rund(antall * prisOre);
}

const erTom = l => !String(l.beskrivelse ?? '').trim() && !String(l.antall ?? '').trim() && !String(l.pris ?? '').trim();

// linjer: [{ beskrivelse, antall, pris }] med tekst fra skjemaet.
export function beregn(linjer) {
  let sum = 0;
  let antallGyldige = 0;
  const ut = linjer.map(l => {
    if (erTom(l)) return { ...l, tom: true, belop: 0, feil: {} };
    const feil = {};
    const antall = lesTall(l.antall);
    const pris = lesTall(l.pris);
    if (String(l.antall ?? '').trim() && antall === null) feil.antall = true;
    if (String(l.pris ?? '').trim() && pris === null) feil.pris = true;
    let belop = 0;
    if (antall !== null && pris !== null) {
      belop = linjeBelop(antall, tilOre(pris));
      antallGyldige++;
    }
    sum += belop;
    return { ...l, tom: false, belop, feil };
  });
  return { linjer: ut, sum, antallGyldige };
}
