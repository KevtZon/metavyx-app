'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const F = require('../src/forms');

test('cardio: valida tipo, minutos, intensidad y datos opcionales', () => {
  const now = Date.now();
  const ok = F.cleanCardio({ act: 'caminata', min: 30, int: 'moderada', km: '2.55', pasos: 4000, fc: 120, nota: ' bien ' }, now);
  assert.equal(ok.error, undefined); assert.equal(ok.data.tipo, 'cardio'); assert.equal(ok.data.km, 2.6); assert.equal(ok.data.nota, 'bien');
  assert.equal(F.cleanCardio({ act: 'caminata', min: 30, int: 'suave' }, now).data.km, undefined, 'lo opcional no se guarda vacío');
  for (const bad of [{ act: 'volar', min: 30, int: 'suave' }, { act: 'bici', min: 2, int: 'suave' }, { act: 'bici', min: 400, int: 'suave' }, { act: 'bici', min: 30, int: 'brutal' }, { act: 'bici', min: 30, int: 'suave', fc: 10 }, { act: 'bici', min: 30, int: 'suave', fecha: now - 40 * 864e5 }, { act: 'bici', min: 30, int: 'suave', fecha: now + 864e5 }])
    assert.ok(F.cleanCardio(bad, now).error, JSON.stringify(bad));
});
test('recordatorios: horas entre 5 y 22, días válidos y valores por defecto', () => {
  assert.deepEqual(F.cleanRecordatorios({ dia: '20', ent: 'no', dias: [1, 3, 5] }).data, { rec_dia: '20', rec_ent: 'no', rec_dias: '1,3,5' });
  assert.ok(F.cleanRecordatorios({ dia: '3', ent: '17', dias: [1] }).error); assert.ok(F.cleanRecordatorios({ dia: '8', ent: '17', dias: [9] }).error); assert.ok(F.cleanRecordatorios({ dia: '8', ent: '17' }).error);
  assert.deepEqual(F.recDe({}), { dia: '20', ent: '17', dias: [1, 3, 5] });
  assert.deepEqual(F.recDe({ dias: '4' }).dias, [1, 2, 4, 5], 'toma los días que dijo en su perfil');
  assert.equal(F.recDe({ rec_dia: 'no' }).dia, 'no');
});
