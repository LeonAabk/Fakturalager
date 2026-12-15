import { formatKr, formatBelop, formatAntall, formatDato } from './format.js';
import { beregn } from './beregning.js';
import { sjekkKontonummer, formaterKontonummer, sjekkOrgnr, formaterOrgnr } from './validering.js';
import { filnavn } from './pdf.js';
import * as lagring from './lagring.js';
import { iDag, leggTilDager, nesteFakturanummer, sjekkFakturanummer, sjekkDatoer, fakturaModell, FORFALL_DAGER } from './faktura.js';

const skjema = document.getElementById('skjema');
const liste = document.getElementById('linjer');
const mal = document.getElementById('linje-mal');
const sumEl = document.getElementById('sum');

// localStorage kan mangle eller være sperret. Da brukes et minne som glemmes ved omlasting.
const lager = (() => {
  try { const l = window.localStorage; l.getItem('x'); return l; } catch {
    const d = new Map();
    return { getItem: k => d.get(k) ?? null, setItem: (k, v) => d.set(k, String(v)), removeItem: k => d.delete(k), get length() { return d.size; }, key: i => [...d.keys()][i] ?? null };
  }
})();

const FEIL = {
  antall: 'Skriv antall som et tall, for eksempel 2 eller 1,5.',
  pris: 'Skriv prisen som et tall, for eksempel 250 eller 99,50.',
};

let nesteId = 1;

function nyLinje() {
  const li = mal.content.firstElementChild.cloneNode(true);
  const id = nesteId++;
  li.dataset.id = id;
  for (const felt of li.querySelectorAll('.felt')) {
    const input = felt.querySelector('input, select');
    input.id = `linje-${id}-${input.dataset.felt}`;
    felt.querySelector('label').htmlFor = input.id;
  }
  const feil = li.querySelector('.feilmelding');
  feil.id = `linje-${id}-feil`;
  liste.append(li);
  oppdater();
  return li;
}

function lesLinjer() {
  return [...liste.children].map(li => {
    const l = {};
    for (const input of li.querySelectorAll('[data-felt]')) l[input.dataset.felt] = input.value;
    return l;
  });
}

function oppdater() {
  const resultat = beregn(lesLinjer());
  const rader = [...liste.children];
  resultat.linjer.forEach((l, i) => {
    const li = rader[i];
    li.querySelector('output').textContent = l.tom ? '' : formatKr(l.belop);
    li.querySelector('.l-fjern').setAttribute('aria-label', `Fjern linje ${i + 1}`);
    li.querySelector('.l-fjern').hidden = rader.length === 1;
    const meldinger = [];
    for (const felt of ['antall', 'pris']) {
      const input = li.querySelector(`[data-felt="${felt}"]`);
      const vis = l.feil[felt] && input.dataset.rort === '1';
      input.setAttribute('aria-invalid', vis ? 'true' : 'false');
      if (vis) {
        meldinger.push(FEIL[felt]);
        input.setAttribute('aria-describedby', `linje-${li.dataset.id}-feil`);
      } else {
        input.removeAttribute('aria-describedby');
      }
    }
    const feilEl = li.querySelector('.feilmelding');
    feilEl.textContent = meldinger.join(' ');
    feilEl.hidden = meldinger.length === 0;
  });
  visFaktura();
}

liste.addEventListener('input', oppdater);
liste.addEventListener('change', oppdater);
// Feilmelding vises først når man har forlatt feltet, ikke midt i skrivingen.
liste.addEventListener('focusout', e => {
  if (e.target.matches('input')) {
    e.target.dataset.rort = '1';
    oppdater();
  }
});
liste.addEventListener('click', e => {
  const knapp = e.target.closest('.l-fjern');
  if (!knapp) return;
  const li = knapp.closest('li');
  const forrige = li.previousElementSibling || li.nextElementSibling;
  li.remove();
  oppdater();
  forrige?.querySelector('input')?.focus();
});
document.getElementById('ny-linje').addEventListener('click', () => {
  nyLinje().querySelector('input').focus();
});
skjema.addEventListener('submit', e => e.preventDefault());

// Betaling: fakturanummer, datoer og kontonummer
const nummer = document.getElementById('nummer');
const konto = document.getElementById('konto');
const dato = document.getElementById('dato');
const forfall = document.getElementById('forfall');
let forfallEndret = false;


// Viser eller skjuler feilmeldingen som hører til et felt.
function visFeil(input, feilEl, melding) {
  feilEl.textContent = melding || '';
  feilEl.hidden = !melding;
  input.setAttribute('aria-invalid', melding ? 'true' : 'false');
  const ider = (input.getAttribute('aria-describedby') || '').split(' ').filter(id => id && id !== feilEl.id);
  if (melding) ider.push(feilEl.id);
  if (ider.length) input.setAttribute('aria-describedby', ider.join(' '));
  else input.removeAttribute('aria-describedby');
}

function sjekkBetaling() {
  if (nummer.dataset.rort) {
    const r = sjekkFakturanummer(nummer.value);
    visFeil(nummer, document.getElementById('nummer-feil'), r.ok ? null : r.melding);
  }
  if (konto.dataset.rort) {
    const r = sjekkKontonummer(konto.value);
    visFeil(konto, document.getElementById('konto-feil'), r.ok ? null : r.melding);
  }
  const d = sjekkDatoer(dato.value, forfall.value);
  visFeil(forfall, document.getElementById('dato-feil'), d.ok ? null : d.melding);
}

nummer.value = nesteFakturanummer(lagring.lesSisteNummer(lager));
dato.value = iDag();
forfall.value = leggTilDager(dato.value, FORFALL_DAGER);

dato.addEventListener('change', () => {
  if (dato.value && !forfallEndret) forfall.value = leggTilDager(dato.value, FORFALL_DAGER);
  sjekkBetaling();
});
forfall.addEventListener('change', () => { forfallEndret = true; sjekkBetaling(); });
for (const input of [nummer, konto]) {
  input.addEventListener('blur', () => {
    input.dataset.rort = '1';
    if (input === konto && sjekkKontonummer(konto.value).ok) konto.value = formaterKontonummer(konto.value);
    sjekkBetaling();
  });
  // Mens man retter: fjern feilmeldingen straks den er riktig.
  input.addEventListener('input', () => { if (input.dataset.rort) sjekkBetaling(); });
}

// Org.nr. og MVA
const harOrgnr = document.getElementById('har-orgnr');
const erMva = document.getElementById('er-mva');
const orgnr = document.getElementById('orgnr');
const tilOrgnr = document.getElementById('til-orgnr');

function visBedrift() {
  document.getElementById('bedrift').hidden = !harOrgnr.checked;
  document.getElementById('orgnr-av-hint').hidden = harOrgnr.checked;
  document.getElementById('levering-felt').hidden = !harOrgnr.checked;
  const mva = harOrgnr.checked && erMva.checked;
  skjema.classList.toggle('mva-paa', mva);
  for (const el of document.querySelectorAll('.pris-tekst')) el.textContent = mva ? 'Pris ekskl. mva' : 'Pris per stk.';
}
harOrgnr.addEventListener('change', visBedrift);
erMva.addEventListener('change', visBedrift);

function sjekkOrg(input, feilId, valgfri) {
  if (!input.dataset.rort) return;
  const r = sjekkOrgnr(input.value);
  const melding = r.ok || (valgfri && r.tom) ? null : r.melding;
  visFeil(input, document.getElementById(feilId), melding);
  return r.ok;
}
for (const [input, feilId, valgfri] of [[orgnr, 'orgnr-feil', false], [tilOrgnr, 'til-orgnr-feil', true]]) {
  input.addEventListener('blur', () => {
    input.dataset.rort = '1';
    if (sjekkOrg(input, feilId, valgfri)) input.value = formaterOrgnr(input.value);
    visFaktura();
  });
  input.addEventListener('input', () => sjekkOrg(input, feilId, valgfri));
}

// Forhåndsvisning
const papir = document.getElementById('papir');
const pLinjer = document.getElementById('p-linjer');
const faneSum = document.getElementById('fane-sum');

function lesSkjema() {
  const v = navn => skjema.elements[navn]?.value ?? '';
  const part = (p, felt) => Object.fromEntries(felt.map(f => [f, v(`${p}.${f}`)]));
  return {
    harOrgnr: harOrgnr.checked, erMva: erMva.checked, erAs: document.getElementById('er-as').checked,
    orgnr: v('orgnr'), levering: v('levering'),
    nummer: v('nummer'), dato: v('dato'), forfall: v('forfall'), konto: v('konto'), melding: v('melding'),
    fra: part('fra', ['navn', 'adresse', 'postnr', 'sted', 'epost', 'telefon']),
    til: part('til', ['navn', 'adresse', 'postnr', 'sted', 'epost', 'orgnr']),
    linjer: lesLinjer(),
  };
}

function tekstFor(m, nokkel) {
  switch (nokkel) {
    case 'dato': return formatDato(m.dato);
    case 'forfall': return formatDato(m.forfall);
    case 'sum': return formatKr(m.sum);
    case 'merk': return m.nummer ? `Merk betalingen med fakturanummer ${m.nummer}.` : '';
    case 'bunn': return [m.fra.navn, m.fra.epost, m.fra.telefon].filter(Boolean).join('  ·  ');
    default: return nokkel.split('.').reduce((o, k) => o?.[k], m) ?? '';
  }
}

function celle(tekst, klasse) {
  const td = document.createElement('td');
  td.textContent = tekst;
  if (klasse) td.className = klasse;
  return td;
}

function visFaktura() {
  if (!papir) return;
  const m = fakturaModell(lesSkjema());
  for (const el of papir.querySelectorAll('[data-v]')) {
    const tekst = tekstFor(m, el.dataset.v);
    const tom = !tekst && el.dataset.tom;
    el.textContent = tekst || el.dataset.tom || '';
    el.classList.toggle('tom', Boolean(tom));
    el.hidden = !tekst && !tom;
  }
  const rader = m.linjer.map(l => {
    const tr = document.createElement('tr');
    tr.append(celle(l.beskrivelse), celle(formatAntall(l.antall), 'tall'), celle(formatBelop(l.prisOre), 'tall'),
      celle(l.sats === undefined ? '' : `${l.sats} %`, 'tall p-mva-kol'), celle(formatBelop(l.belop), 'tall'));
    return tr;
  });
  if (!rader.length) {
    const tr = document.createElement('tr');
    const td = celle('Fakturalinjene vises her.', 'tom');
    td.colSpan = 5;
    tr.append(td);
    rader.push(tr);
  }
  pLinjer.replaceChildren(...rader);
  for (const el of papir.querySelectorAll('[data-hvis]')) el.hidden = !m[el.dataset.hvis];
  papir.classList.toggle('mva-paa', m.erMva);

  const summer = [];
  const sumRad = (tekst, belop, klasse) => {
    const p = document.createElement('p');
    if (klasse) p.className = klasse;
    const a = document.createElement('span');
    a.textContent = tekst;
    const b = document.createElement(klasse === 'total' ? 'strong' : 'span');
    b.textContent = belop;
    p.append(a, b);
    summer.push(p);
  };
  if (m.erMva) {
    sumRad('Sum ekskl. mva', formatKr(m.netto));
    for (const l of m.mvaLinjer) sumRad(`MVA ${l.sats} % av ${formatBelop(l.grunnlag)}`, formatKr(l.mva));
  }
  sumRad('Å betale', formatKr(m.sum), 'total');
  document.getElementById('p-sum').replaceChildren(...summer);

  sumEl.textContent = formatKr(m.sum);
  document.getElementById('sum-tekst').textContent = m.erMva ? 'Å betale inkl. mva' : 'Sum';
  faneSum.textContent = formatKr(m.sum);
}

skjema.addEventListener('input', visFaktura);
skjema.addEventListener('change', visFaktura);

// Faner på mobil
const layout = document.querySelector('.layout');
const faner = [...document.querySelectorAll('[role="tab"]')];

function velgFane(fane, fokus) {
  for (const f of faner) {
    const valgt = f === fane;
    f.setAttribute('aria-selected', String(valgt));
    f.tabIndex = valgt ? 0 : -1;
  }
  layout.dataset.fane = fane.id === 'fane-visning' ? 'visning' : 'skjema';
  if (fokus) fane.focus();
  window.scrollTo({ top: Math.min(window.scrollY, document.querySelector('.faner').offsetTop) });
}

for (const f of faner) {
  f.addEventListener('click', () => velgFane(f));
  f.addEventListener('keydown', e => {
    const i = faner.indexOf(f);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      velgFane(faner[(i + (e.key === 'ArrowRight' ? 1 : faner.length - 1)) % faner.length], true);
    }
  });
}

// Nedlasting som PDF
const statusEl = document.getElementById('status');
let pdfVerktoy;

function lastSkript(src) {
  return new Promise((ok, feil) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = ok;
    el.onerror = () => feil(new Error(`Fikk ikke lastet ${src}`));
    document.head.append(el);
  });
}

// Henter PDF-bibliotek og fonter første gang noen laster ned (ca. 1,4 MB, bare én gang).
async function hentPdfVerktoy() {
  if (pdfVerktoy) return pdfVerktoy;
  const font = async f => (await fetch(`fonts/pdf/${f}`)).arrayBuffer();
  const [PDFLib, , pdf, vanlig, halvfet, tittel] = await Promise.all([
    import('./vendor/pdf-lib.esm.min.js'),
    window.fontkit ? null : lastSkript('vendor/fontkit/fontkit.umd.min.js'),
    import('./pdf.js'),
    font('inter-latin-400-normal.ttf'), font('inter-latin-600-normal.ttf'), font('plus-jakarta-sans-latin-700-normal.ttf'),
  ]);
  pdfVerktoy = { lagPdf: pdf.lagPdf, libs: { PDFLib, fontkit: window.fontkit, fonter: { vanlig, halvfet, tittel } } };
  return pdfVerktoy;
}

// Sjekker det som må være med. Gir liste over mangler og første felt som må rettes.
function sjekkForNedlasting() {
  const mangler = [];
  let forste = null;
  const krev = (ok, tekst, felt) => { if (!ok) { mangler.push(tekst); forste ??= felt; } };
  for (const input of [nummer, konto, orgnr, tilOrgnr]) input.dataset.rort = '1';
  for (const input of liste.querySelectorAll('input')) input.dataset.rort = '1';
  sjekkBetaling();
  oppdater();
  if (harOrgnr.checked) sjekkOrg(orgnr, 'orgnr-feil', false);
  sjekkOrg(tilOrgnr, 'til-orgnr-feil', true);
  const s = lesSkjema();
  const m = fakturaModell(s);
  krev(m.fra.navn, 'ditt navn', document.getElementById('fra-navn'));
  krev(harOrgnr.checked ? sjekkOrgnr(orgnr.value).ok : true, 'gyldig org.nr.', orgnr);
  krev(m.til.navn, 'kundens navn', document.getElementById('til-navn'));
  krev(!tilOrgnr.value.trim() || sjekkOrgnr(tilOrgnr.value).ok, 'gyldig org.nr. for kunden', tilOrgnr);
  krev(m.linjer.length && !liste.querySelector('[aria-invalid="true"]'), 'minst én fakturalinje med antall og pris', liste.querySelector('[aria-invalid="true"]') || liste.querySelector('input'));
  krev(sjekkFakturanummer(nummer.value).ok, 'fakturanummer', nummer);
  krev(sjekkKontonummer(konto.value).ok, 'gyldig kontonummer', konto);
  krev(sjekkDatoer(dato.value, forfall.value).ok, 'riktige datoer', forfall);
  return { m, mangler, forste };
}

function visStatus(tekst, type) {
  statusEl.replaceChildren();
  statusEl.className = `status ${type || ''}`;
  if (!tekst) return;
  const p = document.createElement('p');
  p.textContent = tekst;
  statusEl.append(p);
  return p;
}

async function lastNed(knapp) {
  const { m, mangler, forste } = sjekkForNedlasting();
  if (mangler.length) {
    visStatus(`Før du kan laste ned mangler: ${mangler.join(', ')}.`, 'feil-status');
    velgFane(document.getElementById('fane-skjema'));
    forste?.focus();
    return;
  }
  const knapper = document.querySelectorAll('[data-last-ned]');
  for (const k of knapper) { k.disabled = true; k.querySelector('span').textContent = 'Lager PDF …'; }
  try {
    const { lagPdf, libs } = await hentPdfVerktoy();
    const { bytes } = await lagPdf(m, libs);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filnavn(m);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    const s = lesSkjema();
    lagring.lagreSisteNummer(lager, Number(m.nummer));
    lagring.lagreProfil(lager, s);
    lagring.lagreFaktura(lager, s, m.sum);
    visLagrede();
    visFerdig(m);
  } catch (e) {
    console.error(e);
    visStatus('Noe gikk galt da PDF-en skulle lages. Prøv igjen, eller last siden på nytt.', 'feil-status');
  } finally {
    for (const k of knapper) { k.disabled = false; k.querySelector('span').textContent = 'Last ned PDF'; }
  }
}


function visFerdig(m) {
  const p = visStatus(`${filnavn(m)} er lastet ned.`, 'ok-status');
  const ny = document.createElement('button');
  ny.type = 'button';
  ny.className = 'knapp-tekst';
  ny.textContent = `Lag ny faktura (nr. ${nesteFakturanummer(Number(m.nummer))})`;
  ny.addEventListener('click', () => nyFaktura(nesteFakturanummer(Number(m.nummer))));
  p.after(ny);
}

// Tømmer kunde, linjer og melding, men beholder dine opplysninger og kontonummer.
function nyFaktura(nr) {
  for (const input of skjema.querySelectorAll('[name^="til."], #melding, #levering')) input.value = '';
  liste.replaceChildren();
  nyLinje();
  nummer.value = nr;
  dato.value = iDag();
  forfallEndret = false;
  forfall.value = leggTilDager(dato.value, FORFALL_DAGER);
  sjekkBetaling();
  visStatus('');
  visFaktura();
  document.getElementById('til-navn').focus();
}

for (const k of document.querySelectorAll('[data-last-ned]')) k.addEventListener('click', () => lastNed(k));

// Lagring: dine opplysninger huskes, tidligere fakturaer listes
const PROFILFELT = ['fra.navn', 'fra.adresse', 'fra.postnr', 'fra.sted', 'fra.epost', 'fra.telefon', 'orgnr', 'konto', 'harOrgnr', 'erMva', 'erAs'];
let profilTimer;
skjema.addEventListener('input', e => {
  if (!PROFILFELT.includes(e.target.name)) return;
  clearTimeout(profilTimer);
  profilTimer = setTimeout(() => { lagring.lagreProfil(lager, lesSkjema()); visLagrede(); }, 400);
});
skjema.addEventListener('change', e => {
  if (PROFILFELT.includes(e.target.name)) { lagring.lagreProfil(lager, lesSkjema()); visLagrede(); }
});

function settVerdi(navn, verdi) {
  const el = skjema.elements[navn];
  if (!el) return;
  if (el.type === 'checkbox') el.checked = Boolean(verdi);
  else el.value = verdi ?? '';
}

function fyllProfil(p) {
  if (!p) return;
  for (const [k, v] of Object.entries(p.fra || {})) settVerdi(`fra.${k}`, v);
  for (const k of ['orgnr', 'konto', 'harOrgnr', 'erMva', 'erAs']) settVerdi(k, p[k]);
}

// Fyller hele skjemaet fra en lagret faktura. somNy: nytt nummer og dagens dato.
function fyllFaktura(f, somNy) {
  const s = f.skjema;
  fyllProfil(s);
  for (const [k, v] of Object.entries(s.til || {})) settVerdi(`til.${k}`, v);
  settVerdi('melding', s.melding);
  settVerdi('levering', somNy ? '' : s.levering);
  liste.replaceChildren();
  for (const l of s.linjer?.length ? s.linjer : [{}]) {
    const li = nyLinje();
    for (const input of li.querySelectorAll('[data-felt]')) if (l[input.dataset.felt] !== undefined) input.value = l[input.dataset.felt];
  }
  if (somNy) {
    nummer.value = nesteFakturanummer(lagring.lesSisteNummer(lager));
    dato.value = iDag();
    forfallEndret = false;
    forfall.value = leggTilDager(dato.value, FORFALL_DAGER);
  } else {
    nummer.value = s.nummer;
    dato.value = s.dato;
    forfall.value = s.forfall;
    forfallEndret = true;
  }
  visBedrift();
  oppdater();
  sjekkBetaling();
  visStatus(somNy ? `Kopiert fra faktura ${f.nummer}. Sjekk datoer og linjer før du laster ned.` : `Faktura ${f.nummer} er åpnet. Du kan endre og laste den ned på nytt.`, 'ok-status');
  velgFane(document.getElementById('fane-skjema'));
  document.getElementById('til-navn').focus();
}

const lagretListe = document.getElementById('lagret-liste');
const lagretTom = document.getElementById('lagret-tom');
const slettBoks = document.getElementById('slett-boks');

function visLagrede() {
  const fakturaer = lagring.lesFakturaer(lager);
  const harProfil = Boolean(lagring.lesProfil(lager));
  lagretTom.hidden = fakturaer.length > 0;
  lagretListe.replaceChildren(...fakturaer.map(f => {
    const li = document.createElement('li');
    const info = document.createElement('div');
    info.className = 'lagret-info';
    const tittel = document.createElement('p');
    tittel.className = 'lagret-tittel';
    tittel.textContent = `Nr. ${f.nummer}${f.kunde ? ` · ${f.kunde}` : ''}`;
    const detalj = document.createElement('p');
    detalj.className = 'lagret-detalj';
    detalj.textContent = `${formatDato(f.dato)} · ${formatKr(f.sum)}`;
    info.append(tittel, detalj);
    const knapper = document.createElement('div');
    knapper.className = 'lagret-knapper';
    for (const [tekst, somNy] of [['Åpne', false], ['Kopier som ny', true]]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'knapp-kant';
      b.textContent = tekst;
      b.setAttribute('aria-label', `${tekst}: faktura ${f.nummer}${f.kunde ? ` til ${f.kunde}` : ''}`);
      b.addEventListener('click', () => fyllFaktura(f, somNy));
      knapper.append(b);
    }
    li.append(info, knapper);
    return li;
  }));
  document.getElementById('slett-alt').hidden = !fakturaer.length && !harProfil && !lagring.lesSisteNummer(lager);
}

document.getElementById('slett-alt').addEventListener('click', () => {
  const n = lagring.lesFakturaer(lager).length;
  document.getElementById('slett-tekst').textContent =
    `Dette sletter dine opplysninger${n ? ` og ${n} ${n === 1 ? 'lagret faktura' : 'lagrede fakturaer'}` : ''} fra denne nettleseren. PDF-er du har lastet ned, blir ikke påvirket.`;
  slettBoks.hidden = false;
  document.getElementById('slett-ja').focus();
});
document.getElementById('slett-nei').addEventListener('click', () => {
  slettBoks.hidden = true;
  document.getElementById('slett-alt').focus();
});
document.getElementById('slett-ja').addEventListener('click', () => {
  lagring.slettAlt(lager);
  clearTimeout(profilTimer);
  skjema.reset();
  for (const el of skjema.querySelectorAll('[data-rort]')) delete el.dataset.rort;
  liste.replaceChildren();
  nyLinje();
  nummer.value = nesteFakturanummer(null);
  dato.value = iDag();
  forfallEndret = false;
  forfall.value = leggTilDager(dato.value, FORFALL_DAGER);
  slettBoks.hidden = true;
  visBedrift();
  sjekkBetaling();
  visFaktura();
  visLagrede();
  visStatus('');
  const ferdig = document.getElementById('slett-ferdig');
  ferdig.hidden = false;
  ferdig.focus();
});

fyllProfil(lagring.lesProfil(lager));
nyLinje();
visBedrift();
visFaktura();
visLagrede();
