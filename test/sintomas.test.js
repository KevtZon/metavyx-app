const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/server');
const { addUser } = require('../src/db');
const S = require('../src/security');
const F = require('../src/forms');
const SG = require('../src/sintomas');

async function boot() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-sint-'));
  const a = createApp({ env: { APP_KEY: 'ab'.repeat(32), DATA_DIR: dir, QUIET: '1' } });
  await new Promise(r => a.server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + a.server.address().port;
  const call = async (m, p, b, ck) => {
    const r = await fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', ...(ck ? { Cookie: ck } : {}) }, body: b ? JSON.stringify(b) : undefined });
    const sc = r.headers.getSetCookie();
    return { status: r.status, d: await r.json().catch(() => ({})), cookie: sc.length ? sc.map(x => x.split(';')[0]).join('; ') : null };
  };
  const patient = async email => {
    await call('POST', '/api/auth/patient/request', { email });
    const code = a.mail.outbox.at(-1).text.match(/\d{6}/)[0];
    return (await call('POST', '/api/auth/patient/verify', { email, code })).cookie;
  };
  const pw = 'una-clave-larga-y-segura-1', email = 'equipo@metavyx.co';
  await addUser(a.db, { role: 'equipo', email, password: pw });
  const l = await call('POST', '/api/auth/team/login', { email, password: pw });
  const team = (await call('POST', '/api/auth/team/totp', { pending: l.d.pending, code: S.totp(l.d.secret) })).cookie;
  await addUser(a.db, { role: 'asesor', email: 'coach@metavyx.co', password: pw });
  const l2 = await call('POST', '/api/auth/team/login', { email: 'coach@metavyx.co', password: pw });
  const coach = (await call('POST', '/api/auth/team/totp', { pending: l2.d.pending, code: S.totp(l2.d.secret) })).cookie;
  const ok = (c, step, data, acc) => call('POST', '/api/onboarding/save', { step, data, accept: acc }, c);
  async function ingreso(c, name) {
    await ok(c, 0, {}, ['datos']); await ok(c, 1, {}, ['inf']);
    await ok(c, 2, { nombre: name, doc: '1.098.000.000', cel: '3001112233', n_mail: true, nac: '1990-05-01' }, ['notif', 'coach']);
    await ok(c, 3, { peso: 76.2, talla: 165, med: 'tirz' }, []); await ok(c, 4, {}, []); await ok(c, 5, { nivel: 'bajo' }, []);
    return ok(c, 6, {}, ['alerta', 'pago', 'inicio']);
  }
  async function activar(c, name) {
    await ingreso(c, name);
    const id = (await call('GET', '/api/patients', null, team)).d.patients.find(p => p.name === name).id;
    await call('POST', `/api/patients/${id}/plan`, { kind: 'medico', data: { foco: 'Adherencia' } }, team);
    await call('POST', `/api/patients/${id}/plan`, { kind: 'coach', data: { texto: 'Fuerza 3 veces por semana' } }, coach);
    await call('POST', '/api/pay', {}, c);
    const pid = (await call('GET', '/api/payments', null, admin)).d.payments.filter(x => x.status === 'pendiente').at(-1).id;
    await call('POST', `/api/payments/${pid}/approve`, {}, admin);
    return id;
  }
  await addUser(a.db, { role: 'admin', email: 'adm@metavyx.co', password: pw });
  const l3 = await call('POST', '/api/auth/team/login', { email: 'adm@metavyx.co', password: 'una-clave-larga-y-segura-1' });
  const admin = (await call('POST', '/api/auth/team/totp', { pending: l3.d.pending, code: S.totp(l3.d.secret) })).cookie;
  return { a, call, patient, team, admin, ingreso, activar, close: () => { try { a.server.close(); a.db.close(); } catch {} } };
}

test('medicamentos: tirzepatida, semaglutida, retatrutida, ninguno u «Otros…»', async () => {
  const t = await boot();
  const r = await t.call('GET', '/api/legal');
  assert.deepEqual(r.d.form.meds.map(m => m[0]), ['tirz', 'sema', 'reta', 'ninguno', 'otros']);
  assert.ok(r.d.form.meds_all.some(m => m[0] === 'lira'), 'las fichas antiguas se siguen leyendo');
  assert.deepEqual(F.STEPS[3].need({ med: 'reta' }), ['lim'], 'la retatrutida conserva el consentimiento de limitación');
  assert.deepEqual(F.STEPS[3].need({ med: 'tirz' }), []);
  t.close();
});

test('aplicación: valida y guarda', async () => {
  const t = await boot();
  const c = await t.patient('apl@ejemplo.test'); await t.activar(c, 'Ana Aplica');
  const buena = { med: 'sema', dosis: 0.5, lugar: 'abd_izq', dolor: 2, nota: 'Sin novedad' };
  assert.equal((await t.call('POST', '/api/aplicacion', buena, c)).status, 200);
  for (const mal of [{ med: 'lira' }, { dosis: 99 }, { dosis: 'x' }, { lugar: 'cabeza' }, { dolor: 11 }, { dolor: 1.5 }, { fecha: Date.now() + 864e5 }, { fecha: Date.now() - 40 * 864e5 }]) {
    assert.equal((await t.call('POST', '/api/aplicacion', { ...buena, ...mal }, c)).status, 400, JSON.stringify(mal));
  }
  const logs = (await t.call('GET', '/api/logs', null, c)).d.logs;
  assert.equal(logs.filter(l => l.tipo === 'aplicacion').length, 1);
  t.close();
});

test('síntomas: recomendación automática, "Otros" va al equipo y el seguimiento avisa si persiste', async () => {
  const t = await boot();
  const c = await t.patient('sin@ejemplo.test'); await t.activar(c, 'Sara Síntomas');
  const guiaMed = await t.call('GET', '/api/sintomas', null, c);
  assert.deepEqual(guiaMed.d.tipos.map(x => x.id), SG.SINT.map(x => x.id));
  assert.equal(guiaMed.d.tipos.at(-1).nombre, 'Otros');
  // síntoma común: devuelve la guía y NO alerta al equipo
  const antes = (await t.call('GET', '/api/alerts', null, t.team)).d.alerts.length;
  const n = await t.call('POST', '/api/sintoma', { tipos: ['nauseas', 'mareo'] }, c);
  assert.equal(n.status, 200); assert.equal(n.d.alarma, false);
  assert.deepEqual(n.d.guia.map(g => g.id), ['nauseas', 'mareo']);
  assert.ok(n.d.guia[0].hacer.length && n.d.guia[0].explica && n.d.guia[0].consulta.length);
  assert.equal((await t.call('GET', '/api/alerts', null, t.team)).d.alerts.length, antes);
  // "Otros" exige texto y avisa al equipo
  assert.equal((await t.call('POST', '/api/sintoma', { tipos: ['otros'] }, c)).status, 400);
  const o = await t.call('POST', '/api/sintoma', { tipos: ['otros'], otro: 'Me arde la garganta' }, c);
  assert.equal(o.status, 200); assert.equal(o.d.otros, true); assert.deepEqual(o.d.guia, []);
  let al = (await t.call('GET', '/api/alerts', null, t.team)).d.alerts;
  assert.ok(al.some(x => x.kind === 'sintomas' && /garganta/.test(x.text)));
  // seguimiento: "mejoré" no alerta; "sigue igual" sí; no se puede repetir
  assert.equal((await t.call('POST', `/api/sintoma/${n.d.id}/seguimiento`, { estado: 'persiste' }, c)).status, 200);
  al = (await t.call('GET', '/api/alerts', null, t.team)).d.alerts;
  assert.ok(al.some(x => x.kind === 'sintomas' && /Sigue con síntomas/.test(x.text) && /Náuseas/.test(x.text)));
  assert.equal((await t.call('POST', `/api/sintoma/${n.d.id}/seguimiento`, { estado: 'mejoro' }, c)).status, 400);
  const m = await t.call('POST', '/api/sintoma', { tipos: ['cabeza'] }, c);
  const cuenta = (await t.call('GET', '/api/alerts', null, t.team)).d.alerts.length;
  assert.equal((await t.call('POST', `/api/sintoma/${m.d.id}/seguimiento`, { estado: 'mejoro' }, c)).status, 200);
  assert.equal((await t.call('GET', '/api/alerts', null, t.team)).d.alerts.length, cuenta);
  // otro paciente no puede tocar este registro
  const c2 = await t.patient('otra@ejemplo.test'); await t.activar(c2, 'Otra Persona');
  const x = await t.call('POST', '/api/sintoma', { tipos: ['diarrea'] }, c);
  assert.equal((await t.call('POST', `/api/sintoma/${x.d.id}/seguimiento`, { estado: 'mejoro' }, c2)).status, 404);
  t.close();
});

test('señal de alarma: alerta prioritaria al equipo y datos inválidos se rechazan', async () => {
  const t = await boot();
  const c = await t.patient('alarma@ejemplo.test'); await t.activar(c, 'Alma Alarma');
  const r = await t.call('POST', '/api/sintoma', { alarma: [1], tipos: ['nauseas'] }, c);
  assert.equal(r.status, 200); assert.equal(r.d.alarma, true); assert.equal(r.d.estado, 'alarma');
  const al = (await t.call('GET', '/api/alerts', null, t.team)).d.alerts;
  assert.ok(al.some(x => x.kind === 'alarma' && /SEÑAL DE ALARMA/.test(x.text) && /Vómito persistente/.test(x.text)));
  assert.equal((await t.call('POST', `/api/sintoma/${r.d.id}/seguimiento`, { estado: 'mejoro' }, c)).status, 400, 'la alarma no se cierra sola');
  for (const mal of [{}, { tipos: ['inventado'] }, { alarma: [99] }, { alarma: ['x'] }]) {
    assert.equal((await t.call('POST', '/api/sintoma', mal, c)).status, 400, JSON.stringify(mal));
  }
  t.close();
});

test('contacto con la médica: sale de los ajustes y no es público', async () => {
  const t = await boot();
  const c = await t.patient('wa@ejemplo.test'); await t.activar(c, 'Wanda Whats');
  const pub = await t.call('GET', '/api/legal');
  assert.ok(!JSON.stringify(pub.d).includes('medico_wa'));
  const st = (await t.call('GET', '/api/settings', null, t.admin)).d;
  const guardar = await t.call('POST', '/api/settings', { tarifa: st.tarifa, correo: st.correo, canales: st.canales, cuenta: st.cuenta, medico_nom: 'Dra. Prueba', medico_wa: '+57 300 555 1234' }, t.admin);
  assert.equal(guardar.status, 200);
  const g = (await t.call('GET', '/api/sintomas', null, c)).d;
  assert.deepEqual(g.medico, { wa: '573005551234', nom: 'Dra. Prueba' });
  assert.equal((await t.call('POST', '/api/settings', { tarifa: st.tarifa, correo: st.correo, canales: st.canales, cuenta: st.cuenta, medico_wa: '123' }, t.admin)).status, 400);
  t.close();
});

test('sin plan activo no se registra (pero la guía de urgencias siempre está en pantalla)', async () => {
  const t = await boot();
  const c = await t.patient('inactivo@ejemplo.test'); await t.ingreso(c, 'Ines Inactiva');
  const r = await t.call('POST', '/api/sintoma', { alarma: [0] }, c);
  assert.equal(r.status, 403); assert.match(r.d.error, /urgencias/i);
  assert.equal((await t.call('POST', '/api/aplicacion', { med: 'tirz', dosis: 2.5, lugar: 'abd_der' }, c)).status, 403);
  assert.match(SG.URGENCIAS, /urgencias/i);
  t.close();
});

test('«Otros…»: la persona escribe su medicamento, es obligatorio y se avisa al equipo', () => {
  const c = F.clean(3, { peso: 80, talla: 170, med: 'otros', med_otro: '  Liraglutida 1,2 mg  ' });
  assert.equal(c.error, undefined); assert.equal(c.data.med_otro, 'Liraglutida 1,2 mg');
  assert.ok(F.STEPS[3].extra({ med: 'otros', med_otro: '  ' }), 'sin nombre no avanza');
  assert.ok(!F.STEPS[3].extra({ med: 'otros', med_otro: 'Liraglutida' }));
  assert.equal(F.clean(3, { peso: 80, talla: 170, med: 'tirz', med_otro: 'x' }).data.med_otro, '', 'se limpia si cambia de medicamento');
  assert.ok(F.flags({ med: 'otros', med_otro: 'Liraglutida' }).some(x => x.includes('Liraglutida')));
  assert.ok(F.cleanAplicacion({ med: 'otros', dosis: 1, lugar: 'abd_izq' }, Date.now()).error, 'no se registran aplicaciones de «otros»');
});

test('guía de la doctora: contenido aprobado y síntomas nuevos', async () => {
  assert.equal(SG.APROBADA, true);
  for (const id of ['nauseas', 'vomito', 'diarrea', 'estrenimiento', 'agriera', 'cabeza', 'mareo', 'cansancio', 'piel', 'cabello']) assert.ok(SG.byId[id], id);
  assert.deepEqual(SG.GUIA.map(g => g.id), ['que_hace', 'comer', 'musculos', 'urgencias', 'cita', 'medico']);
  assert.equal(SG.GUIA.find(g => g.id === 'urgencias').items.length, 5);
  const t = await boot(); const c = await t.patient('guia@x.co');
  const r = await t.call('GET', '/api/sintomas', null, c);
  assert.equal(r.d.guia.length, 6); t.close();
});
