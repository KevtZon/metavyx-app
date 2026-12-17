'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createApp } = require('../src/server'), { addUser } = require('../src/db'), S = require('../src/security');

async function boot() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-'));
  const app = createApp({ env: { APP_KEY: 'ab'.repeat(32), DATA_DIR: dir, QUIET: '1' } });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const call = async (method, p, body, cookie, headers = {}) => {
    const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.getSetCookie();
    return { status: r.status, d: await r.json().catch(() => ({})), cookie: sc.length ? sc.map(x => x.split(';')[0]).join('; ') : null, headers: r.headers };
  };
  return { ...app, call, base, close: () => { app.server.close(); app.db.close(); } };
}
const lastCode = a => a.mail.outbox.at(-1).text.match(/\d{6}/)[0];

test('paciente: código por correo, sesión y permisos', async () => {
  const a = await boot();
  assert.equal((await a.call('POST', '/api/auth/patient/request', { email: 'ana@ejemplo.com' })).status, 200);
  const bad = await a.call('POST', '/api/auth/patient/verify', { email: 'ana@ejemplo.com', code: '000000' });
  assert.equal(bad.status, 401);
  const ok = await a.call('POST', '/api/auth/patient/verify', { email: 'ana@ejemplo.com', code: lastCode(a) });
  assert.equal(ok.status, 200); assert.ok(ok.cookie);
  assert.equal((await a.call('GET', '/api/me', null, ok.cookie)).d.role, 'paciente');
  assert.equal((await a.call('GET', '/api/audit', null, ok.cookie)).status, 403, 'un paciente no ve la auditoría');
  assert.equal((await a.call('POST', '/api/users', { role: 'equipo', email: 'x@y.co' }, ok.cookie)).status, 403);
  await a.call('POST', '/api/auth/logout', {}, ok.cookie);
  assert.equal((await a.call('GET', '/api/me', null, ok.cookie)).status, 401);
  a.close();
});

test('paciente: 5 intentos fallidos invalidan el código', async () => {
  const a = await boot();
  await a.call('POST', '/api/auth/patient/request', { email: 'b@ejemplo.com' });
  const code = lastCode(a);
  for (let i = 0; i < 5; i++) await a.call('POST', '/api/auth/patient/verify', { email: 'b@ejemplo.com', code: '111111' });
  assert.equal((await a.call('POST', '/api/auth/patient/verify', { email: 'b@ejemplo.com', code })).status, 401);
  a.close();
});

test('equipo: contraseña + verificación en dos pasos + cambio obligatorio', async () => {
  const a = await boot();
  const u = await addUser(a.db, { role: 'admin', email: 'saray@metavyx.co', name: 'Saray' });
  const l = await a.call('POST', '/api/auth/team/login', { email: 'saray@metavyx.co', password: u.tempPassword });
  assert.equal(l.status, 200); assert.equal(l.d.setup, true); assert.ok(l.d.secret);
  assert.equal((await a.call('POST', '/api/auth/team/totp', { pending: l.d.pending, code: '123456' })).status, 401);
  const t = await a.call('POST', '/api/auth/team/totp', { pending: l.d.pending, code: S.totp(l.d.secret) });
  assert.equal(t.status, 200); assert.equal(t.d.must_change, true);
  assert.equal((await a.call('GET', '/api/audit', null, t.cookie)).status, 403, 'debe cambiar la contraseña primero');
  assert.equal((await a.call('POST', '/api/auth/password', { current: u.tempPassword, new: 'corta' }, t.cookie)).status, 400);
  assert.equal((await a.call('POST', '/api/auth/password', { current: u.tempPassword, new: 'una-clave-larga-y-segura-1' }, t.cookie)).status, 200);
  const ev = await a.call('GET', '/api/audit', null, t.cookie);
  assert.equal(ev.status, 200); assert.ok(ev.d.events.some(e => e.action === 'login_ok'));
  // segundo inicio: sin setup; un código ya usado no sirve de nuevo
  const l2 = await a.call('POST', '/api/auth/team/login', { email: 'saray@metavyx.co', password: 'una-clave-larga-y-segura-1' });
  assert.equal(l2.d.setup, false);
  assert.equal((await a.call('POST', '/api/auth/team/totp', { pending: l2.d.pending, code: S.totp(l.d.secret) })).status, 401, 'el código se usa una sola vez');
  assert.equal((await a.call('POST', '/api/auth/team/totp', { pending: l2.d.pending, code: S.totp(l.d.secret, Date.now() + 30000) })).status, 200);
  a.close();
});

test('equipo: bloqueo tras 5 contraseñas incorrectas', async () => {
  const a = await boot();
  await addUser(a.db, { role: 'equipo', email: 'z@metavyx.co', password: 'una-clave-larga-y-segura-1' });
  for (let i = 0; i < 5; i++) assert.equal((await a.call('POST', '/api/auth/team/login', { email: 'z@metavyx.co', password: 'mala' + i })).status, 401);
  assert.equal((await a.call('POST', '/api/auth/team/login', { email: 'z@metavyx.co', password: 'una-clave-larga-y-segura-1' })).status, 401, 'bloqueada aunque la clave sea correcta');
  a.close();
});

test('seguridad: origen ajeno, cabeceras y auditoría inmutable', async () => {
  const a = await boot();
  assert.equal((await a.call('POST', '/api/auth/patient/request', { email: 'c@ejemplo.com' }, null, { Origin: 'https://sitio-malo.com' })).status, 403);
  const r = await fetch(a.base + '/');
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await fetch(a.base + '/../src/db.js')).status, 404);
  const h = await (await fetch(a.base + '/')).text(); assert.match(h, /Ingresar/); assert.match(h, /inicio\.js/);
  assert.match(await (await fetch(a.base + '/app')).text(), /id="app"/);
  assert.equal((await fetch(a.base + '/inicio.js')).status, 200);
  const mf = await fetch(a.base + '/manifest.webmanifest'); assert.equal(mf.status, 200); const m = await mf.json(); assert.equal(m.display, 'standalone'); assert.equal(m.start_url, '/app');
  for (const i of m.icons) assert.equal((await fetch(a.base + i.src)).status, 200);
  const sw = await fetch(a.base + '/sw.js'); assert.equal(sw.status, 200); assert.equal(sw.headers.get('cache-control'), 'no-cache'); assert.match(await sw.text(), /startsWith\('\/api\/'\)/);
  a.db.prepare("insert into audit(ts,action) values(1,'prueba')").run();
  assert.throws(() => a.db.prepare("update audit set action='x'").run(), /no se puede modificar/);
  assert.throws(() => a.db.prepare('delete from audit').run(), /no se puede borrar/);
  a.close();
});

test('equipo: dispositivo de confianza por 30 días y revocación', async () => {
  const a = await boot();
  await addUser(a.db, { role: 'equipo', email: 'dev@metavyx.co', password: 'una-clave-larga-y-segura-1' });
  const l = await a.call('POST', '/api/auth/team/login', { email: 'dev@metavyx.co', password: 'una-clave-larga-y-segura-1' });
  const secret = l.d.secret;
  const t = await a.call('POST', '/api/auth/team/totp', { pending: l.d.pending, code: S.totp(secret), trust: true });
  assert.match(t.cookie, /mvd=/, 'se entrega la cookie del dispositivo');
  const dev = t.cookie.split('; ').find(x => x.startsWith('mvd='));
  const l2 = await a.call('POST', '/api/auth/team/login', { email: 'dev@metavyx.co', password: 'una-clave-larga-y-segura-1' }, dev);
  assert.equal(l2.d.trusted, true, 'con el dispositivo de confianza no pide el código');
  assert.equal((await a.call('GET', '/api/me', null, l2.cookie)).status, 200);
  const l3 = await a.call('POST', '/api/auth/team/login', { email: 'dev@metavyx.co', password: 'una-clave-larga-y-segura-1' });
  assert.ok(l3.d.pending && !l3.d.trusted, 'sin la cookie sí pide el código');
  assert.equal((await a.call('POST', '/api/auth/team/login', { email: 'dev@metavyx.co', password: 'mala-clave-xxxx' }, dev)).status, 401, 'con clave incorrecta no entra aunque confíe');
  assert.equal((await a.call('POST', '/api/auth/devices/revoke', {}, l2.cookie)).status, 200);
  assert.ok(!(await a.call('POST', '/api/auth/team/login', { email: 'dev@metavyx.co', password: 'una-clave-larga-y-segura-1' }, dev)).d.trusted, 'tras revocar vuelve a pedir el código');
  a.close();
});

test('equipo sin segundo paso (TEAM_2FA=0): entra con correo y contraseña, y el cambio obligatorio sigue', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-'));
  const app = createApp({ env: { APP_KEY: 'cd'.repeat(32), DATA_DIR: dir, QUIET: '1', TEAM_2FA: '0' } });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const call = async (p, body, cookie) => { const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }); const sc = r.headers.getSetCookie(); return { status: r.status, d: await r.json().catch(() => ({})), cookie: sc.length ? sc.map(x => x.split(';')[0]).join('; ') : null }; };
  const t = await addUser(app.db, { role: 'equipo', email: 'dra@ejemplo.com' });
  assert.equal((await call('/api/auth/team/login', { email: 'dra@ejemplo.com', password: 'mala' })).status, 401, 'contraseña mala sigue fallando');
  const ok = await call('/api/auth/team/login', { email: 'dra@ejemplo.com', password: t.tempPassword });
  assert.equal(ok.status, 200); assert.ok(ok.cookie); assert.equal(ok.d.must_change, true);
  assert.equal((await call('/api/patients', null, ok.cookie)).status, 403, 'hasta cambiar la contraseña no se usa nada');
  const ch = await call('/api/auth/password', { current: t.tempPassword, new: 'una-contrasena-larga-1' }, ok.cookie);
  assert.equal(ch.status, 200);
  app.server.close(); app.db.close();
});

test('paciente: crea contraseña tras el primer código y luego entra con ella; se bloquea tras 5 fallos', async () => {
  const a = await boot(), em = 'ana.gomez@ejemplo.com';
  await a.call('POST', '/api/auth/patient/request', { email: em });
  const v = await a.call('POST', '/api/auth/patient/verify', { email: em, code: lastCode(a) });
  assert.equal(v.status, 200); assert.equal(v.d.has_password, false);
  assert.equal((await a.call('POST', '/api/auth/patient/password', { new: 'x' })).status, 401, 'sin sesión no crea clave');
  for (const mala of ['corta', '12345678', 'password', 'anagomez2024', 'pajaro']) assert.equal((await a.call('POST', '/api/auth/patient/password', { new: mala }, v.cookie)).status, 400, mala);
  assert.equal((await a.call('POST', '/api/auth/patient/password', { new: 'pajaro1234' }, v.cookie)).status, 200, 'una clave fácil pero no común sí pasa');
  const l = await a.call('POST', '/api/auth/patient/login', { email: em, password: 'pajaro1234' });
  assert.equal(l.status, 200); assert.ok(l.cookie); assert.equal((await a.call('GET', '/api/me', null, l.cookie)).d.role, 'paciente');
  assert.equal((await a.call('POST', '/api/auth/patient/login', { email: 'nadie@ejemplo.com', password: 'pajaro1234' })).status, 401);
  for (let i = 0; i < 5; i++) assert.equal((await a.call('POST', '/api/auth/patient/login', { email: em, password: 'incorrecta' + i })).status, 401);
  assert.equal((await a.call('POST', '/api/auth/patient/login', { email: em, password: 'pajaro1234' })).status, 401, 'bloqueada 15 minutos');
  // recuperación: el código sigue funcionando y deja crear otra clave
  await a.call('POST', '/api/auth/patient/request', { email: em });
  const v2 = await a.call('POST', '/api/auth/patient/verify', { email: em, code: lastCode(a) });
  assert.equal(v2.status, 200); assert.equal(v2.d.has_password, true);
  assert.equal((await a.call('POST', '/api/auth/patient/password', { new: 'nube tomate cerro' }, v2.cookie)).status, 200);
  assert.equal((await a.call('POST', '/api/auth/patient/login', { email: em, password: 'nube tomate cerro' })).status, 200, 'la nueva clave desbloquea la cuenta');
  // las cuentas del equipo no entran por la puerta de pacientes
  await addUser(a.db, { role: 'equipo', email: 'doc@metavyx.co', password: 'una-clave-larga-y-segura-1' });
  assert.equal((await a.call('POST', '/api/auth/patient/login', { email: 'doc@metavyx.co', password: 'una-clave-larga-y-segura-1' })).status, 401);
  a.close();
});

test('paciente nuevo: se registra solo con correo y contraseña, y luego entra con ella', async () => {
  const a = await boot();
  const r = await a.call('POST', '/api/auth/patient/register', { email: 'nuevo@ejemplo.com', password: 'gato azul bogota' });
  assert.equal(r.status, 200);
  assert.equal((await a.call('POST', '/api/auth/patient/register', { email: 'nuevo@ejemplo.com', password: 'gato azul bogota' })).status, 409);
  assert.equal((await a.call('POST', '/api/auth/patient/register', { email: 'otro@ejemplo.com', password: '123' })).status, 400);
  assert.equal((await a.call('POST', '/api/auth/patient/login', { email: 'nuevo@ejemplo.com', password: 'gato azul bogota' })).status, 200);
  a.close();
});
