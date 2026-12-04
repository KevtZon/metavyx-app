'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createApp } = require('../src/server'), { addUser } = require('../src/db'), S = require('../src/security');

const OPEN = []; test.after(() => OPEN.forEach(h => h.close()));
async function boot(extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-'));
  const app = createApp({ env: { APP_KEY: 'ab'.repeat(32), DATA_DIR: dir, QUIET: '1', ...extra } });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const call = async (method, p, body, cookie) => {
    const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.getSetCookie();
    return { status: r.status, d: await r.json().catch(() => ({})), cookie: sc.length ? sc.map(x => x.split(';')[0]).join('; ') : null };
  };
  const h = { ...app, dir, call, base, close: () => { try { app.server.close(); app.db.close(); } catch {} } };
  OPEN.push(h); return h;
}
async function patient(a, email) {
  await a.call('POST', '/api/auth/patient/request', { email });
  const code = a.mail.outbox.at(-1).text.match(/\d{6}/)[0];
  return (await a.call('POST', '/api/auth/patient/verify', { email, code })).cookie;
}
async function staff(a, role = 'equipo', email = 'saray@metavyx.co') {
  const pw = 'una-clave-larga-y-segura-1';
  await addUser(a.db, { role, email, password: pw });
  const l = await a.call('POST', '/api/auth/team/login', { email, password: pw });
  return (await a.call('POST', '/api/auth/team/totp', { pending: l.d.pending, code: S.totp(l.d.secret) })).cookie;
}
async function adm(a) { return a._adm ||= await staff(a, 'admin', 'adm@metavyx.co'); }
async function ent(a) { return a._ent ||= await staff(a, 'asesor', 'coach-auto@metavyx.co'); } // el plan del Personal Coach solo lo guarda el entrenador
const ok = async (a, c, step, data, accept) => a.call('POST', '/api/onboarding/save', { step, data, accept }, c);

// Activa el plan de un paciente: planes de la médica y del coach + pago aprobado
async function activate(a, c, t, name) {
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients.find(p => p.completed && (!name || p.name === name)).id;
  await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'Adherencia', prot: '90 g', ctrl: 'Peso', obj: 'Bajar 1 kg' } }, t);
  await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'Caminar 30 min' } }, await ent(a));
  const pay = await a.call('POST', '/api/pay', {}, c); assert.equal(pay.status, 200);
  const pid = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments.find(x => x.status === 'pendiente').id;
  assert.equal((await a.call('POST', `/api/payments/${pid}/approve`, {}, await adm(a))).d.activated, true);
  return id;
}

test('ingreso: pasos en orden, consentimientos obligatorios y registrados solos', async () => {
  const a = await boot(), c = await patient(a, 'ana@ejemplo.com');
  assert.equal((await a.call('GET', '/api/onboarding')).status, 401, 'sin sesión no entra');
  assert.equal((await ok(a, c, 1, {}, ['inf'])).status, 400, 'no se puede saltar pasos');
  assert.equal((await ok(a, c, 0, {}, [])).status, 400, 'sin aceptar la política no avanza');
  const r = await ok(a, c, 0, {}, ['datos']);
  assert.equal(r.status, 200); assert.equal(r.d.consents[0].kind, 'datos'); assert.equal(r.d.consents[0].version, '1.0');
  assert.equal((await ok(a, c, 1, {}, ['inf'])).status, 200);
  // datos: canal obligatorio, campos obligatorios, consentimiento de notificaciones
  assert.equal((await ok(a, c, 2, { nombre: 'Ana Pérez', doc: '123', cel: '3001112233' }, ['notif'])).status, 400, 'falta canal');
  assert.equal((await ok(a, c, 2, { nombre: 'Ana Pérez', doc: '123', cel: '3001112233', n_mail: true, nac: '1990-05-01' }, [])).status, 400, 'falta consentimiento');
  assert.equal((await ok(a, c, 2, { nombre: 'Ana Pérez', doc: '123', cel: '3001112233', n_mail: true, nac: '1990-05-01' }, ['notif'])).status, 400, 'coach exige autorización');
  assert.equal((await ok(a, c, 2, { nombre: 'Ana Pérez', doc: '123', cel: '3001112233', n_mail: true, nac: '1990-05-01' }, ['notif', 'coach'])).status, 200);
  // medidas: valores fuera de rango y Research Peptides exigen declaración
  assert.equal((await ok(a, c, 3, { peso: 5, talla: 170, med: 'tirz' }, [])).status, 400);
  assert.equal((await ok(a, c, 3, { peso: 80, talla: 170, med: 'noap' }, [])).status, 400, 'noap exige declaración de limitaciones');
  assert.equal((await ok(a, c, 3, { peso: 80, talla: 170, med: 'noap', hack: 'x' }, ['lim'])).status, 200);
  assert.equal((await ok(a, c, 4, { x0: true }, [])).status, 200);
  assert.equal((await ok(a, c, 5, { nivel: 'medio', q1: true }, [])).status, 200);
  let o = await a.call('GET', '/api/onboarding', null, c); assert.equal(o.d.completed, false);
  assert.equal((await ok(a, c, 6, {}, ['alerta', 'pago'])).status, 400, 'faltó la autorización de inicio');
  const f = await ok(a, c, 6, {}, ['alerta', 'pago', 'inicio']);
  assert.equal(f.status, 200); assert.equal(f.d.completed, true);
  assert.deepEqual(f.d.consents.map(x => x.kind), ['datos', 'inf', 'notif', 'coach', 'lim', 'alerta', 'pago', 'inicio']);
  o = await a.call('GET', '/api/onboarding', null, c);
  assert.equal(o.d.data.nombre, 'Ana Pérez'); assert.equal(o.d.data.hack, undefined, 'campos no permitidos se descartan');
  // los consentimientos no se pueden alterar ni borrar
  assert.throws(() => a.db.prepare("update consents set kind='x'").run(), /no se pueden modificar/);
  assert.throws(() => a.db.prepare('delete from consents').run(), /no se pueden borrar/);
  // el hash guarda el texto exacto mostrado
  const row = a.db.prepare("select text_hash from consents where kind='pago'").get();
  assert.match(row.text_hash, /^[0-9a-f]{64}$/);
  // los datos de salud están cifrados en la base
  assert.ok(!a.db.prepare('select data from profiles').get().data.includes('Ana'));
  a.close();
});

test('equipo: ve los ingresos, ambos roles tienen acceso y el paciente no', async () => {
  const a = await boot(), c = await patient(a, 'luis@ejemplo.com');
  await ok(a, c, 0, {}, ['datos']); await ok(a, c, 1, {}, ['inf']);
  await ok(a, c, 2, { nombre: 'Luis', doc: '9', cel: '3000000000', n_wa: true }, ['notif', 'coach']);
  await ok(a, c, 3, { peso: 90, talla: 175, med: 'tirz' }, []);
  await ok(a, c, 4, { x3: true }, []);
  assert.equal((await a.call('GET', '/api/patients', null, c)).status, 403, 'un paciente no ve pacientes');
  const eq = await staff(a, 'equipo'), co = await staff(a, 'asesor', 'coach@metavyx.co');
  for (const t of [eq, co]) {
    const l = await a.call('GET', '/api/patients', null, t);
    assert.equal(l.status, 200); assert.equal(l.d.patients.length, 1);
    assert.equal(l.d.patients[0].name, 'Luis'); assert.equal(l.d.patients[0].completed, false);
    assert.ok(l.d.patients[0].flags.some(f => /Diabetes tipo 1/.test(f)));
  }
  const id = (await a.call('GET', '/api/patients', null, eq)).d.patients[0].id;
  const det = await a.call('GET', '/api/patients/' + id, null, eq);
  assert.equal(det.d.data.peso, 90); assert.equal(det.d.consents.length, 4);
  const lim = await a.call('GET', '/api/patients/' + id, null, co); // el entrenador ve lo que necesita para entrenar, sin clínica ni pagos
  assert.equal(lim.d.limited, true); assert.equal(lim.d.data.peso, 90); assert.equal(lim.d.data.doc, undefined); assert.equal(lim.d.consents.length, 0); assert.equal(lim.d.payments.length, 0); assert.equal(lim.d.notes.length, 0);
  assert.ok((await a.call('GET', '/api/audit', null, await adm(a))).d.events.some(e => e.action === 'patient_viewed'), 'queda registro de quién abrió la ficha');
  assert.equal((await a.call('GET', '/api/patients/99999', null, eq)).status, 404);
  a.close();
});

test('configuración: tarifa editable y NO pública (solo la ve el paciente al pagar)', async () => {
  const a = await boot(), c = await patient(a, 'x@ejemplo.com'), t = await staff(a);
  const pub = await a.call('GET', '/api/legal');
  assert.equal(pub.d.cfg.tarifa, undefined, 'la tarifa no es pública'); assert.doesNotMatch(JSON.stringify(pub.d), /600\.000|600000/); assert.match(pub.d.docs.terminos.html, /canales de atención/);
  assert.equal((await a.call('GET', '/api/mypay', null, await (async () => { const cc = await patient(a, 'v@ejemplo.com'); await complete(a, cc); return cc; })())).d.cfg.tarifa, 600000, 'el paciente sí ve la tarifa al pagar');
  assert.equal((await a.call('POST', '/api/settings', { tarifa: 700000, correo: 'metavyxcol@gmail.com', canales: [], cuenta: {} }, c)).status, 403);
  assert.equal((await a.call('POST', '/api/settings', { tarifa: 5, correo: 'metavyxcol@gmail.com', canales: [{ nom: 'A', num: '3166673412', disp: true }], cuenta: { banco: 'B', numero: '1', titular: 'T' } }, await adm(a))).status, 400);
  const r = await a.call('POST', '/api/settings', { tarifa: 650000, correo: 'metavyxcol@gmail.com', canales: [{ nom: 'Asesor 1', num: '316 667 3412', disp: true }, { nom: 'Asesor 2', num: '3102133179', disp: false }], cuenta: { banco: 'Bancolombia', tipo: 'Ahorros', numero: '72607328511', titular: 'Alvaro Monsalve' } }, await adm(a));
  assert.equal(r.status, 200);
  const pub2 = await a.call('GET', '/api/legal');
  assert.doesNotMatch(JSON.stringify(pub2.d), /650\.000|650000/); assert.equal(pub2.d.cfg.canales.length, 1);
  a.close();
});

test('plan: el equipo escribe, cada guardado es una versión y el paciente lo ve', async () => {
  const a = await boot(), c = await patient(a, 'p@ejemplo.com');
  const t = await staff(a, 'equipo'), co = await staff(a, 'asesor', 'coach@metavyx.co');
  await ok(a, c, 0, {}, ['datos']); await ok(a, c, 1, {}, ['inf']);
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, t)).status, 400, 'ingreso incompleto');
  await ok(a, c, 2, { nombre: 'Pía', doc: '1', cel: '3000000000', n_mail: true }, ['notif', 'coach']);
  await ok(a, c, 3, { peso: 70, talla: 160, med: 'tirz' }, []); await ok(a, c, 4, {}, []); await ok(a, c, 5, { nivel: 'bajo' }, []);
  await ok(a, c, 6, {}, ['alerta', 'pago', 'inicio']);
  { const e = (await a.call('GET', '/api/myplan', null, c)).d; assert.equal(e.medico, null); assert.equal(e.coach, null); assert.deepEqual(e.indicaciones, []); }
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, c)).status, 403, 'el paciente no escribe planes');
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'otro', data: { foco: 'x' } }, t)).status, 400);
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: {} }, t)).status, 400, 'vacío');
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'Adherencia', prot: '90 g', ctrl: 'Peso semanal', obj: 'Bajar 1 kg' } }, t)).status, 200);
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'Adherencia', prot: '90 g', ctrl: 'Peso semanal', obj: 'Bajar 1 kg' } }, t)).d.unchanged, true, 'sin cambios no crea versión');
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'Otro' } }, co)).status, 403, 'el entrenador no edita el plan médico');
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'Otro' } }, t)).status, 403, 'la doctora no edita la rutina');
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'Hidratación', prot: '90 g', ctrl: 'Peso semanal', obj: 'Bajar 1 kg' } }, t)).status, 200);
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'Caminar 30 min, 3 veces' } }, await ent(a))).status, 200);
  const h = await a.call('GET', `/api/patients/${id}/plan-history?kind=medico`, null, t);
  assert.equal(h.d.versions.length, 2); assert.equal(h.d.versions[0].data.foco, 'Hidratación'); assert.equal(h.d.versions[1].data.foco, 'Adherencia');
  assert.equal((await a.call('GET', '/api/myplan', null, c)).d.locked, true, 'sin pago activo el paciente no ve el plan');
  await a.call('POST', '/api/pay', {}, c); const pid = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments[0].id; await a.call('POST', `/api/payments/${pid}/approve`, {}, await adm(a));
  const mine = await a.call('GET', '/api/myplan', null, c);
  assert.equal(mine.d.medico.data.foco, 'Hidratación'); assert.equal(mine.d.coach.data.texto, 'Caminar 30 min, 3 veces');
  assert.equal((await a.call('GET', `/api/patients/${id}`, null, t)).d.plans.coach.by, 'coach-auto@metavyx.co');
  assert.throws(() => a.db.prepare("update plans set kind='coach'").run(), /no se pueden modificar/);
  assert.throws(() => a.db.prepare('delete from plans').run(), /no se pueden borrar/);
  assert.ok(!a.db.prepare('select data from plans').get().data.includes('Adherencia'), 'cifrado');
  a.close();
});

async function complete(a, c, name = 'Pía') {
  await ok(a, c, 0, {}, ['datos']); await ok(a, c, 1, {}, ['inf']);
  await ok(a, c, 2, { nombre: name, doc: '1', cel: '3000000000', n_mail: true }, ['notif', 'coach']);
  await ok(a, c, 3, { peso: 70, talla: 160, med: 'tirz' }, []); await ok(a, c, 4, { x1: true }, []); await ok(a, c, 5, { nivel: 'bajo' }, []);
  return ok(a, c, 6, {}, ['alerta', 'pago', 'inicio']);
}

test('registro semanal: peso, síntomas y alertas para el equipo', async () => {
  const a = await boot(), c = await patient(a, 'r@ejemplo.com'), t = await staff(a);
  assert.equal((await a.call('POST', '/api/log', { peso: 80 }, c)).status, 400, 'antes de terminar el ingreso');
  await complete(a, c);
  let al = await a.call('GET', '/api/alerts', null, t);
  assert.equal(al.d.open, 1); assert.equal(al.d.alerts[0].kind, 'ingreso'); assert.match(al.d.alerts[0].text, /Antecedente personal/);
  assert.equal((await a.call('GET', '/api/alerts', null, c)).status, 403);
  assert.equal((await a.call('POST', '/api/log', { peso: 80 }, c)).status, 403, 'sin plan activo no registra');
  await activate(a, c, t);
  assert.equal((await a.call('POST', '/api/log', { peso: 5 }, c)).status, 400);
  assert.equal((await a.call('POST', '/api/log', { sint: [9] }, c)).status, 400);
  assert.equal((await a.call('POST', '/api/log', {}, c)).status, 400, 'vacío');
  const r1 = await a.call('POST', '/api/log', { peso: 69.46, dosis: true, com: 'Todo bien' }, c);
  assert.equal(r1.status, 200); assert.equal(r1.d.alarm, false);
  const r2 = await a.call('POST', '/api/log', { peso: 69, sint: [0, 1] }, c);
  assert.equal(r2.d.alarm, true);
  al = await a.call('GET', '/api/alerts', null, t);
  assert.equal(al.d.open, 2); const sa = al.d.alerts.find(x => x.kind === 'sintomas');
  assert.match(sa.text, /Dolor abdominal/); assert.equal(sa.patient, 'Pía');
  assert.equal((await a.call('POST', `/api/alerts/${sa.id}/resolve`, {}, t)).status, 200);
  assert.equal((await a.call('POST', `/api/alerts/${sa.id}/resolve`, {}, t)).status, 404, 'ya resuelta');
  assert.equal((await a.call('GET', '/api/alerts', null, t)).d.open, 1);
  const mine = await a.call('GET', '/api/logs', null, c);
  assert.equal(mine.d.logs.length, 2); assert.equal(mine.d.logs[1].peso, 69.5);
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  assert.equal((await a.call('GET', '/api/patients/' + id, null, t)).d.logs.length, 2);
  assert.throws(() => a.db.prepare('delete from logs').run(), /no se pueden borrar/);
  assert.throws(() => a.db.prepare('delete from alerts').run(), /no se pueden borrar/);
  assert.ok(!a.db.prepare('select data from logs').get().data.includes('Todo'), 'cifrado');
  a.close();
});

test('perfil de entrenamiento: lo pide el coach y el paciente lo completa después del ingreso', async () => {
  const a = await boot(), c = await patient(a, 'u@ejemplo.com'), t = await staff(a); await complete(a, c);
  const id = a.db.prepare("select id from users where email='u@ejemplo.com'").get().id;
  assert.equal((await a.call('POST', '/api/training', { data: { edad: '25-34' } }, c)).status, 400, 'falta objetivo');
  assert.equal((await a.call('POST', `/api/patients/${id}/request-training`, {}, c)).status, 403, 'solo el equipo');
  assert.equal((await a.call('POST', `/api/patients/${id}/request-training`, {}, await ent(a))).status, 200);
  assert.equal((await a.call('POST', `/api/patients/${id}/request-training`, {}, t)).status, 403);
  assert.ok((await a.call('GET', '/api/onboarding', null, c)).d.data.tr_req);
  const r = await a.call('POST', '/api/training', { data: { edad: '25-34', objg: 'Ganar fuerza', veces: '3-4', dur: '45-60' } }, c);
  assert.equal(r.status, 200);
  const o = await a.call('GET', '/api/onboarding', null, c);
  assert.equal(o.d.data.edad, '25-34'); assert.equal(o.d.data.dur, '45-60'); assert.equal(o.d.completed, true); assert.ok(o.d.data.tr_at);
  a.close();
});

test('pago manual del equipo: aprueba, activa con los planes y deja nota', async () => {
  const a = await boot(), c = await patient(a, 'pm@ejemplo.com'), t = await staff(a); await complete(a, c, 'Mara');
  const id = a.db.prepare("select id from users where email='pm@ejemplo.com'").get().id;
  assert.equal((await a.call('POST', '/api/payments/manual', { patient_id: id, months: 1, note: 'Transferencia' }, c)).status, 403);
  assert.equal((await a.call('POST', '/api/payments/manual', { patient_id: id, months: 1 }, await adm(a))).status, 400, 'nota obligatoria');
  const r = await a.call('POST', '/api/payments/manual', { patient_id: id, months: 2, note: 'Transferencia Bancolombia 17/10' }, await adm(a));
  assert.equal(r.status, 200); assert.equal(r.d.months, 2); assert.equal(r.d.activated, false, 'faltan los planes');
  const l = await a.call('GET', '/api/payments', null, await adm(a));
  const pay = l.d.payments.find(x => x.origin === 'equipo'); assert.ok(pay); assert.equal(pay.status, 'aprobado'); assert.match(pay.note, /Bancolombia/);
  assert.equal((await a.call('POST', '/api/payments/manual', { patient_id: id, months: 1, note: 'otra vez' }, await adm(a))).status, 400, 'ya tiene pago pendiente de activar');
  a.close();
});

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
const upload = async (a, cookie, headers, body) => {
  const r = await fetch(a.base + '/api/files', { method: 'POST', headers: { Cookie: cookie, ...headers }, body });
  return { status: r.status, d: await r.json().catch(() => ({})) };
};
const download = async (a, cookie, id) => { const r = await fetch(a.base + '/api/files/' + id, { headers: { Cookie: cookie } }); return { status: r.status, buf: Buffer.from(await r.arrayBuffer()), headers: r.headers }; };

test('notas e indicaciones con historial; la nota interna no la ve el paciente', async () => {
  const a = await boot(), c = await patient(a, 'n@ejemplo.com'), t = await staff(a); await complete(a, c);
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  assert.equal((await a.call('POST', `/api/patients/${id}/notes`, { text: 'x' }, c)).status, 403);
  assert.equal((await a.call('POST', `/api/patients/${id}/notes`, { text: ' ' }, t)).status, 400);
  await a.call('POST', `/api/patients/${id}/notes`, { text: 'Nota interna: revisar TSH' }, t);
  const r = await a.call('POST', `/api/patients/${id}/notes`, { text: 'Tomar la dosis los domingos', indication: true }, t);
  const th = r.d.notes.find(x => x.indication).thread;
  const r2 = await a.call('POST', `/api/patients/${id}/notes`, { text: 'Tomar la dosis los lunes', thread: th, indication: false }, t);
  const ind = r2.d.notes.find(x => x.thread === th);
  assert.equal(ind.indication, true, 'la modificación hereda el tipo del hilo'); assert.equal(ind.versions.length, 2); assert.equal(ind.versions[0].text, 'Tomar la dosis los lunes');
  assert.equal((await a.call('POST', `/api/patients/${id}/notes`, { text: 'z', thread: 9999 }, t)).status, 404);
  await activate(a, c, t);
  const mine = (await a.call('GET', '/api/myplan', null, c)).d.indicaciones;
  assert.equal(mine.length, 1, 'el paciente solo ve indicaciones'); assert.equal(mine[0].versions[0].text, 'Tomar la dosis los lunes'); assert.equal(mine[0].versions.length, 2);
  assert.ok(!JSON.stringify(mine).includes('TSH'));
  assert.throws(() => a.db.prepare("update notes set indication=0").run(), /no se pueden modificar/);
  a.close();
});

test('archivos: tipos permitidos, cifrado y permisos por rol', async () => {
  const a = await boot(), c = await patient(a, 'f@ejemplo.com'), c2 = await patient(a, 'g@ejemplo.com'), t = await staff(a);
  await complete(a, c); await complete(a, c2, 'Otra');
  const pts = (await a.call('GET', '/api/patients', null, t)).d.patients, id = pts.find(p => p.name === 'Pía').id;
  const H = (name, sec, extra = {}) => ({ 'X-Filename': encodeURIComponent(name), 'X-Sec': sec, ...extra });
  assert.equal((await upload(a, c, H('lab.pdf', 'plan'), PDF)).status, 403, 'el paciente no sube material del equipo');
  assert.equal((await upload(a, c, H('virus.exe', 'paciente'), PDF)).status, 400, 'tipo no permitido');
  assert.equal((await upload(a, c, H('falso.pdf', 'paciente'), Buffer.from('MZ no soy pdf'))).status, 400, 'contenido no coincide');
  assert.equal((await upload(a, c, H('lab.pdf', 'paciente'), Buffer.alloc(0))).status, 400);
  const up = await upload(a, c, H('Laboratorio ñandú.pdf', 'paciente'), PDF); assert.equal(up.status, 200);
  const clin = await upload(a, t, H('informe.pdf', 'clin', { 'X-Patient': String(id) }), PDF);
  const mat = await upload(a, t, H('guia.pdf', 'plan', { 'X-Patient': String(id) }), PDF);
  assert.equal(clin.status, 200); assert.equal(mat.status, 200);
  // cifrado en disco
  const raw = fs.readdirSync(path.join(a.dir, 'files')); assert.equal(raw.length, 3);
  assert.ok(!fs.readFileSync(path.join(a.dir, 'files', raw[0])).includes('%PDF'));
  // descargas
  const d1 = await download(a, c, up.d.id); assert.equal(d1.status, 200); assert.ok(d1.buf.equals(PDF)); assert.match(d1.headers.get('content-disposition'), /attachment/);
  assert.equal((await download(a, c, mat.d.id)).status, 404, 'sin plan activo no ve el material');
  await activate(a, c, t, 'Pía');
  assert.equal((await download(a, c, mat.d.id)).status, 200, 'el paciente ve el material del equipo');
  assert.equal((await download(a, c, clin.d.id)).status, 404, 'el paciente NO ve los documentos clínicos internos');
  assert.equal((await download(a, c2, up.d.id)).status, 404, 'otro paciente no ve mis archivos');
  assert.equal((await download(a, t, clin.d.id)).status, 200);
  assert.equal((await fetch(a.base + '/api/files/' + up.d.id)).status, 401);
  const mp = (await a.call('GET', '/api/myplan', null, c)).d;
  assert.equal(mp.material.length, 1); assert.equal(mp.mis_archivos.length, 1); assert.equal(mp.mis_archivos[0].name, 'Laboratorio ñandú.pdf');
  assert.equal((await a.call('GET', `/api/patients/${id}`, null, t)).d.files.length, 3);
  // retirar
  assert.equal((await a.call('POST', `/api/files/${mat.d.id}/delete`, {}, c)).status, 403);
  assert.equal((await a.call('POST', `/api/files/${mat.d.id}/delete`, {}, t)).status, 200);
  assert.equal((await download(a, c, mat.d.id)).status, 404);
  a.close();
});

test('alertas: la nota de resolución queda guardada', async () => {
  const a = await boot(), c = await patient(a, 'k@ejemplo.com'), t = await staff(a); await complete(a, c);
  const al = (await a.call('GET', '/api/alerts', null, t)).d.alerts[0];
  assert.equal((await a.call('POST', `/api/alerts/${al.id}/resolve`, { note: 'Se agendó valoración presencial' }, t)).status, 200);
  const after = (await a.call('GET', '/api/alerts', null, t)).d.alerts[0];
  assert.equal(after.resolution, 'Se agendó valoración presencial'); assert.ok(after.resolved_at);
  a.close();
});

test('pagos: transferencia, aprobación, activación automática de 30 días y renovación', async () => {
  const a = await boot(), c = await patient(a, 'pay@ejemplo.com'), t = await staff(a);
  assert.equal((await a.call('POST', '/api/pay', {}, c)).status, 400, 'sin ingreso completo');
  await complete(a, c);
  let mp = (await a.call('GET', '/api/mypay', null, c)).d;
  assert.equal(mp.status.state, 'sin_pago'); assert.equal(mp.cfg.tarifa, 600000); assert.equal(mp.cfg.cuenta.numero, '72607328511'); assert.equal(mp.can_pay, true);
  assert.equal((await a.call('GET', '/api/payments', null, c)).status, 403);
  assert.equal((await a.call('POST', '/api/pay', { file: 999 }, c)).status, 400, 'comprobante ajeno o inexistente');
  const up = await upload(a, c, { 'X-Filename': 'comprobante.pdf', 'X-Sec': 'paciente' }, PDF);
  const p1 = await a.call('POST', '/api/pay', { file: up.d.id }, c); assert.equal(p1.status, 200); assert.match(p1.d.ref, /^MVX-[A-Z0-9]{6}$/);
  assert.equal((await a.call('POST', '/api/pay', {}, c)).status, 400, 'ya hay un pago pendiente');
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.status.state, 'pendiente');
  assert.ok(a.mail.outbox.some(m => /transferencia por aprobar/.test(m.subject)), 'aviso al equipo');
  let list = (await a.call('GET', '/api/payments', null, await adm(a))).d;
  assert.equal(list.pending, 1); assert.equal(list.payments[0].file.name, 'comprobante.pdf'); assert.equal(list.payments[0].amount, 600000);
  const pid = list.payments[0].id;
  // aprobar sin planes: queda "en preparación", no se activa y se avisa al equipo
  const ap = await a.call('POST', `/api/payments/${pid}/approve`, {}, await adm(a)); assert.equal(ap.d.activated, false);
  assert.equal((await a.call('POST', `/api/payments/${pid}/approve`, {}, await adm(a))).status, 404, 'no se aprueba dos veces');
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.status.state, 'preparacion');
  assert.ok((await a.call('GET', '/api/alerts', null, t)).d.alerts.some(x => x.kind === 'plan_pendiente'));
  // el plan de la médica solo no activa; con el del coach se activa solo
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, t)).d.activated, false);
  const act = await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'y' } }, await ent(a)); assert.equal(act.d.activated, true);
  mp = (await a.call('GET', '/api/mypay', null, c)).d; assert.equal(mp.status.state, 'activo'); assert.equal(mp.status.level, 1);
  assert.ok(!(await a.call('GET', '/api/alerts', null, t)).d.alerts.some(x => x.kind === 'plan_pendiente' && !x.resolved_at), 'la alerta de plan pendiente se cierra sola al activar');
  assert.ok(mp.status.days_left === 30, 'vigencia de 30 días'); assert.ok(a.mail.outbox.some(m => /plan Metavyx está activo/.test(m.subject)));
  assert.equal((await a.call('POST', '/api/log', { peso: 80 }, c)).status, 200, 'activo: puede registrar');
  assert.equal((await a.call('POST', '/api/pay/refund', { id: pid }, c)).status, 404, 'ya activado: sin retracto');
  // no se puede renovar con más de 10 días restantes
  assert.equal((await a.call('POST', '/api/pay', {}, c)).status, 400);
  // simula que faltan 4 días: renueva y el nuevo periodo empieza al terminar el actual (sin perder días)
  const per = a.db.prepare('select * from periods').get();
  a.db.exec('drop trigger if exists periods_no_update'); a.db.prepare('update periods set start_at=?,end_at=? where id=?').run(Date.now() - 26 * 864e5, Date.now() + 4 * 864e5, per.id);
  await a.runReminders(); assert.ok(a.mail.outbox.some(m => /por vencer/.test(m.subject)), 'aviso de vencimiento');
  const n0 = a.mail.outbox.length; await a.runReminders(); assert.equal(a.mail.outbox.length, n0, 'el aviso no se repite');
  assert.equal((await a.call('POST', '/api/pay', {}, c)).status, 200);
  const p2 = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments.find(x => x.status === 'pendiente');
  assert.equal(p2.level, 2);
  assert.equal((await a.call('POST', `/api/payments/${p2.id}/reject`, { reason: 'No llegó el dinero' }, await adm(a))).status, 200);
  assert.ok(a.mail.outbox.some(m => /No pudimos confirmar/.test(m.subject) && /No llegó el dinero/.test(m.text)));
  await a.call('POST', '/api/pay', {}, c);
  const p3 = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments.find(x => x.status === 'pendiente');
  assert.equal((await a.call('POST', `/api/payments/${p3.id}/approve`, {}, await adm(a))).d.activated, true, 'la renovación activa sola');
  const per2 = a.db.prepare('select * from periods order by id').all(); assert.equal(per2.length, 2);
  assert.equal(per2[1].start_at, per2[0].end_at, 'el nuevo mes empieza cuando termina el anterior');
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.status.level, 1, 'aún está en el primer mes');
  // vencido: solo lectura
  a.db.exec('drop trigger periods_no_delete'); a.db.exec('delete from periods'); const pays = a.db.prepare('select id from payments where status=\'aprobado\'').all();
  const old = Date.now() - 40 * 864e5; for (const [i, p] of pays.entries()) a.db.prepare('insert into periods(user_id,level,payment_id,start_at,end_at,created_at) values(?,?,?,?,?,?)').run(per.user_id, i + 1, p.id, old, old + 30 * 864e5, old);
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.status.state, 'vencido');
  assert.equal((await a.call('POST', '/api/log', { peso: 80 }, c)).status, 403, 'vencido: no registra');
  assert.equal((await a.call('GET', '/api/myplan', null, c)).d.locked, undefined, 'conserva lectura de su historial');
  await a.runReminders(); assert.ok(a.mail.outbox.some(m => /venció/.test(m.subject)));
  // cancelar un pago propio pendiente
  await a.call('POST', '/api/pay', {}, c); const mine = (await a.call('GET', '/api/mypay', null, c)).d.payments.find(x => x.status === 'pendiente');
  assert.equal((await a.call('POST', '/api/pay/cancel', { id: mine.id }, c)).status, 200);
  assert.throws(() => a.db.prepare('delete from payments').run(), /no se pueden borrar/);
  a.close();
});

test('retracto: si pidió devolución antes de activarse, no se activa y se devuelve', async () => {
  const a = await boot(), c = await patient(a, 'rt@ejemplo.com'), t = await staff(a); await complete(a, c);
  await a.call('POST', '/api/pay', {}, c); const pid = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments[0].id;
  await a.call('POST', `/api/payments/${pid}/approve`, {}, await adm(a));
  assert.equal((await a.call('POST', '/api/pay/refund', { id: 999 }, c)).status, 404);
  assert.equal((await a.call('POST', '/api/pay/refund', { id: pid }, c)).status, 200);
  const al = (await a.call('GET', '/api/alerts', null, t)).d.alerts.filter(x => x.kind === 'reembolso'); assert.equal(al.length, 1); assert.match(al[0].text, /100 %/);
  await a.call('POST', '/api/pay/refund', { id: pid }, c); assert.equal((await a.call('GET', '/api/alerts', null, t)).d.alerts.filter(x => x.kind === 'reembolso').length, 1, 'no duplica');
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, t);
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'y' } }, await ent(a))).d.activated, false, 'con retracto pedido no se activa');
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.status.state, 'reembolso');
  assert.equal((await a.call('POST', '/api/pay', {}, c)).status, 400, 'devolución en trámite');
  assert.equal((await a.call('POST', `/api/payments/${pid}/refunded`, {}, c)).status, 403);
  assert.equal((await a.call('POST', `/api/payments/${pid}/refunded`, {}, await adm(a))).status, 200);
  assert.ok(a.mail.outbox.some(m => /Devolución realizada/.test(m.subject)));
  const mp = (await a.call('GET', '/api/mypay', null, c)).d; assert.equal(mp.status.state, 'sin_pago'); assert.equal(mp.can_pay, true);
  a.close();
});

test('plazo de preparación: alertas y avisos si el plan no se activa a tiempo', async () => {
  const a = await boot(), c = await patient(a, 'sl@ejemplo.com'), t = await staff(a); await complete(a, c);
  await a.call('POST', '/api/pay', {}, c); const pid = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments[0].id;
  await a.call('POST', `/api/payments/${pid}/approve`, {}, await adm(a));
  let mp = (await a.call('GET', '/api/mypay', null, c)).d.status; assert.equal(mp.sla.state, 'ok'); assert.ok(mp.sla.deadline > Date.now());
  const n0 = a.mail.outbox.length; await a.runReminders(); assert.equal(a.mail.outbox.length, n0, 'dentro del plazo no se avisa');
  assert.equal((await a.call('GET', '/api/payments', null, await adm(a))).d.payments[0].sla.state, 'ok');
  // 30 días después: el plazo venció
  a.db.prepare('update payments set decided_at=? where id=?').run(Date.now() - 30 * 864e5, pid);
  await a.runReminders();
  const al = (await a.call('GET', '/api/alerts', null, t)).d.alerts.filter(x => x.kind === 'plazo' && !x.resolved_at);
  assert.equal(al.length, 1); assert.match(al[0].text, /URGENTE/);
  assert.ok(a.mail.outbox.some(m => /URGENTE/.test(m.subject)), 'correo al equipo');
  assert.ok(a.mail.outbox.some(m => /Estamos retrasados/.test(m.subject) && m.to === 'sl@ejemplo.com'), 'se informa al paciente');
  const n1 = a.mail.outbox.length; await a.runReminders(); assert.equal(a.mail.outbox.length, n1, 'no se repite'); assert.equal((await a.call('GET', '/api/alerts', null, t)).d.alerts.filter(x => x.kind === 'plazo').length, 1);
  assert.equal((await a.call('GET', '/api/payments', null, await adm(a))).d.payments[0].sla.state, 'vencido');
  // al guardar los planes se activa y la alerta de plazo se cierra
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, t);
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'y' } }, await ent(a))).d.activated, true);
  assert.equal((await a.call('GET', '/api/alerts', null, t)).d.alerts.filter(x => x.kind === 'plazo' && !x.resolved_at).length, 0);
  assert.equal((await a.call('GET', '/api/payments', null, await adm(a))).d.payments[0].sla, null);
  a.close();
});

test('descuentos por cliente: se pactan por correo antes del registro y se aplican al pago', async () => {
  const a = await boot(), t = await staff(a);
  const D = async (b) => a.call('POST', '/api/discounts', b, await adm(a));
  assert.equal((await a.call('GET', '/api/discounts', null, await patient(a, 'otro@ejemplo.com'))).status, 403, 'el paciente no accede');
  assert.equal((await D({ email: 'dto@ejemplo.com', kind: 'pct', value: 95, scope: 'primero', note: 'pacto' })).status, 400, 'máx. 90 %');
  assert.equal((await D({ email: 'dto@ejemplo.com', kind: 'pct', value: 10, scope: 'primero', note: '' })).status, 400, 'exige el pacto');
  assert.equal((await D({ email: 'dto@ejemplo.com', kind: 'fijo', value: 600000, scope: 'primero', note: 'pacto' })).status, 400, 'no puede igualar la tarifa');
  assert.equal((await D({ email: 'dto@ejemplo.com', kind: 'pct', value: 10, scope: 'primero', note: 'Pactado por WhatsApp' })).status, 200);
  const c = await patient(a, 'dto@ejemplo.com'); await complete(a, c, 'Dina');
  let mp = (await a.call('GET', '/api/mypay', null, c)).d; assert.equal(mp.price.final, 540000); assert.equal(mp.price.list, 600000);
  assert.equal((await a.call('POST', '/api/pay', {}, c)).status, 200);
  let l = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments[0]; assert.equal(l.amount, 540000); assert.equal(l.list_amount, 600000); assert.ok(l.discount_id);
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients.find(x => x.email === 'dto@ejemplo.com').id;
  await a.call('POST', `/api/payments/${l.id}/approve`, {}, await adm(a));
  await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, t); await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'y' } }, await ent(a));
  mp = (await a.call('GET', '/api/mypay', null, c)).d; assert.equal(mp.status.state, 'activo'); assert.equal(mp.price.final, 600000, 'solo la primera mensualidad: la renovación vuelve a la tarifa');
  // descuento para todas las mensualidades, fijo; el nuevo reemplaza al anterior
  assert.equal((await D({ email: 'dto@ejemplo.com', kind: 'fijo', value: 50000, months: 'todas', note: 'Convenio' })).status, 200);
  mp = (await a.call('GET', '/api/mypay', null, c)).d; assert.equal(mp.price.final, 550000);
  const ds = (await a.call('GET', '/api/discounts', null, await adm(a))).d.discounts; assert.equal(ds.filter(x => !x.revoked_at).length, 1); assert.equal(ds.find(x => x.kind === 'pct').usos, 1);
  assert.throws(() => a.db.prepare('delete from discounts').run(), /no se pueden borrar/);
  await a.call('POST', `/api/discounts/${ds.find(x => !x.revoked_at).id}/revoke`, {}, await adm(a));
  assert.equal((await a.call('GET', '/api/mypay', null, c)).d.price.final, 600000);
  a.close();
});

test('descuentos por varios meses: aplica a las primeras N mensualidades', async () => {
  const a = await boot(), t = await staff(a), c = await patient(a, 'n3@ejemplo.com'); await complete(a, c, 'Nora');
  assert.equal((await a.call('POST', '/api/discounts', { email: 'n3@ejemplo.com', kind: 'pct', value: 20, months: 25, note: 'x pacto' }, await adm(a))).status, 400);
  assert.equal((await a.call('POST', '/api/discounts', { email: 'n3@ejemplo.com', kind: 'pct', value: 20, months: 3, note: 'Pacto 3 meses' }, await adm(a))).status, 200);
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  for (const [n, esperado] of [[1, 480000], [2, 480000], [3, 480000], [4, 600000]]) {
    const mp = (await a.call('GET', '/api/mypay', null, c)).d; assert.equal(mp.price.final, esperado, 'mensualidad ' + n); assert.equal(mp.status.next_level, n);
    if (n === 4) break;
    assert.equal((await a.call('POST', '/api/pay', {}, c)).status, 200);
    const pid = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments[0].id; await a.call('POST', `/api/payments/${pid}/approve`, {}, await adm(a));
    if (n === 1) { await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, t); await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'y' } }, await ent(a)); }
    a.db.exec('drop trigger if exists periods_no_update'); a.db.prepare('update periods set start_at=start_at-?, end_at=end_at-? where user_id=?').run(40 * 864e5, 40 * 864e5, id);
  }
  a.close();
});

test('notificaciones push: suscripción, cifrado, firma VAPID y avisos sin datos de salud', async () => {
  const nodeCrypto = require('node:crypto'), http = require('node:http');
  const got = []; const svc = http.createServer((q, r) => { const ch = []; q.on('data', d => ch.push(d)); q.on('end', () => { got.push({ h: q.headers, body: Buffer.concat(ch) }); r.writeHead(201); r.end(); }); });
  await new Promise(r => svc.listen(0, '127.0.0.1', r)); const ep = `http://127.0.0.1:${svc.address().port}/push/abc`;
  const a = await boot({ PUSH_ALLOW_ANY: '1' }), t = await staff(a), c = await patient(a, 'push@ejemplo.com');
  assert.equal((await a.call('GET', '/api/push/key')).status, 401, 'requiere sesión');
  const key = (await a.call('GET', '/api/push/key', null, t)).d.key; assert.equal(Buffer.from(key, 'base64url').length, 65);
  assert.ok(!JSON.stringify((await a.call('GET', '/api/settings', null, await adm(a))).d).includes('vapid'), 'las llaves no se exponen');
  // el "navegador" del equipo
  const ua = nodeCrypto.createECDH('prime256v1'); ua.generateKeys(); const auth = nodeCrypto.randomBytes(16);
  const sub = { endpoint: ep, keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } };
  assert.equal((await a.call('POST', '/api/push/subscribe', { endpoint: 'https://sitio-malo.com/x', keys: sub.keys }, t)).status, 200, 'con PUSH_ALLOW_ANY se acepta cualquier https (solo en pruebas)');
  assert.equal((await a.call('POST', '/api/push/subscribe', { endpoint: ep, keys: { p256dh: 'x', auth: 'y' } }, t)).status, 400, 'llaves inválidas');
  await a.call('POST', '/api/push/unsubscribe', { endpoint: 'https://sitio-malo.com/x' }, t);
  assert.equal((await a.call('POST', '/api/push/subscribe', sub, t)).status, 200);
  await complete(a, c, 'Paz'); // ingreso completo => alerta => aviso al equipo
  for (let i = 0; i < 50 && !got.length; i++) await new Promise(r => setTimeout(r, 20));
  assert.ok(got.length >= 1, 'el servicio de push recibió el aviso');
  // descifrado independiente según RFC 8291
  const b = got[0].body, salt = b.subarray(0, 16), idlen = b[20], asPub = b.subarray(21, 21 + idlen), ct = b.subarray(21 + idlen);
  const hk = (s, ikm, info, n) => Buffer.from(nodeCrypto.hkdfSync('sha256', ikm, s, info, n));
  const prk = hk(auth, ua.computeSecret(asPub), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asPub]), 32);
  const d = nodeCrypto.createDecipheriv('aes-128-gcm', hk(salt, prk, Buffer.from('Content-Encoding: aes128gcm\0'), 16), hk(salt, prk, Buffer.from('Content-Encoding: nonce\0'), 12));
  d.setAuthTag(ct.subarray(ct.length - 16)); const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  assert.equal(plain[plain.length - 1], 2); const msg = JSON.parse(plain.subarray(0, plain.length - 1).toString());
  assert.match(msg.title, /nuevo ingreso/i); assert.ok(!/peso|tirz|med|Paz/i.test(JSON.stringify(msg)), 'sin datos de salud ni nombres');
  // firma VAPID válida con la llave pública publicada
  const m = got[0].h.authorization.match(/^vapid t=([^,]+), k=(.+)$/); assert.ok(m); assert.equal(m[2], key);
  const [h64, c64, s64] = m[1].split('.'), pub = Buffer.from(key, 'base64url');
  const vk = nodeCrypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') }, format: 'jwk' });
  assert.ok(nodeCrypto.verify('sha256', Buffer.from(h64 + '.' + c64), { key: vk, dsaEncoding: 'ieee-p1363' }, Buffer.from(s64, 'base64url')));
  assert.equal(JSON.parse(Buffer.from(c64, 'base64url')).aud, new URL(ep).origin);
  // el paciente no recibe los avisos del equipo y una suscripción vencida (410) se elimina sola
  assert.equal(a.db.prepare("select count(*) n from push_subs where user_id=(select id from users where email='push@ejemplo.com')").get().n, 0);
  svc.removeAllListeners('request'); svc.on('request', (q, r) => { q.resume(); r.writeHead(410); r.end(); });
  await a.call('POST', '/api/pay', {}, c);
  for (let i = 0; i < 50 && a.db.prepare('select count(*) n from push_subs').get().n; i++) await new Promise(r => setTimeout(r, 20));
  assert.equal(a.db.prepare('select count(*) n from push_subs').get().n, 0, 'suscripción caducada eliminada');
  a.close(); svc.close();
});

test('pagos: varios meses juntos; el siguiente nivel se desbloquea desde 10 días antes, sin pagar de nuevo', async () => {
  const a = await boot(), c = await patient(a, 'multi@ejemplo.com'), t = await staff(a);
  await complete(a, c);
  const mp = (await a.call('GET', '/api/mypay', null, c)).d;
  assert.deepEqual(mp.options.map(o => [o.months, o.final]), [[1, 600000], [2, 1200000], [3, 1800000], [6, 3600000]]);
  assert.equal((await a.call('POST', '/api/pay', { months: 5 }, c)).status, 200, 'una cantidad no válida se trata como 1 mes');
  const p0 = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments[0]; assert.equal(p0.months, 1); assert.equal(p0.amount, 600000);
  await a.call('POST', '/api/pay/cancel', { id: p0.id }, c);
  assert.equal((await a.call('POST', '/api/pay', { months: 3 }, c)).status, 200);
  const p = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments.find(x => x.status === 'pendiente'); assert.equal(p.months, 3); assert.equal(p.amount, 1800000);
  await a.call('POST', `/api/payments/${p.id}/approve`, {}, await adm(a));
  const id = (await a.call('GET', '/api/patients', null, t)).d.patients[0].id;
  await a.call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'x' } }, t);
  assert.equal((await a.call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'y' } }, await ent(a))).d.activated, true);
  let st = (await a.call('GET', '/api/mypay', null, c)).d; assert.equal(st.status.state, 'activo'); assert.equal(st.status.level, 1);
  assert.equal(st.status.credits, 2); assert.equal(st.status.can_unlock, false); assert.equal(typeof st.can_pay, 'string', 'con meses prepagados no se paga de nuevo');
  assert.equal((await a.call('POST', '/api/pay', {}, c)).status, 400);
  assert.equal((await a.call('POST', '/api/unlock', {}, c)).status, 400, 'faltan más de 10 días');
  assert.equal((await a.call('POST', '/api/unlock', {}, t)).status, 403, 'solo el paciente');
  // faltan 4 días: aparece el desbloqueo
  const per = a.db.prepare('select * from periods').get();
  a.db.exec('drop trigger if exists periods_no_update'); a.db.prepare('update periods set start_at=?,end_at=? where id=?').run(Date.now() - 26 * 864e5, Date.now() + 4 * 864e5, per.id);
  st = (await a.call('GET', '/api/mypay', null, c)).d; assert.equal(st.status.can_unlock, true);
  const u = await a.call('POST', '/api/unlock', {}, c); assert.equal(u.status, 200); assert.equal(u.d.level, 2);
  assert.equal(a.db.prepare('select count(*) n from payments').get().n, 2, 'no genera un cobro nuevo');
  const ps = a.db.prepare('select * from periods order by id').all(); assert.equal(ps.length, 2); assert.equal(ps[1].level, 2); assert.equal(ps[1].start_at, ps[0].end_at, 'sin perder días');
  st = (await a.call('GET', '/api/mypay', null, c)).d.status; assert.equal(st.credits, 1); assert.equal(st.can_unlock, false);
  assert.equal((await a.call('POST', '/api/unlock', {}, c)).status, 400, 'no se desbloquean dos niveles seguidos');
  assert.ok((await a.call('GET', '/api/alerts', null, t)).d.alerts.some(x => x.kind === 'desbloqueo'), 'el equipo recibe la alerta para subir indicaciones');
  assert.ok(a.mail.outbox.some(m => /Desbloqueaste tu siguiente nivel/.test(m.subject)));
});

test('precio especial por cliente: puede ser mayor que la tarifa y es lo que ve y paga el paciente', async () => {
  const a = await boot(), t = await staff(a), D = async b => a.call('POST', '/api/discounts', b, await adm(a));
  assert.equal((await D({ email: 'extra@ejemplo.com', kind: 'precio', value: 500, months: 'todas', note: 'x pactado' })).status, 400, 'precio demasiado bajo');
  assert.equal((await D({ email: 'extra@ejemplo.com', kind: 'precio', value: 850000, months: 'todas', note: 'Plan con servicios adicionales' })).status, 200);
  const c = await patient(a, 'extra@ejemplo.com'); await complete(a, c, 'Eva');
  const mp = (await a.call('GET', '/api/mypay', null, c)).d;
  assert.equal(mp.price.final, 850000); assert.equal(mp.price.discount.kind, 'precio'); assert.deepEqual(mp.options.map(o => o.final), [850000, 1700000, 2550000, 5100000]);
  assert.equal((await a.call('POST', '/api/pay', { months: 2 }, c)).status, 200);
  const l = (await a.call('GET', '/api/payments', null, await adm(a))).d.payments[0]; assert.equal(l.amount, 1700000); assert.equal(l.months, 2); assert.equal(l.list_amount, 1700000);
  const home = await (await fetch(a.base + '/')).text(); assert.doesNotMatch(home, /\$\s?\d{3}\.\d{3}|600\.000/, 'el inicio no muestra precios'); assert.match(home, /nuestros canales de atención/);
  a.close();
});
