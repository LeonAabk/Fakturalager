import { formatKr } from './format.js';
import { beregn } from './beregning.js';
import { sjekkKontonummer, formaterKontonummer } from './validering.js';
import { iDag, leggTilDager, nesteFakturanummer, sjekkFakturanummer, sjekkDatoer, FORFALL_DAGER } from './faktura.js';

const skjema = document.getElementById('skjema');
const liste = document.getElementById('linjer');
const mal = document.getElementById('linje-mal');
const sumEl = document.getElementById('sum');
const papirSum = document.getElementById('demo-sum');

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
    const input = felt.querySelector('input');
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
    for (const input of li.querySelectorAll('input')) l[input.dataset.felt] = input.value;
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
  sumEl.textContent = formatKr(resultat.sum);
  papirSum.textContent = formatKr(resultat.sum);
}

liste.addEventListener('input', oppdater);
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

function lesSisteNummer() {
  try { return localStorage.getItem('fakturalager:sisteNummer'); } catch { return null; }
}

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

nummer.value = nesteFakturanummer(lesSisteNummer());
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

nyLinje();
