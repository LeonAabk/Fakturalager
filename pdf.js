// Lager fakturaen som ekte PDF i A4 med pdf-lib. Ren funksjon: får modellen og bibliotekene inn,
// gir bytes tilbake. Samme kode kjøres i nettleseren og i testene.
import { formatKr, formatBelop, formatAntall, formatDato } from './format.js';

export const A4 = { bredde: 595.28, hoyde: 841.89 };
export const MARG = { side: 56, topp: 56, bunn: 64 };

const FARGE = {
  blekk: [0.067, 0.078, 0.094],
  dempet: [0.353, 0.376, 0.408],
  linje: [0.89, 0.898, 0.894],
  aksent: [0.059, 0.463, 0.431],
  boks: [0.953, 0.965, 0.961],
};

// Fjerner kontrolltegn som ikke kan tegnes, men beholder linjeskift.
export function vask(tekst) {
  return String(tekst ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ');
}

// Bryter tekst i linjer som får plass i maks bredde. Lange ord deles på tegn.
export function brytTekst(tekst, font, storrelse, maks) {
  const bredde = s => font.widthOfTextAtSize(s, storrelse);
  const ut = [];
  for (const avsnitt of vask(tekst).split('\n')) {
    let linje = '';
    for (const ord of avsnitt.split(/ +/)) {
      const forsok = linje ? `${linje} ${ord}` : ord;
      if (bredde(forsok) <= maks) { linje = forsok; continue; }
      if (linje) ut.push(linje);
      linje = '';
      let rest = ord;
      while (bredde(rest) > maks) {
        let i = rest.length - 1;
        while (i > 1 && bredde(rest.slice(0, i)) > maks) i--;
        ut.push(rest.slice(0, i));
        rest = rest.slice(i);
      }
      linje = rest;
    }
    ut.push(linje);
  }
  return ut;
}

export async function lagPdf(m, { PDFLib, fontkit, fonter }, { logg = false } = {}) {
  const { PDFDocument, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const tittel = m.nummer ? `Faktura ${m.nummer}` : 'Faktura';
  doc.setTitle(tittel);
  if (m.fra.navn) doc.setAuthor(m.fra.navn);
  doc.setCreator('Fakturalager (aabakstudio.com)');
  doc.setProducer('Fakturalager');
  doc.setLanguage('nb-NO');

  const F = {
    vanlig: await doc.embedFont(fonter.vanlig, { subset: true }),
    halvfet: await doc.embedFont(fonter.halvfet, { subset: true }),
    tittel: await doc.embedFont(fonter.tittel, { subset: true }),
  };

  const V = MARG.side;
  const H = A4.bredde - MARG.side;
  const innhold = H - V;
  const poster = [];
  const sider = [];
  let side;
  let sideNr = 0;
  let y;

  const farge = f => rgb(...f);
  const bredde = (t, font, s) => font.widthOfTextAtSize(t, s);

  function tekst(t, x, yy, { font = F.vanlig, s = 9.5, f = FARGE.blekk, hoyre = false, midt = false } = {}) {
    t = vask(t);
    if (!t) return;
    const w = bredde(t, font, s);
    const xx = hoyre ? x - w : midt ? x - w / 2 : x;
    side.drawText(t, { x: xx, y: yy, size: s, font, color: farge(f) });
    if (logg) poster.push({ side: sideNr, tekst: t, x: xx, y: yy, bredde: w, storrelse: s });
  }
  const strek = (x1, x2, yy, tykk = 0.6, f = FARGE.linje) =>
    side.drawLine({ start: { x: x1, y: yy }, end: { x: x2, y: yy }, thickness: tykk, color: farge(f) });

  function nySide() {
    side = doc.addPage([A4.bredde, A4.hoyde]);
    sider.push(side);
    sideNr = sider.length;
    y = A4.hoyde - MARG.topp;
  }

  // Plass igjen før bunnteksten
  const plass = () => y - MARG.bunn;

  // --- Topp ---
  nySide();
  const tittelS = 26;
  tekst('Faktura', V, y - tittelS * 0.8, { font: F.tittel, s: tittelS, f: FARGE.aksent });

  const fraLinjer = [
    [m.fra.navn, F.halvfet, FARGE.blekk],
    [m.fra.adresse], [m.fra.postlinje], [m.fra.epost], [m.fra.telefon],
  ].filter(([t]) => t);
  let fy = y - 9;
  const fraMaks = innhold * 0.5;
  for (const [t, font = F.vanlig, f = FARGE.dempet] of fraLinjer) {
    for (const l of brytTekst(t, font, 9, fraMaks)) { tekst(l, H, fy, { font, s: 9, f, hoyre: true }); fy -= 13; }
  }
  if (m.fra.orgLinje) {
    fy -= 4;
    for (const l of brytTekst(m.fra.orgLinje, F.vanlig, 9, fraMaks)) { tekst(l, H, fy, { s: 9, hoyre: true }); fy -= 13; }
  }
  y = Math.min(y - tittelS - 10, fy) - 30;

  // --- Til og fakturainfo ---
  const infoBredde = 190;
  const tilMaks = innhold - infoBredde - 30;
  let ty = y;
  tekst('TIL', V, ty, { font: F.halvfet, s: 7.5, f: FARGE.dempet });
  ty -= 15;
  const tilLinjer = [[m.til.navn, F.halvfet, FARGE.blekk], [m.til.adresse], [m.til.postlinje], [m.til.epost], [m.til.orgLinje]].filter(([t]) => t);
  for (const [t, font = F.vanlig, f = FARGE.dempet] of tilLinjer) {
    for (const l of brytTekst(t, font, 9.5, tilMaks)) { tekst(l, V, ty, { font, s: 9.5, f }); ty -= 13.5; }
  }

  let iy = y;
  const iX = H - infoBredde;
  for (const [etikett, verdi] of [['Fakturanr.', m.nummer], ['Fakturadato', formatDato(m.dato)], ['Forfallsdato', formatDato(m.forfall)]]) {
    tekst(etikett, iX, iy, { s: 9.5, f: FARGE.dempet });
    tekst(verdi || '–', H, iy, { font: F.halvfet, s: 9.5, hoyre: true });
    iy -= 15;
  }
  y = Math.min(ty, iy) - 18;

  if (m.levering) {
    tekst('LEVERT', V, y, { font: F.halvfet, s: 7.5, f: FARGE.dempet });
    for (const l of brytTekst(m.levering, F.vanlig, 9.5, innhold - 50)) { tekst(l, V + 50, y, { s: 9.5 }); y -= 13.5; }
    y -= 10;
  }
  y -= 14;

  // --- Tabell ---
  const kol = m.erMva
    ? { antall: 52, pris: 80, mva: 44, belop: 84 }
    : { antall: 56, pris: 90, mva: 0, belop: 90 };
  const xBelop = H;
  const xMva = xBelop - kol.belop;
  const xPris = xMva - kol.mva;
  const xAntall = xPris - kol.pris;
  const beskMaks = xAntall - kol.antall - V - 12;

  function tabellHode() {
    const s = 7.5;
    tekst('BESKRIVELSE', V, y, { font: F.halvfet, s, f: FARGE.dempet });
    tekst('ANTALL', xAntall, y, { font: F.halvfet, s, f: FARGE.dempet, hoyre: true });
    tekst(m.erMva ? 'PRIS EKSKL. MVA' : 'PRIS', xPris, y, { font: F.halvfet, s, f: FARGE.dempet, hoyre: true });
    if (m.erMva) tekst('MVA', xMva, y, { font: F.halvfet, s, f: FARGE.dempet, hoyre: true });
    tekst('BELØP', xBelop, y, { font: F.halvfet, s, f: FARGE.dempet, hoyre: true });
    y -= 8;
    strek(V, H, y, 1, FARGE.blekk);
    y -= 15;
  }

  function fortsettelse() {
    nySide();
    tekst(`${tittel}${m.fra.navn ? ` fra ${m.fra.navn}` : ''} (fortsettelse)`, V, y, { s: 9, f: FARGE.dempet });
    y -= 30;
  }

  tabellHode();
  const radS = 9.5;
  const radL = 13.5;
  for (const l of m.linjer) {
    const linjer = brytTekst(l.beskrivelse || '–', F.vanlig, radS, beskMaks);
    const radH = linjer.length * radL + 8;
    if (plass() < radH + 4) { fortsettelse(); tabellHode(); }
    tekst(formatAntall(l.antall), xAntall, y, { s: radS, hoyre: true });
    tekst(formatBelop(l.prisOre), xPris, y, { s: radS, hoyre: true });
    if (m.erMva) tekst(`${l.sats} %`, xMva, y, { s: radS, hoyre: true });
    tekst(formatBelop(l.belop), xBelop, y, { s: radS, hoyre: true });
    for (const t of linjer) { tekst(t, V, y, { s: radS }); y -= radL; }
    y -= 1;
    strek(V, H, y + radL - 6);
    y -= 7;
  }
  if (!m.linjer.length) {
    tekst('Ingen fakturalinjer.', V, y, { s: radS, f: FARGE.dempet });
    y -= 20;
  }

  // --- Summer ---
  const sumRader = [];
  if (m.erMva) {
    sumRader.push(['Sum ekskl. mva', formatKr(m.netto)]);
    for (const l of m.mvaLinjer) sumRader.push([`MVA ${l.sats} % av ${formatBelop(l.grunnlag)}`, formatKr(l.mva)]);
  }
  const sumH = sumRader.length * 15 + 40;
  if (plass() < sumH) fortsettelse();
  y -= 6;
  const sumX = V + innhold * 0.45;
  for (const [a, b] of sumRader) {
    tekst(a, sumX, y, { s: 9.5, f: FARGE.dempet });
    tekst(b, H, y, { s: 9.5, f: FARGE.dempet, hoyre: true });
    y -= 15;
  }
  y -= 2;
  strek(sumX, H, y + 10, 1, FARGE.blekk);
  y -= 6;
  tekst('Å betale', sumX, y, { font: F.halvfet, s: 11.5 });
  tekst(formatKr(m.sum), H, y, { font: F.halvfet, s: 11.5, hoyre: true });
  y -= 34;

  // --- Betalingsboks ---
  const merk = m.nummer ? `Merk betalingen med fakturanummer ${m.nummer}.` : '';
  const boksH = merk ? 66 : 48;
  if (plass() < boksH + 10) fortsettelse();
  side.drawRectangle({ x: V, y: y - boksH + 14, width: innhold, height: boksH, color: farge(FARGE.boks) });
  side.drawRectangle({ x: V, y: y - boksH + 14, width: 2.5, height: boksH, color: farge(FARGE.aksent) });
  const bx = V + 16;
  const kolB = (innhold - 32) / 3;
  const felt = [['KONTONUMMER', m.konto || '–'], ['BELØP', formatKr(m.sum)], ['FORFALL', formatDato(m.forfall) || '–']];
  felt.forEach(([e, v], i) => {
    tekst(e, bx + i * kolB, y, { font: F.halvfet, s: 7.5, f: FARGE.dempet });
    tekst(v, bx + i * kolB, y - 15, { font: F.halvfet, s: 10.5 });
  });
  if (merk) tekst(merk, bx, y - 36, { s: 9, f: FARGE.dempet });
  y -= boksH + 18;

  // --- Melding ---
  if (m.melding) {
    for (const l of brytTekst(m.melding, F.vanlig, 9.5, innhold)) {
      if (plass() < radL) fortsettelse();
      tekst(l, V, y, { s: 9.5 });
      y -= radL;
    }
  }

  // --- Bunntekst på alle sider ---
  const bunn = [m.fra.navn, m.fra.epost, m.fra.telefon].filter(Boolean).join('  ·  ');
  sider.forEach((s, i) => {
    side = s;
    sideNr = i + 1;
    const by = MARG.bunn - 30;
    const bunnLinje = bredde(vask(bunn), F.vanlig, 8) <= innhold - 80 ? bunn : brytTekst(bunn, F.vanlig, 8, innhold - 80)[0];
    if (bunnLinje) tekst(bunnLinje, V, by, { s: 8, f: FARGE.dempet });
    if (sider.length > 1) tekst(`Side ${i + 1} av ${sider.length}`, H, by, { s: 8, f: FARGE.dempet, hoyre: true });
  });

  const bytes = await doc.save();
  return { bytes, antallSider: sider.length, poster };
}

export function filnavn(m) {
  return `Faktura-${(m.nummer || 'uten-nummer').replace(/[^\w-]/g, '')}.pdf`;
}
