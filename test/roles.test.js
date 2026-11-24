'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createApp } = require('../src/server'), { addUser } = require('../src/db'), S = require('../src/security');

const OPEN = []; test.after(() => OPEN.forEach(h => h.close()));
async function boot() {
  const app = createApp({ env: { APP_KEY: 'ab'.repeat(32), DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-')), QUIET: '1', NO_JOBS: '1' } });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const call = async (method, p, body, cookie) => { const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }); const sc = r.headers.getSetCookie(); return { status: r.status, d: await r.json().catch(() => ({})), cookie: sc.length ? sc.map(x => x.split(';')[0]).join('; ') : null }; };
  const h = { ...app, call, close: () => { try { app.server.close(); app.db.close(); } catch {} } }; OPEN.push(h); return h;
}
async function staff(a, role, email) {
  const pw = 'una-clave-larga-y-segura-1'; await addUser(a.db, { role, email, password: pw });
  const l = await a.call('POST', '/api/auth/team/login', { email, password: pw });
  return (await a.call('POST', '/api/auth/team/totp', { pending: l.d.pending, code: S.totp(l.d.secret) })).cookie;
}

test('roles: la Doctora administra; el Entrenador solo su espacio; la vista general es de solo lectura', async () => {
  const a = await boot(), doc = await staff(a, 'equipo', 'doc@metavyx.co'), ent = await staff(a, 'asesor', 'ent@metavyx.co');
  const solo = ['/api/payments', '/api/alerts', '/api/discounts', '/api/settings', '/api/audit', '/api/backup/status'];
  for (const u of solo) { assert.equal((await a.call('GET', u, null, doc)).status, 200, 'doctora ' + u); assert.equal((await a.call('GET', u, null, ent)).status, 403, 'entrenador ' + u); }
  assert.equal((await a.call('POST', '/api/users', { role: 'asesor', email: 'otro@metavyx.co' }, ent)).status, 403);
  assert.equal((await a.call('POST', '/api/settings', {}, ent)).status, 403);
  for (const t of [doc, ent]) { const o = await a.call('GET', '/api/team/overview', null, t); assert.equal(o.status, 200); assert.equal(o.d.readonly, true); assert.ok(Array.isArray(o.d.patients)); }
  for (const m of ['POST', 'PUT', 'DELETE']) for (const t of [doc, ent]) assert.ok((await a.call(m, '/api/team/overview', {}, t)).status >= 400, 'la vista general no escribe');
  assert.equal((await a.call('GET', '/api/team/overview')).status, 401);
  assert.equal((await a.call('POST', '/api/patients/1/plan', { kind: 'medico', data: {} }, ent)).status, 403);
  assert.equal((await a.call('POST', '/api/patients/1/plan', { kind: 'coach', data: {} }, doc)).status, 403);
});

test('vista general: cada paciente trae su cardio (solo datos deportivos) y ningún dato clínico', async () => {
  const a = await boot(), ent = await staff(a, 'asesor', 'ent2@metavyx.co');
  // paciente con ingreso mínimo: la fila existe y trae el arreglo de cardio vacío
  await a.call('POST', '/api/auth/patient/request', { email: 'p@x.co' });
  const code = a.mail.outbox.at(-1).text.match(/\d{6}/)[0];
  await a.call('POST', '/api/auth/patient/verify', { email: 'p@x.co', code });
  const o = await a.call('GET', '/api/team/overview', null, ent);
  assert.equal(o.status, 200);
  for (const p of o.d.patients) {
    assert.ok(Array.isArray(p.cardio), 'cardio es un arreglo');
    for (const prohibido of ['peso', 'med', 'dosis', 'flags_detail', 'data']) assert.ok(!(prohibido in p), 'sin ' + prohibido);
  }
});
