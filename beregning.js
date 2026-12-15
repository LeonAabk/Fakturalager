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

// Gjeldende satser 2026 (regjeringen.no, avgiftssatser): 25, 15, 12 %, og 0 % for fritatt omsetning.
export const MVA_SATSER = [25, 15, 12, 0];

export function lesSats(verdi) {
  const n = Number(verdi);
  return MVA_SATSER.includes(n) && String(verdi ?? '').trim() !== '' ? n : 25;
}

// linjer: [{ beskrivelse, antall, pris, mva }] med tekst fra skjemaet. Pris er uten MVA.
export function beregn(linjer, { mva = false } = {}) {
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
  const netto = sum;
  const mvaLinjer = [];
  if (mva) {
    const grunnlag = new Map();
    for (const l of ut) {
      if (l.tom || !(lesTall(l.antall) !== null && lesTall(l.pris) !== null)) continue;
      const sats = lesSats(l.mva);
      grunnlag.set(sats, (grunnlag.get(sats) || 0) + l.belop);
    }
    for (const sats of MVA_SATSER) {
      if (grunnlag.has(sats)) mvaLinjer.push({ sats, grunnlag: grunnlag.get(sats), mva: rund(grunnlag.get(sats) * sats / 100) });
    }
  }
  const mvaSum = mvaLinjer.reduce((a, l) => a + l.mva, 0);
  return { linjer: ut, netto, mvaLinjer, mvaSum, sum: netto + mvaSum, antallGyldige };
}
