'use strict';
// Pago en línea: el webhook firmado aprueba y activa solo; sin firma o con valor distinto no pasa nada
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createApp } = require('../src/server'), { addUser } = require('../src/db'), S = require('../src/security'), PAG = require('../src/pagos');

const OPEN = []; test.after(() => OPEN.forEach(h => { try { h.server.close(); h.db.close(); } catch {} }));
async function boot(extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-'));
  const a = createApp({ env: { APP_KEY: 'ab'.repeat(32), DATA_DIR: dir, QUIET: '1', NO_JOBS: '1', ...extra } });
  await new Promise(r => a.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${a.server.address().port}`;
  a.call = async (method, p, body, cookie, headers = {}) => { const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined }); const sc = r.headers.getSetCookie(); return { status: r.status, d: await r.json().catch(() => ({})), cookie: sc.length ? sc.map(x => x.split(';')[0]).join('; ') : null }; };
  OPEN.push(a); return a;
}
const WOMPI = { WOMPI_PUBLIC_KEY: 'pub_test_x', WOMPI_INTEGRITY_SECRET: 'integ', WOMPI_EVENTS_SECRET: 'evsec' };
async function paciente(a, email = 'p@x.co') {
  await a.call('POST', '/api/auth/patient/request', { email });
  const c = (await a.call('POST', '/api/auth/patient/verify', { email, code: a.mail.outbox.at(-1).text.match(/\d{6}/)[0] })).cookie;
  const ok = (s, d, ac) => a.call('POST', '/api/onboarding/save', { step: s, data: d, accept: ac }, c);
  await ok(0, {}, ['datos']); await ok(1, {}, ['inf']); await ok(2, { nombre: 'Pía', doc: '1', cel: '3000000000', n_mail: true }, ['notif', 'coach']);
  await ok(3, { peso: 70, talla: 160, med: 'ninguno' }, []); await ok(4, {}, []); await ok(5, { nivel: 'bajo' }, []); await ok(6, {}, ['alerta', 'pago', 'inicio']);
  return c;
}
async function equipo(a, role = 'equipo', email = 't@metavyx.co') {
  const pw = 'una-clave-larga-y-segura-1'; await addUser(a.db, { role, email, password: pw });
  const l = await a.call('POST', '/api/auth/team/login', { email, password: pw });
  return (await a.call('POST', '/api/auth/team/totp', { pending: l.d.pending, code: S.totp(l.d.secret) })).cookie;
}
async function ent(a) { return a._ent ||= await equipo(a, 'asesor', 'coach-auto@metavyx.co'); } // el plan del Personal Coach solo lo guarda el entrenador
const evento = (ref, amount, status = 'APPROVED', secret = 'evsec', cents = amount * 100) => {
  const data = { transaction: { id: 'tx-1', status, reference: ref, amount_in_cents: cents, currency: 'COP' } }, props = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'], ts = 1700000000;
  return { event: 'transaction.updated', data, timestamp: ts, signature: { properties: props, checksum: PAG.sha('tx-1' + status + cents + ts + secret) } };
};

test('pago en línea: sin pasarela configurada no se ofrece', async () => {
  const a = await boot(), c = await paciente(a);
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.online, false);
  assert.equal((await a.call('POST', '/api/pay/online', {}, c)).status, 503);
});

test('pago en línea: el evento firmado aprueba solo, sin que el equipo haga nada', async () => {
  const a = await boot(WOMPI), c = await paciente(a), t = await equipo(a);
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.online, true);
  const r = await a.call('POST', '/api/pay/online', { months: 1 }, c); assert.equal(r.status, 200);
  assert.match(r.d.url, /^https:\/\/checkout\.wompi\.co\/p\/\?.*signature%3Aintegrity=[0-9a-f]{64}/);
  const pay = a.db.prepare('select * from payments').get(); assert.equal(pay.status, 'pendiente'); assert.equal(pay.method, 'en_linea');
  // sin firma / firma falsa / valor distinto: no se aprueba
  assert.equal((await a.call('POST', '/api/webhooks/wompi', { event: 'transaction.updated', data: { transaction: { reference: r.d.ref, status: 'APPROVED' } } })).status, 401);
  assert.equal((await a.call('POST', '/api/webhooks/wompi', evento(r.d.ref, pay.amount, 'APPROVED', 'otro-secreto'))).status, 401);
  await a.call('POST', '/api/webhooks/wompi', evento(r.d.ref, pay.amount, 'APPROVED', 'evsec', 100));
  assert.equal(a.db.prepare('select status from payments').get().status, 'pendiente', 'valor distinto: no se aprueba');
  // evento correcto
  assert.equal((await a.call('POST', '/api/webhooks/wompi', evento(r.d.ref, pay.amount))).status, 200);
  const q = a.db.prepare('select * from payments').get(); assert.equal(q.status, 'aprobado'); assert.equal(q.decided_by, null); assert.equal(q.tx, 'tx-1');
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.status.state, 'preparacion', 'aprobado; la activación sigue esperando los planes');
  // el mismo evento otra vez no duplica nada
  await a.call('POST', '/api/webhooks/wompi', evento(r.d.ref, pay.amount)); assert.equal(a.db.prepare('select count(*) n from payments').get().n, 1);
  // al guardar los dos planes, se activa solo
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, t);
  const k = await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'y' } }, await ent(a)); assert.equal(k.d.activated, true);
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.status.state, 'activo');
});

test('pago en línea: pago rechazado por la pasarela y renovación inmediata', async () => {
  const a = await boot(WOMPI), c = await paciente(a), t = await equipo(a);
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, t); await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'y' } }, await ent(a));
  const r = await a.call('POST', '/api/pay/online', {}, c), amt = a.db.prepare('select amount from payments').get().amount;
  await a.call('POST', '/api/webhooks/wompi', evento(r.d.ref, amt, 'DECLINED'));
  assert.equal(a.db.prepare('select status from payments').get().status, 'rechazado');
  const r2 = await a.call('POST', '/api/pay/online', {}, c); assert.equal(r2.status, 200, 'puede intentarlo de nuevo');
  await a.call('POST', '/api/webhooks/wompi', evento(r2.d.ref, amt));
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.status.state, 'activo', 'con los planes ya listos se activa de una vez');
});

test('pago simulado (PAY_SIM) solo existe cuando se pide', async () => {
  const a = await boot({ PAY_SIM: '1' }), c = await paciente(a);
  const r = await a.call('POST', '/api/pay/online', {}, c); assert.equal(r.d.sim, true);
  assert.equal((await a.call('POST', '/api/pay/sim', { ref: r.d.ref }, c)).status, 200);
  assert.equal(a.db.prepare('select status from payments').get().status, 'aprobado');
  const b = await boot(), d = await paciente(b); assert.equal((await b.call('POST', '/api/pay/sim', { ref: 'x' }, d)).status, 404);
});

test('cardio y recordatorios por la API, y el job solo avisa a quien tiene push y toca', async () => {
  const a = await boot({ PAY_SIM: '1' }), c = await paciente(a), t = await equipo(a);
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, t); await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'y' } }, await ent(a));
  assert.equal((await a.call('POST', '/api/cardio', { act: 'caminata', min: 30, int: 'suave' }, c)).status, 403, 'sin plan activo no registra');
  const r = await a.call('POST', '/api/pay/online', {}, c); await a.call('POST', '/api/pay/sim', { ref: r.d.ref }, c);
  assert.equal((await a.call('POST', '/api/cardio', { act: 'caminata', min: 30, int: 'suave' }, c)).status, 200);
  assert.equal((await a.call('POST', '/api/cardio', { act: 'caminata', min: 1, int: 'suave' }, c)).status, 400);
  assert.equal((await a.call('GET', '/api/logs', null, c)).d.logs.filter(l => l.tipo === 'cardio').length, 1);
  assert.equal((await a.call('GET', `/api/patients/${id}`, null, t)).d.logs.filter(l => l.tipo === 'cardio').length, 1, 'el equipo lo ve');
  assert.deepEqual((await a.call('GET', '/api/recordatorios', null, c)).d, { dia: '20', ent: '17', dias: [1, 3, 5] });
  const g = await a.call('POST', '/api/recordatorios', { dia: '7', ent: '18', dias: [2, 4] }, c); assert.equal(g.d.ent, '18'); assert.deepEqual(g.d.dias, [2, 4]);
  assert.equal((await a.call('POST', '/api/recordatorios', { dia: '2', ent: '18', dias: [2] }, c)).status, 400);
  await a.runRecordatorios(); assert.equal(a.db.prepare("select count(*) n from notices where kind like 'rec_%'").get().n, 0, 'sin suscripción push no se avisa');
  assert.equal((await a.call('POST', `/api/patients/${id}/rutinas`, {}, t)).status, 404);
  const ru = await a.call('GET', `/api/patients/${id}/rutinas?dias=4`, null, await ent(a)); assert.equal(ru.status, 200); assert.equal(ru.d.perfil.dias, 4); assert.ok(ru.d.bandas.peso); assert.ok(ru.d.plantillas.find(x => x.id === 'gym-4').razones.includes('4 días'));
  assert.equal((await a.call('GET', `/api/patients/${id}/rutinas`, null, c)).status, 403, 'el paciente no entra');
});
