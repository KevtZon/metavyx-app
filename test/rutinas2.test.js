'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const R = require('../src/rutinas'), F = require('../src/forms');

test('rangos: el perfil de entrenamiento se elige de una lista, no se escribe', () => {
  assert.equal(F.cleanFields(F.TRAINING_FIELDS, { edad: '25-34', veces: '3-4', lugar: 'gym', dias: '4' }).data.dias, '4');
  assert.equal(F.cleanFields(F.TRAINING_FIELDS, { edad: 31 }).data.edad, undefined, 'un número suelto ya no vale');
  assert.equal(F.cleanFields(F.TRAINING_FIELDS, { lugar: 'luna' }).data.lugar, undefined);
});
test('bandas de peso, talla y cintura de 10 en 10', () => {
  const b = R.bandas({ peso: 64.5, talla: 168, cint: 91 });
  assert.equal(b.peso.label, '60 a 70 kg'); assert.equal(b.talla.label, '160 a 170 cm'); assert.equal(b.cint.label, '90 a 100 cm');
  assert.equal(R.bandas({ peso: 38 }).peso.label, 'Menos de 40 kg'); assert.equal(R.bandas({ peso: 125 }).peso.label, '120 kg o más');
});
test('sugerir: elige por nivel, lugar y días, y adapta por rangos', () => {
  const s = R.sugerir({ peso: 80, talla: 170, nivel: 'bajo', lugar: 'casa', dias: '3', tiempo: 'nunca' });
  assert.equal(s.plantillas[0].id, 'casa-3'); assert.equal(s.perfil.nivel, 'bajo');
  const a = R.sugerir({ peso: 120, talla: 165, tiempo: '3a+', veces: '5+', lugar: 'gym', dias: '5', edad: '55+' });
  assert.equal(a.plantillas[0].id, 'gym-5');
  assert.ok(a.plantillas[0].ajustes.some(x => /Bajo impacto/.test(x)), 'peso alto: bajo impacto');
  assert.ok(a.plantillas[0].ajustes.some(x => /calentamiento/.test(x)), 'edad 55+');
  assert.equal(R.sugerir({ peso: 70 }, { dias: '2' }).plantillas[0].dias, 2, 'el coach puede cambiar el filtro');
});
test('divisiones por grupo muscular con días de la semana y ejercicios según el perfil', () => {
  const s = R.sugerir({ peso: 70, talla: 165, tiempo: '3-12m', veces: '3-4', lugar: 'gym', dias: '4', pat: 'Dolor de rodilla' });
  const t = s.plantillas[0], nombres = t.data.dias.map(d => d.n);
  assert.match(nombres[0], /^Lunes · Pecho/); assert.match(nombres[1], /^Martes · Espalda/); assert.match(nombres[2], /^Jueves · Pierna/);
  const todos = t.data.dias.flatMap(d => d.e.map(e => e.n));
  assert.ok(!todos.some(n => /Prensa|Sentadilla con barra|Zancadas|Extensión de cuádriceps/.test(n)), 'evita lo que carga la rodilla');
  const casa = R.sugerir({ peso: 70, tiempo: 'nunca', lugar: 'casa', dias: '3' }).plantillas[0];
  assert.ok(!casa.data.dias.flatMap(d => d.e.map(e => e.n)).some(n => /barra|máquina|polea/i.test(n)), 'en casa no hay máquinas');
});
test('todas las plantillas pasan la validación del plan', () => {
  for (const t of R.PLANTILLAS) { const c = F.cleanPlan('coach', R.adaptar(t, {}).data); assert.equal(c.error, undefined, t.id); assert.equal(c.data.dias.length, t.data.dias.length, t.id); }
});

test('plantillas por promedio: cintura/talla y nivel ajustan objetivo, volumen y cardio', () => {
  const R = require('../src/rutinas'), fuerza = t => t.data.dias.reduce((n, d) => n + d.e.filter(e => !/^Cardio/.test(e.n)).length, 0);
  const riesgo = { peso: 82, talla: 160, cint: 96, tiempo: 'nunca', veces: '0', lugar: 'gym', dias: '3' };
  const a = R.sugerir(riesgo).plantillas.find(t => t.id === 'gym-3');
  assert.ok(a.ajustes.some(x => /Por sus medidas/.test(x)), 'objetivo implícito por cintura/talla');
  assert.equal(a.data.dias[0].e.at(-1).r, '15 min', 'principiante: cardio corto');
  assert.ok(a.data.dias.every(d => d.e.length <= 7), 'principiante: pocos ejercicios por sesión');
  const fit = { peso: 70, talla: 175, cint: 78, tiempo: '3a+', veces: '5+', lugar: 'gym', dias: '3', objg: 'ganar músculo' };
  const b = R.sugerir(fit).plantillas.find(t => t.id === 'gym-3');
  assert.ok(!b.ajustes.some(x => /Por sus medidas/.test(x)), 'sin riesgo no se inventa el objetivo');
  assert.ok(fuerza(b) > fuerza(a), 'avanzado: más volumen');
});
