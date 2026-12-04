'use strict';
// «Ningún medicamento» en el ingreso y rutina estructurada del Personal Coach
const test = require('node:test'), assert = require('node:assert/strict');
const F = require('../src/forms');

test('ingreso: «Ningún medicamento» es válido, no pide dosis ni consentimiento y no genera alertas', () => {
  assert.ok(F.MEDS_ING.some(m => m[0] === 'ninguno'));
  assert.ok(!F.MEDS.some(m => m[0] === 'ninguno'), 'no se ofrece al registrar aplicaciones');
  const c = F.clean(3, { peso: 80, talla: 170, med: 'ninguno', dosis: '1 mg' });
  assert.equal(c.error, undefined); assert.equal(c.data.med, 'ninguno'); assert.equal(c.data.dosis, undefined, 'se descarta la dosis');
  assert.deepEqual(F.STEPS[3].need({ med: 'ninguno' }), []);
  assert.deepEqual(F.flags({ med: 'ninguno' }), []);
  assert.ok(F.cleanAplicacion({ med: 'ninguno', dosis: 1, lugar: 'abd_izq' }, Date.now()).error, 'no se puede registrar una aplicación sin medicamento');
});

test('rutina del coach: días y ejercicios se limpian y validan; el texto libre sigue valiendo', () => {
  const ok = F.cleanPlan('coach', { obj: ' Fuerza ', frec: '3 días', dias: [{ n: 'Día 1', e: [{ n: 'Sentadilla', s: '3', r: '12', x: 'basura' }, { n: '', s: '3' }] }, { n: '', e: [] }] });
  assert.equal(ok.error, undefined); assert.equal(ok.data.obj, 'Fuerza');
  assert.deepEqual(ok.data.dias, [{ n: 'Día 1', nota: '', e: [{ n: 'Sentadilla', s: '3', r: '12', nota: '' }] }], 'quita ejercicios vacíos y días vacíos');
  assert.equal(F.cleanPlan('coach', { texto: 'Caminar 30 min' }).error, undefined, 'planes anteriores siguen siendo válidos');
  assert.ok(F.cleanPlan('coach', { dias: [] }).error, 'vacío');
  assert.ok(F.cleanPlan('coach', { dias: Array(8).fill({ n: 'x', e: [] }) }).error, 'máximo 7 días');
  assert.ok(F.cleanPlan('coach', { dias: [{ n: 'x', e: Array(26).fill({ n: 'a' }) }] }).error, 'máximo 25 ejercicios');
  assert.ok(F.cleanPlan('coach', { dias: 'x' }).error);
  assert.equal(F.cleanPlan('medico', { foco: 'x', dias: [{ n: 'x', e: [] }] }).data.dias, undefined, 'el plan médico no lleva rutina');
});

test('días hábiles: festivos de 2027 (Semana Santa y puentes) descuentan plazo', () => {
  const D = require('../src/dates');
  const fin = (y, m, d, n) => new Date(D.endOfBusinessDay(Date.UTC(y, m - 1, d, 15), n) - 5 * 3600e3).toISOString().slice(0, 10);
  assert.equal(fin(2027, 3, 24, 3), '2027-03-31', 'jueves y viernes santo no cuentan: 29, 30 y 31 de marzo');
  assert.equal(fin(2027, 1, 8, 2), '2027-01-13', 'el lunes 11 de enero (Reyes) no cuenta: 12 y 13');
});
