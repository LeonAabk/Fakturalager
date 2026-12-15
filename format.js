// Beløp lagres alltid i hele øre (heltall) for å unngå avrundingsfeil.
const kr = new Intl.NumberFormat('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatKr(ore) {
  return `${kr.format(ore / 100)} kr`;
}

// «2026-01-05» → «05.01.2026»
export function formatDato(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return `${d}.${m}.${a}`;
}
