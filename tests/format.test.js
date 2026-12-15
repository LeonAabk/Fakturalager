import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatKr } from '../format.js';

const ns = s => s.replace(/[\u00a0\u202f]/g, ' ').replace(/\u2212/g, '-');

test('formatKr viser norske kroner med to desimaler', () => {
  assert.equal(ns(formatKr(0)), '0,00 kr');
  assert.equal(ns(formatKr(150)), '1,50 kr');
  assert.equal(ns(formatKr(123456789)), '1 234 567,89 kr');
});

test('formatKr håndterer negative beløp', () => {
  assert.equal(ns(formatKr(-2500)), '-25,00 kr');
});
