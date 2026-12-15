// Beløp lagres alltid i hele øre (heltall) for å unngå avrundingsfeil.
const kr = new Intl.NumberFormat('nb-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatKr(ore) {
  return `${kr.format(ore / 100)} kr`;
}
