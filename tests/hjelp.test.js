import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../hjelp.html', import.meta.url), 'utf8');
const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('hjelpesiden har dato for når kildene ble sjekket', () => {
  assert.match(html, /Sist sjekket mot kildene <time datetime="\d{4}-\d{2}-\d{2}">/);
});

test('alle eksterne lenker er https og åpnes trygt', () => {
  const lenker = [...html.matchAll(/<a [^>]*href="(https?:[^"]+)"[^>]*>/g)];
  assert.ok(lenker.length >= 8);
  for (const [tag, url] of lenker) {
    assert.ok(url.startsWith('https://'), url);
    if (!url.startsWith('https://aabakstudio.com')) assert.match(tag, /rel="noopener"/, url);
  }
});

test('kildene er offisielle (Lovdata, Skatteetaten, Brønnøysund, regjeringen)', () => {
  const kilder = html.split('id="kilder"')[1].split('</section>')[0];
  for (const [, url] of kilder.matchAll(/href="(https:[^"]+)"/g)) {
    assert.match(new URL(url).hostname, /(^|\.)(lovdata\.no|skatteetaten\.no|brreg\.no|regjeringen\.no)$/, url);
  }
});

test('begge sider lenker til hverandre og til aabakstudio.com', () => {
  assert.match(index, /href="hjelp\.html/);
  assert.match(html, /href="\.\/"/);
  for (const side of [html, index]) assert.match(side, /href="https:\/\/aabakstudio\.com\/"/);
});
