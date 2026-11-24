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
