'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { slaState, endOfBusinessDay } = require('../src/dates');
const bog = (y, m, d, h = 0, mi = 0) => Date.UTC(y, m - 1, d, h + 5, mi); // hora de Bogotá -> UTC
const iso = t => new Date(t - 5 * 3600e3).toISOString().slice(0, 16);

test('plazo de 2 a 3 días hábiles (miércoles 14 de octubre de 2026)', () => {
  const ap = bog(2026, 10, 14, 12); // miércoles 12:00
  assert.equal(iso(endOfBusinessDay(ap, 1)), '2026-10-15T23:59'); // jueves
  assert.equal(iso(endOfBusinessDay(ap, 3)), '2026-10-19T23:59'); // viernes 16 = 2.º, lunes 19 = 3.er día hábil
  assert.equal(slaState(ap, bog(2026, 10, 15, 9)).state, 'ok');
  assert.equal(slaState(ap, bog(2026, 10, 16, 9)).state, 'por_vencer');
  assert.equal(slaState(ap, bog(2026, 10, 19, 23, 30)).state, 'por_vencer');
  assert.equal(slaState(ap, bog(2026, 10, 20, 0, 1)).state, 'vencido');
});
test('fines de semana y festivos no cuentan', () => {
  const ap = bog(2026, 10, 30, 15); // viernes; lunes 2 de nov. es festivo
  assert.equal(iso(endOfBusinessDay(ap, 1)), '2026-11-03T23:59');
  assert.equal(iso(endOfBusinessDay(ap, 3)), '2026-11-05T23:59');
  const sab = bog(2026, 10, 31, 10); // sábado: el primer día hábil es el martes 3 (lunes festivo)
  assert.equal(iso(endOfBusinessDay(sab, 1)), '2026-11-03T23:59');
});
