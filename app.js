import { formatKr } from './format.js';
import { beregn } from './beregning.js';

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

nyLinje();
