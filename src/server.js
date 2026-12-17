'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
try { process.loadEnvFile(path.join(__dirname, '..', '.env')); } catch {} // lee el archivo .env si existe
const PUSH = require('./push'), BK = require('./backup'), PAG = require('./pagos'), RUT = require('./rutinas');
const S = require('./security'), { open, addUser } = require('./db'), { makeMailer } = require('./mailer');
const L = require('./legal'), F = require('./forms'), { slaState } = require('./dates');
const SG = require('./sintomas');
const PRO = ['equipo', 'asesor'];           // profesionales: Doctora (equipo) y Entrenador (asesor)
const GZ = new Map(); // caché de estáticos comprimidos
const TEAMR = ['equipo', 'asesor', 'admin']; // quienes pueden entrar a la zona del equipo
const MED = ['equipo'];  // la Doctora: seguimiento clínico, alertas y notas
const ADM = ['admin'];   // Administrativa: pagos, descuentos, ajustes, actividad, respaldos y cuentas
const ALR = ['equipo', 'admin']; // alertas: la Doctora ve todas; la Administrativa solo las de pagos y plazos
const ADMIN_KINDS = ['pago_inconsistente', 'plazo', 'reembolso', 'plan_pendiente', 'desbloqueo'];
const ENT = ['asesor'];  // el Entrenador: perfil de entrenamiento, rutina y cardio
const ENT_DATA = ['nombre', 'peso', 'talla', 'cint', 'med', 'nivel', 'objg', 'edad', 'tiempo', 'veces', 'dur', 'energia', 'lugar', 'dias', 'sueno', 'horas', 'pat', 'comidas', 'supl', 'suplq', 'psi', 'ocup', 'tr_at', 'tr_req', 'obj'];

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const TEAM = { idle: 2 * 3600e3, abs: 12 * 3600e3 }, PAT = { idle: 7 * 864e5, abs: 30 * 864e5 };
const now = () => Date.now();
const normEmail = e => { e = String(e || '').trim().toLowerCase(); return /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e) ? e : ''; };

const addCookie = (res, c) => { const p = res.getHeader('Set-Cookie'); res.setHeader('Set-Cookie', p ? [].concat(p, c) : c); };

function createApp(o = {}) {
  const env = { ...process.env, ...o.env };
  if (!/^[0-9a-f]{64}$/i.test(env.APP_KEY || '')) throw new Error('Falta APP_KEY (64 caracteres hexadecimales). Genera una con: node scripts/gen-key.js');
  process.env.APP_KEY = env.APP_KEY;
  const dataDir = env.DATA_DIR || './data', db = open(dataDir), mail = makeMailer(env);
  const filesDir = path.join(dataDir, 'files'); fs.mkdirSync(filesDir, { recursive: true, mode: 0o700 });
  const pagos = PAG.config(env);
  const secure = env.COOKIE_SECURE === '1', trustProxy = env.TRUST_PROXY === '1';
  const pub = path.join(__dirname, '..', 'public');
  const lim = new Map();
  const hit = (k, max, ms) => { const t = now(), e = lim.get(k); if (!e || e.r < t) { lim.set(k, { n: 1, r: t + ms }); return true; } return ++e.n <= max; };
  const get = (s, ...a) => db.prepare(s).get(...a), run = (s, ...a) => db.prepare(s).run(...a), all = (s, ...a) => db.prepare(s).all(...a);
  const audit = (actor, action, target, ip, detail) => run('insert into audit(ts,actor,action,target,ip,detail) values(?,?,?,?,?,?)', now(), actor || null, action, target || null, ip || null, detail ? JSON.stringify(detail) : null);
  // WhatsApp: solo dígitos; un celular colombiano de 10 dígitos (empieza por 3) se guarda con el indicativo 57
  const waNorm = v => { let n = String(v || '').replace(/\D/g, '').replace(/^00/, ''); if (n.length === 10 && n[0] === '3') n = '57' + n; return n.slice(0, 15); };
  const settings = () => { const o = {}; for (const r of all("select * from settings where key<>'vapid'")) { try { o[r.key] = JSON.parse(r.value); } catch { o[r.key] = r.value; } } o.tarifa = Number(o.tarifa); return o; };
  const profileOf = uid => { const r = get('select * from profiles where user_id=?', uid); return r ? { ...r, data: JSON.parse(S.open(r.data)) } : null; };
  const saveProfile = (uid, step, data, done) => {
    const n = now(), r = get('select * from profiles where user_id=?', uid);
    if (!r) run('insert into profiles(user_id,step,data,completed_at,created_at,updated_at) values(?,?,?,?,?,?)', uid, step, S.seal(JSON.stringify(data)), done ? n : null, n, n);
    else run('update profiles set step=?,data=?,completed_at=coalesce(completed_at,?),updated_at=? where user_id=?', step, S.seal(JSON.stringify(data)), done ? n : null, n, uid);
  };
  const planOf = (uid, kind) => { const r = get('select p.id,p.data,p.ts,p.author,case when length(u.name)=0 then u.email else u.name end an from plans p join users u on u.id=p.author where p.user_id=? and p.kind=? order by p.id desc limit 1', uid, kind); return r ? { v: r.id, ts: r.ts, by: r.an || 'Equipo', data: JSON.parse(S.open(r.data)) } : null; };
  const logsOf = (uid, n = 200) => all('select id,data,ts from logs where user_id=? order by id desc limit ?', uid, n).map(r => ({ id: r.id, ts: r.ts, ...JSON.parse(S.open(r.data)) }));
  const regGuard = (res, s, key) => { // reglas comunes para registrar datos de seguimiento (aplicación, síntomas)
    const pr = profileOf(s.user_id); if (!pr || !pr.completed_at) { json(res, 400, { error: 'Primero termina tu ingreso' }); return true; }
    if (statusOf(s.user_id).state !== 'activo') { json(res, 403, { error: 'Tu plan no está activo. Renueva tu mensualidad para registrar nuevos datos. Si es una urgencia, acude a urgencias.' }); return true; }
    if (!hit(key + ':' + s.user_id, 20, 864e5)) { json(res, 429, { error: 'Ya enviaste varios registros hoy. Si es urgente, contacta a tu médica o acude a urgencias.' }); return true; }
    return false;
  };
  const addAlert = (uid, kind, text) => {
    const r = run('insert into alerts(user_id,kind,text,ts) values(?,?,?,?)', uid, kind, S.seal(text), now());
    const subj = { sintomas: 'Metavyx: un paciente reportó síntomas', ingreso: 'Metavyx: nuevo ingreso completo', desbloqueo: 'Metavyx: un paciente desbloqueó su siguiente nivel', alarma: 'Metavyx: SEÑAL DE ALARMA reportada por un paciente', perfil: 'Metavyx: un paciente completó su perfil de entrenamiento' }[kind];
    if (subj) notify(null, 'alerta_' + kind, String(r.lastInsertRowid), subj, 'Revisa la pestaña Alertas de la plataforma.'); // aviso por correo y al celular; sin detalles de salud
    return r;
  };
  const noteThreads = (uid, onlyIndication) => { // agrupa por hilo: cada modificación es una versión nueva
    const rows = all('select n.*,case when length(u.name)=0 then u.email else u.name end an from notes n join users u on u.id=n.author where n.user_id=? order by n.id desc', uid), th = new Map();
    for (const r of rows) { const k = r.thread || r.id; if (!th.has(k)) th.set(k, { thread: k, indication: !!r.indication, versions: [] }); th.get(k).versions.push({ id: r.id, ts: r.ts, by: r.an, text: S.open(r.text) }); }
    return [...th.values()].filter(t => !onlyIndication || t.indication).sort((a, b) => b.versions[0].id - a.versions[0].id);
  };
  const filesOf = (uid, secs) => all(`select f.id,f.sec,f.name,f.mime,f.size,f.ts,case when length(u.name)=0 then u.email else u.name end an from files f join users u on u.id=f.author where f.user_id=? and f.deleted_at is null and f.sec in (${secs.map(() => '?').join(',')}) order by f.id desc`, uid, ...secs).map(f => ({ id: f.id, sec: f.sec, name: f.name, mime: f.mime, size: f.size, ts: f.ts, by: f.an }));

  // ===== Pagos, vigencia y activación =====
  const DAY = 864e5, PERIOD = 30 * DAY, MONTHS = [1, 2, 3, 6];
  const dstr = t => new Date(t).toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long', year: 'numeric' });
  const periodsOf = uid => all('select * from periods where user_id=? order by id', uid);
  function creditsOf(uid) { // meses prepagados ya aprobados y aún sin desbloquear (el primero se activa como siempre)
    return all("select p.id, p.months - (select count(*) from periods x where x.payment_id=p.id) rest from payments p where p.user_id=? and p.status='aprobado' and p.refund_at is null and p.months>1 and exists (select 1 from periods x where x.payment_id=p.id) order by p.id", uid).filter(r => r.rest > 0);
  }
  function statusOf(uid) {
    const n = now(), ps = periodsOf(uid), pays = all('select * from payments where user_id=? order by id desc', uid);
    const cur = ps.find(p => p.start_at <= n && n < p.end_at), last = ps[ps.length - 1];
    const pending = pays.find(p => p.status === 'pendiente'), unact = pays.filter(p => p.status === 'aprobado' && !ps.some(x => x.payment_id === p.id)), prep = unact.find(p => !p.refund_at), refund = unact.find(p => p.refund_at);
    const started = ps.filter(p => p.start_at <= n), endAt = ps.length ? Math.max(...ps.map(p => p.end_at)) : null;
    const credits = creditsOf(uid).reduce((a, r) => a + r.rest, 0);
    const state = cur ? 'activo' : refund ? 'reembolso' : prep ? 'preparacion' : pending ? 'pendiente' : ps.length ? 'vencido' : 'sin_pago';
    return { state, level: started.length ? started[started.length - 1].level : 0, next_level: (last ? last.level : 0) + 1, start: cur ? cur.start_at : last ? last.start_at : null, end: endAt,
      days_left: endAt ? Math.ceil((endAt - n) / DAY) : null, sla: prep && prep.decided_at ? slaState(prep.decided_at, n) : null, pending: !!pending, preparing: !!prep, refund: !!refund, access: ps.length > 0,
      credits, can_unlock: credits > 0 && !pending && ((state === 'activo' && endAt && Math.ceil((endAt - n) / DAY) <= 10) || state === 'vencido') };
  }
  function discountRow(email, onlyFirst) { return get('select * from discounts where email=? and revoked_at is null', email); }
  function priceFor(uid, nextLevel) { // precio de lista y precio final con el descuento pactado para este correo
    const base = settings().tarifa, u = get('select email from users where id=?', uid), d = u && discountRow(u.email);
    if (!d || (d.months && nextLevel > d.months)) return { list: base, final: base, discount: null };
    if (d.kind === 'precio') return { list: d.value, final: d.value, discount: { id: d.id, kind: 'precio', value: d.value, months: d.months || 0 } }; // precio especial pactado (puede ser mayor o menor que la tarifa)
    const off = d.kind === 'pct' ? Math.round(base * d.value / 100) : d.value;
    return { list: base, final: Math.max(1000, base - off), discount: { id: d.id, kind: d.kind, value: d.value, months: d.months || 0 } };
  }
  function priceMonths(uid, next, n) { // n mensualidades seguidas, cada una con su descuento si le corresponde
    let list = 0, final = 0, discount = null;
    for (let i = 0; i < n; i++) { const p = priceFor(uid, next + i); list += p.list; final += p.final; if (!discount && p.discount) discount = p.discount; }
    return { months: n, list, final, discount };
  }
  function canPay(uid, st) {
    const pr = profileOf(uid); if (!pr || !pr.completed_at) return 'Primero termina tu ingreso';
    if (st.pending) return 'Ya tienes un pago pendiente de aprobación';
    if (st.refund) return 'Tienes una devolución en trámite';
    if (st.preparing) return 'Tu pago ya fue aprobado; estamos preparando tu plan';
    if (st.credits > 0) return `Tienes ${st.credits} ${st.credits === 1 ? 'mes prepagado' : 'meses prepagados'}. No necesitas pagar de nuevo: cuando falten 10 días o menos para que venza tu plan, desbloquea tu siguiente nivel desde Mi plan.`;
    if (st.state === 'activo' && st.days_left > 10) return 'Podrás renovar cuando falten 10 días o menos para que venza tu plan';
    return true;
  }
  // --- notificaciones push: sin detalles de salud en el mensaje (se ven en la pantalla bloqueada) ---
  function vapid() {
    const r = get("select value from settings where key='vapid'");
    if (r) return JSON.parse(S.open(r.value));
    const v = PUSH.genVapid(); run("insert into settings(key,value) values('vapid',?)", S.seal(JSON.stringify(v))); return v;
  }
  function pushTo(uid, msg) { // uid null = todo el equipo. Mejor esfuerzo: nunca rompe la operación ni espera a la red.
    try {
      const subs = uid ? all('select * from push_subs where user_id=?', uid) : all("select p.* from push_subs p join users u on u.id=p.user_id where u.role in ('equipo','asesor','admin')");
      if (!subs.length) return; const v = vapid(), subject = 'mailto:' + (settings().correo || 'hola@metavyx.co');
      for (const x of subs) {
        PUSH.send({ endpoint: x.endpoint, p256dh: S.open(x.p256dh), auth: S.open(x.auth) }, msg, v, subject).then(st => {
          if (st === 404 || st === 410) run('delete from push_subs where id=?', x.id);
          else if (st >= 400) { run('update push_subs set fails=fails+1 where id=?', x.id); run('delete from push_subs where id=? and fails>=5', x.id); }
          else run('update push_subs set fails=0 where id=? and fails>0', x.id);
        }).catch(() => { run('update push_subs set fails=fails+1 where id=?', x.id); run('delete from push_subs where id=? and fails>=5', x.id); });
      }
    } catch (e) { console.error('Push:', e.message); }
  }
  async function notify(uid, kind, key, subject, text) { // aviso por correo; mejor esfuerzo, nunca rompe la operación
    try {
      const to = uid ? (get('select email from users where id=?', uid) || {}).email : settings().correo; if (!to) return false;
      pushTo(uid, { title: subject, body: 'Abre Metavyx para ver los detalles.', url: '/app', tag: kind });
      const r = run('insert or ignore into notices(user_id,kind,key,to_addr,subject,ts) values(?,?,?,?,?,?)', uid || null, kind, key, to, subject, now());
      if (!r.changes) return false;
      try { await mail.send(to, subject, text); } catch (e) { console.error('Aviso no enviado:', e.message); run('update notices set ok=0 where id=?', r.lastInsertRowid); }
      return true;
    } catch (e) { console.error('Aviso:', e.message); return false; }
  }
  async function tryActivate(uid) { // pago aprobado + plan de la médica + plan del Personal Coach => se activa solo
    let did = false;
    for (;;) {
      const pay = get("select * from payments where user_id=? and status='aprobado' and refund_at is null and id not in (select payment_id from periods) order by id limit 1", uid); if (!pay) break;
      const ps = periodsOf(uid);
      if (!ps.length && !(planOf(uid, 'medico') && planOf(uid, 'coach'))) break; // la primera vez, esperan los dos planes
      const n = now(), start = Math.max(n, ps.length ? ps[ps.length - 1].end_at : 0), end = start + PERIOD;
      run('insert into periods(user_id,level,payment_id,start_at,end_at,created_at) values(?,?,?,?,?,?)', uid, pay.level, pay.id, start, end, n);
      audit(null, 'plan_activated', String(uid), null, { level: pay.level, start, end }); did = true;
      run("update alerts set resolved_at=?,resolution=? where user_id=? and kind in ('plan_pendiente','plazo') and resolved_at is null", n, S.seal('Plan activado automáticamente'), uid);
      await notify(uid, 'activado', String(pay.id), 'Tu plan Metavyx está activo', `Tu plan (nivel ${pay.level}) está activo. Vigencia: del ${dstr(start)} al ${dstr(end)}. Ingresa a la plataforma para ver tu plan. No incluye renovación automática.`);
    }
    return did;
  }
  async function settleOnline(pay, approved, tx) { // resultado de un pago en línea: aprueba (y activa si ya están los planes) o rechaza
    const n = now();
    if (!approved) {
      run("update payments set status='rechazado',decided_at=?,reason=?,tx=? where id=? and status='pendiente'", n, 'La pasarela no aprobó el pago', tx, pay.id); audit(null, 'payment_declined_online', String(pay.id), null);
      await notify(pay.user_id, 'pago_rechazado', String(pay.id), 'Tu pago no fue aprobado', 'La pasarela no aprobó tu pago. Puedes intentarlo de nuevo con otro medio desde la plataforma, o pagar por transferencia.'); return false;
    }
    const r = run("update payments set status='aprobado',decided_at=?,tx=? where id=? and status='pendiente'", n, tx, pay.id); if (!r.changes) return false;
    audit(null, 'payment_approved_online', String(pay.id), null, { tx });
    return afterApproval(pay);
  }
  async function afterApproval(pay) { // tras aprobar un pago (el del paciente o el que registra el equipo)
    const activated = await tryActivate(pay.user_id);
    if (!activated) {
      addAlert(pay.user_id, 'plan_pendiente', `Pago ${pay.ref} aprobado: falta el plan de la médica y/o del Personal Coach para activar el plan del paciente. Se activa solo al guardar ambos.`);
      await notify(pay.user_id, 'pago_aprobado', String(pay.id), 'Pago aprobado', 'Tu pago fue aprobado. En 2 a 3 días hábiles recibirás tu información y materiales, y tu plan se activará. Te avisamos por correo.');
    }
    return activated;
  }
  async function runPlazos() { // control del plazo de 2 a 3 días hábiles para preparar el plan
    const n = now();
    for (const pay of all("select p.*,case when length(u.name)=0 then u.email else u.name end pn from payments p join users u on u.id=p.user_id where p.status='aprobado' and p.refund_at is null and p.decided_at is not null and p.id not in (select payment_id from periods)")) {
      const sla = slaState(pay.decided_at, n); if (sla.state === 'ok') continue;
      const lim = dstr(sla.deadline);
      if (sla.state === 'por_vencer') {
        if (await notify(null, 'plazo_por_vencer', String(pay.id), 'Metavyx: plan por activar, el plazo se acaba', `El pago ${pay.ref} de ${pay.pn} fue aprobado y el plan aún no está activo. Plazo de entrega: hasta el ${lim}. Faltan los planes de la médica y/o del Personal Coach.`))
          addAlert(pay.user_id, 'plazo', `Plazo por vencer: el pago ${pay.ref} está aprobado y el plan aún no se activa. Entregar a más tardar el ${lim} (faltan los planes de la médica y/o del Personal Coach).`);
      } else if (await notify(null, 'plazo_vencido', String(pay.id), 'URGENTE Metavyx: plazo de entrega vencido', `El plazo de 2 a 3 días hábiles para activar el plan de ${pay.pn} (pago ${pay.ref}) venció el ${lim}. Actívalo cuanto antes guardando los planes pendientes.`)) {
        addAlert(pay.user_id, 'plazo', `URGENTE: venció el plazo de entrega (${lim}) y el plan del pago ${pay.ref} sigue sin activarse. Se informó al paciente.`);
        await notify(pay.user_id, 'plazo_vencido_pac', String(pay.id), 'Estamos retrasados con tu plan', `Aún no hemos entregado tu plan dentro del plazo informado (2 a 3 días hábiles). Lo sentimos: lo estamos terminando y te avisamos apenas esté activo. Tus 30 días de acompañamiento empiezan solo cuando se active. Si prefieres cancelar y recibir la devolución del 100 %, puedes pedirla desde la pestaña Pagos o escribirnos.`);
      }
    }
  }
  async function runReminders() {
    const n = now(); await runPlazos();
    for (const u of all("select id from users where role='paciente' and active=1")) {
      const ps = periodsOf(u.id); if (!ps.length) continue;
      const last = ps[ps.length - 1], left = last.end_at - n;
      if (left > 0 && left <= 5 * DAY) await notify(u.id, 'por_vencer', String(last.id), 'Tu plan Metavyx está por vencer', `Tu plan vence el ${dstr(last.end_at)}. Para continuar, ingresa a la plataforma y renueva tu mensualidad. No hay cobros automáticos.`);
      if (left <= 0) await notify(u.id, 'vencido', String(last.id), 'Tu plan Metavyx venció', `Tu plan venció el ${dstr(last.end_at)}. Conservas acceso de solo lectura a tu historial. Para continuar, renueva tu mensualidad en la plataforma.`);
    }
  }
  // Recordatorios del día (hora de Colombia, UTC-5, sin cambio de hora). Solo avisos push, sin datos de salud; una vez por día y tipo.
  async function runRecordatorios() {
    const loc = new Date(now() - 5 * 36e5), hh = loc.getUTCHours(), wd = loc.getUTCDay(), dayKey = loc.toISOString().slice(0, 10);
    for (const u of all("select u.id from users u where u.role='paciente' and u.active=1 and exists (select 1 from push_subs p where p.user_id=u.id)")) {
      if (statusOf(u.id).state !== 'activo') continue;
      const pr = profileOf(u.id); if (!pr || !pr.completed_at) continue;
      const r = F.recDe(pr.data), once = kind => run('insert or ignore into notices(user_id,kind,key,to_addr,subject,ts) values(?,?,?,?,?,?)', u.id, kind, dayKey, 'push', kind, now()).changes > 0;
      const due = h => h !== 'no' && hh >= Number(h) && hh <= Number(h) + 2; // margen por si el servidor estuvo apagado un rato
      if (due(r.ent) && r.dias.includes(wd) && once('rec_entreno')) pushTo(u.id, { title: 'Hoy toca entrenar', body: 'Tu rutina te espera. Cumple tu sesión de hoy: la constancia es lo que da resultados.', url: '/app', tag: 'rec_entreno' });
      if (due(r.dia) && once('rec_diario')) pushTo(u.id, { title: 'Tu registro de hoy', body: 'Tómate un minuto para registrar cómo vas.', url: '/app', tag: 'rec_diario' });
    }
  }
  const consentsOf = uid => all('select kind,version,title,ts from consents where user_id=? order by id', uid);
  const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
  const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim().split('=')).filter(a => a[0]).map(a => [a[0], decodeURIComponent(a.slice(1).join('='))]));
  const rawBody = (req, max) => new Promise((res, rej) => { const ch = []; let n = 0; req.on('data', c => { n += c.length; if (n > max) { rej(Object.assign(new Error('grande'), { code: 413 })); req.destroy(); } else ch.push(c); }); req.on('end', () => res(Buffer.concat(ch))); req.on('error', rej); });
  const body = req => new Promise((res, rej) => { let d = '', n = 0; req.on('data', c => { n += c.length; if (n > 65536) { rej(Object.assign(new Error('grande'), { code: 413 })); req.destroy(); } else d += c; }); req.on('end', () => { try { res(d ? JSON.parse(d) : {}); } catch { rej(Object.assign(new Error('json'), { code: 400 })); } }); });

  function startSession(u, ip, res) {
    const t = S.rnd(), cfg = u.role === 'paciente' ? PAT : TEAM, n = now();
    run('insert into sessions(id,user_id,role,created,last,expires,ip) values(?,?,?,?,?,?,?)', S.sha(t), u.id, u.role, n, n, n + cfg.abs, ip);
    addCookie(res, `mvx=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${Math.floor(cfg.abs / 1e3)}${secure ? '; Secure' : ''}`);
  }
  function session(req) {
    const t = cookies(req).mvx; if (!t) return null;
    const s = get('select s.*,u.email,u.name,u.must_change,u.active from sessions s join users u on u.id=s.user_id where s.id=?', S.sha(t));
    if (!s || !s.active) return null;
    const cfg = s.role === 'paciente' ? PAT : TEAM, n = now();
    if (s.expires < n || s.last + cfg.idle < n) { run('delete from sessions where id=?', s.id); return null; }
    run('update sessions set last=? where id=?', n, s.id); return s;
  }
  // exige sesión (y rol); si la cuenta debe cambiar su contraseña, solo permite hacerlo
  // Contraseña de paciente: fácil de recordar, pero no adivinable (largo 8+, sin las más comunes ni datos propios)
  const COMUN = new Set(['12345678', '123456789', '1234567890', '123456', 'password', 'contrasena', 'contraseña', 'qwertyui', 'qwerty', 'abc12345', 'abcd1234', 'iloveyou', 'metavyx', 'colombia', 'admin', 'clave', 'bienvenido', 'minombre', 'futbol', 'te amo', 'teamo', '11111111', '00000000', 'dragon', 'monkey', 'letmein', 'welcome']);
  const weakPw = (pw, { email = '', nombre = '', doc = '' } = {}) => {
    const x = pw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), base = x.replace(/[\d\s._-]+$/g, '');
    if (pw.length < 8) return 'Usa al menos 8 caracteres. Por ejemplo, dos o tres palabras que recuerdes, como el nombre de tu mascota y tu barrio.';
    if (pw.length > 128) return 'La contraseña es demasiado larga.';
    if (COMUN.has(x) || COMUN.has(base) || /^(.)\1+$/.test(x) || '0123456789'.includes(x) || '9876543210'.includes(x)) return 'Esa contraseña es muy fácil de adivinar. Prueba con dos o tres palabras que recuerdes.';
    const loc = String(email).split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, ''), dn = String(doc).replace(/\D/g, '');
    if ((loc.length >= 4 && x.replace(/[^a-z0-9]/g, '').includes(loc)) || (dn.length >= 5 && x.includes(dn))) return 'No uses tu correo ni tu documento en la contraseña. Prueba con algo que solo tú recuerdes.';
    for (const t of String(nombre).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/)) if (t.length >= 4 && base === t) return 'No uses solo tu nombre. Agrégale algo que solo tú recuerdes.';
    return null;
  };
  function need(req, res, roles, allowMust) {
    const s = session(req);
    if (!s) { json(res, 401, { error: 'Inicia sesión' }); return null; }
    if (s.must_change && !allowMust) { json(res, 403, { error: 'must_change' }); return null; }
    if (roles && !roles.includes(s.role)) { json(res, 403, { error: 'Sin permiso' }); return null; }
    return s;
  }

  async function api(req, res, p, ip) {
    const m = req.method;
    if (m === 'POST' && p === '/api/files') { // carga de archivo: el contenido va en el cuerpo; los datos en cabeceras
      const s = need(req, res, null); if (!s) return;
      const team = PRO.includes(s.role), sec = String(req.headers['x-sec'] || '');
      const uid = team ? Number(req.headers['x-patient']) : s.user_id;
      if (!(team ? F.FILE_SECS.team : F.FILE_SECS.paciente).includes(sec) || (team && (s.role === 'asesor') !== (sec === 'coach'))) return json(res, 403, { error: 'Sin permiso' });
      if (!get("select 1 x from users where id=? and role='paciente'", uid)) return json(res, 404, { error: 'Paciente no encontrado' });
      if (!hit('up:' + s.user_id, 40, 36e5)) return json(res, 429, { error: 'Demasiadas cargas seguidas. Espera un momento.' });
      if (get('select count(*) n from files where user_id=? and deleted_at is null', uid).n >= 200) return json(res, 400, { error: 'Se alcanzó el máximo de archivos para este paciente' });
      let name; try { name = decodeURIComponent(String(req.headers['x-filename'] || '')); } catch { name = ''; }
      const buf = await rawBody(req, F.MAX_FILE + 1024), c = F.checkFile(name, buf);
      if (c.error) return json(res, 400, { error: c.error });
      const stored = S.rnd(24); fs.writeFileSync(path.join(filesDir, stored), S.sealBuf(buf), { mode: 0o600 });
      const r = run('insert into files(user_id,sec,name,mime,size,sha,stored,author,ts) values(?,?,?,?,?,?,?,?,?)', uid, sec, c.name, c.mime, buf.length, S.sha(buf.toString('latin1')), stored, s.user_id, now());
      audit(s.user_id, 'file_uploaded', String(r.lastInsertRowid), ip, { sec, size: buf.length });
      return json(res, 200, { ok: true, id: Number(r.lastInsertRowid) });
    }
    const b = m === 'POST' ? await body(req) : {};
    if (m === 'POST' && p === '/api/auth/patient/request') {
      const email = normEmail(b.email); if (!email) return json(res, 400, { error: 'Correo no válido' });
      if (!hit('otp:' + ip, 10, 36e5) || !hit('otp:' + email, 3, 6e5)) return json(res, 429, { error: 'Demasiados intentos. Espera unos minutos.' });
      const code = S.otp();
      run('insert or replace into codes(email,code_hash,expires,attempts) values(?,?,?,0)', email, S.sha(code + email), now() + 10 * 60e3);
      await mail.send(email, 'Tu código de acceso a Metavyx', `Tu código es ${code}. Vence en 10 minutos. Si no lo pediste, ignora este mensaje.`);
      audit(null, 'otp_sent', email, ip); return json(res, 200, { ok: true }); // misma respuesta exista o no la cuenta
    }
    if (m === 'POST' && p === '/api/auth/patient/verify') {
      const email = normEmail(b.email), c = get('select * from codes where email=?', email);
      if (!hit('ver:' + ip, 20, 36e5)) return json(res, 429, { error: 'Demasiados intentos.' });
      if (!c || c.expires < now() || c.attempts >= 5) return json(res, 401, { error: 'Código inválido o vencido' });
      if (!S.eq(S.sha(String(b.code || '').trim() + email), c.code_hash)) { run('update codes set attempts=attempts+1 where email=?', email); audit(null, 'otp_fail', email, ip); return json(res, 401, { error: 'Código inválido o vencido' }); }
      run('delete from codes where email=?', email);
      let u = get('select * from users where email=?', email);
      if (!u) { run('insert into users(role,email,created_at) values(?,?,?)', 'paciente', email, now()); u = get('select * from users where email=?', email); audit(u.id, 'patient_created', email, ip); }
      if (u.role !== 'paciente' || !u.active) return json(res, 401, { error: 'Código inválido o vencido' });
      startSession(u, ip, res); audit(u.id, 'login_ok', email, ip); return json(res, 200, { ok: true, user: { role: u.role, email }, has_password: !!u.pw_hash });
    }
    if (m === 'POST' && p === '/api/auth/patient/register') { // cuenta nueva: solo correo y contraseña (si el correo ya existe, se entra o se recupera con código)
      const email = normEmail(b.email); if (!email) return json(res, 400, { error: 'Correo no válido' });
      if (!hit('reg:' + ip, 10, 36e5)) return json(res, 429, { error: 'Demasiados intentos. Espera unos minutos.' });
      const bad = weakPw(String(b.password || ''), { email }); if (bad) return json(res, 400, { error: bad });
      if (get('select 1 x from users where email=?', email)) return json(res, 409, { error: 'Ese correo ya tiene cuenta. Entra con tu contraseña o usa «Olvidé mi contraseña».' });
      run('insert into users(role,email,pw_hash,created_at) values(?,?,?,?)', 'paciente', email, await S.hashPw(String(b.password)), now());
      const u = get('select * from users where email=?', email); audit(u.id, 'patient_created', email, ip, { clave: true });
      startSession(u, ip, res); audit(u.id, 'login_ok', email, ip, { clave: true });
      return json(res, 200, { ok: true, user: { role: u.role, email } });
    }
    if (m === 'POST' && p === '/api/auth/patient/login') { // entrar con correo y contraseña (la que el paciente creó tras su primer código)
      const email = normEmail(b.email);
      if (!hit('pl:' + ip, 20, 6e5)) return json(res, 429, { error: 'Demasiados intentos. Espera unos minutos.' });
      const u = get("select * from users where email=? and role='paciente'", email), locked = u && u.locked_until > now();
      const ok = await S.verifyPw(String(b.password || ''), u && u.pw_hash ? u.pw_hash : S.DUMMY) && u && u.pw_hash && u.active && !locked;
      if (!ok) {
        if (u && !locked) { const f = u.failed + 1; run('update users set failed=?,locked_until=? where id=?', f >= 5 ? 0 : f, f >= 5 ? now() + 15 * 60e3 : u.locked_until, u.id); }
        audit(u && u.id, 'login_fail', email, ip, locked ? { locked: true } : undefined);
        return json(res, 401, { error: 'Correo o contraseña incorrectos, o cuenta bloqueada unos minutos. Si no la recuerdas, pide un código.' });
      }
      run('update users set failed=0 where id=?', u.id); startSession(u, ip, res); audit(u.id, 'login_ok', email, ip, { clave: true });
      return json(res, 200, { ok: true, user: { role: u.role, email } });
    }
    if (m === 'POST' && p === '/api/auth/patient/password') { // crear o cambiar la contraseña, con la sesión ya iniciada por código
      const s = need(req, res, ['paciente']); if (!s) return;
      const u = get('select * from users where id=?', s.user_id), pr = profileOf(s.user_id), d = (pr && pr.data) || {};
      const bad = weakPw(String(b.new || ''), { email: u.email, nombre: d.nombre, doc: d.doc });
      if (bad) return json(res, 400, { error: bad });
      run('update users set pw_hash=?,failed=0,locked_until=0 where id=?', await S.hashPw(String(b.new)), u.id);
      audit(u.id, 'patient_password_set', u.email, ip); return json(res, 200, { ok: true });
    }
    if (m === 'POST' && p === '/api/auth/team/login') {
      const email = normEmail(b.email);
      if (!hit('tl:' + ip, 20, 6e5)) return json(res, 429, { error: 'Demasiados intentos.' });
      const u = get("select * from users where email=? and role in ('equipo','asesor','admin')", email);
      const locked = u && u.locked_until > now();
      const ok = await S.verifyPw(b.password, u && u.pw_hash ? u.pw_hash : S.DUMMY) && u && u.active && !locked;
      if (!ok) {
        if (u && !locked) { const f = u.failed + 1; run('update users set failed=?,locked_until=? where id=?', f >= 5 ? 0 : f, f >= 5 ? now() + 15 * 60e3 : u.locked_until, u.id); }
        audit(u && u.id, 'login_fail', email, ip, locked ? { locked: true } : undefined);
        return json(res, 401, { error: 'Credenciales inválidas o cuenta bloqueada temporalmente' });
      }
      run('update users set failed=0 where id=?', u.id);
      const dv = cookies(req).mvd; // dispositivo de confianza: omite el código del celular
      if (env.TEAM_2FA === '0' || (u.totp_on && !u.must_change && dv && get('select 1 x from devices where token_hash=? and user_id=? and expires>?', S.sha(dv), u.id, now()))) {
        startSession(u, ip, res); audit(u.id, 'login_ok', email, ip, { trusted: true, sin2fa: env.TEAM_2FA === '0' });
        return json(res, 200, { ok: true, trusted: true, user: { role: u.role, email }, must_change: !!u.must_change });
      }
      const pend = S.rnd(); run('insert into pending(id,user_id,created,expires) values(?,?,?,?)', S.sha(pend), u.id, now(), now() + 5 * 60e3);
      const out = { pending: pend, setup: !u.totp_on, must_change: !!u.must_change };
      if (!u.totp_on) { // primera vez: se entrega el secreto para la app autenticadora
        const secret = u.totp_secret ? S.open(u.totp_secret) : S.newSecret();
        if (!u.totp_secret) run('update users set totp_secret=? where id=?', S.seal(secret), u.id);
        out.secret = secret; out.uri = `otpauth://totp/Metavyx:${encodeURIComponent(email)}?secret=${secret}&issuer=Metavyx`;
      }
      return json(res, 200, out);
    }
    if (m === 'POST' && p === '/api/auth/team/totp') {
      const pe = get('select * from pending where id=? and expires>?', S.sha(String(b.pending || '')), now());
      if (!pe) return json(res, 401, { error: 'Vuelve a iniciar sesión' });
      const u = get('select * from users where id=?', pe.user_id);
      if (!hit('totp:' + u.id, 10, 6e5)) return json(res, 429, { error: 'Demasiados intentos.' });
      const step = S.totpStep(S.open(u.totp_secret), b.code);
      if (step < 0 || step <= u.totp_last) { audit(u.id, 'totp_fail', u.email, ip); return json(res, 401, { error: 'Código incorrecto' }); } // un código sirve una sola vez
      run('update users set totp_last=?,totp_on=1 where id=?', step, u.id);
      if (!u.totp_on) audit(u.id, 'totp_enabled', u.email, ip);
      run('delete from pending where id=?', pe.id); startSession(u, ip, res); audit(u.id, 'login_ok', u.email, ip);
      if (b.trust === true && !u.must_change) { // confiar en este dispositivo por 30 días
        const dt = S.rnd(); run('insert into devices(token_hash,user_id,created,expires) values(?,?,?,?)', S.sha(dt), u.id, now(), now() + 30 * 864e5);
        addCookie(res, `mvd=${dt}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${30 * 86400}${secure ? '; Secure' : ''}`); audit(u.id, 'device_trusted', u.email, ip);
      }
      return json(res, 200, { ok: true, user: { role: u.role, email: u.email }, must_change: !!u.must_change });
    }
    if (m === 'POST' && p === '/api/auth/password') {
      const s = need(req, res, TEAMR, true); if (!s) return;
      const u = get('select * from users where id=?', s.user_id), np = String(b.new || '');
      if (!(await S.verifyPw(b.current, u.pw_hash))) return json(res, 401, { error: 'La contraseña actual no es correcta' });
      if (np.length < 12 || np === b.current) return json(res, 400, { error: 'La nueva contraseña debe tener al menos 12 caracteres y ser distinta' });
      run('update users set pw_hash=?,must_change=0 where id=?', await S.hashPw(np), u.id);
      run('delete from sessions where user_id=? and id!=?', u.id, s.id); run('delete from devices where user_id=?', u.id); audit(u.id, 'password_changed', u.email, ip);
      return json(res, 200, { ok: true });
    }
    if (m === 'POST' && p === '/api/auth/devices/revoke') { // olvidar todos los dispositivos de confianza de esta cuenta
      const s = need(req, res, TEAMR, true); if (!s) return;
      run('delete from devices where user_id=?', s.user_id); audit(s.user_id, 'devices_revoked', s.email, ip);
      addCookie(res, `mvd=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure ? '; Secure' : ''}`); return json(res, 200, { ok: true });
    }
    if (m === 'POST' && p === '/api/auth/logout') {
      const t = cookies(req).mvx; if (t) run('delete from sessions where id=?', S.sha(t));
      res.setHeader('Set-Cookie', `mvx=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure ? '; Secure' : ''}`); return json(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/me') {
      const s = session(req); if (!s) return json(res, 401, { error: 'Inicia sesión' });
      return json(res, 200, { role: s.role, email: s.email, name: s.name, must_change: !!s.must_change });
    }
    if (m === 'GET' && p === '/api/users') { // lista de cuentas del equipo (sin claves)
      const s = need(req, res, ADM); if (!s) return;
      return json(res, 200, { users: all("select id,role,email,name,must_change,created_at from users where role in ('equipo','asesor','admin') order by id") });
    }
    if (m === 'POST' && p === '/api/users') { // solo el equipo crea cuentas del equipo y asesores
      const s = need(req, res, ADM); if (!s) return;
      const email = normEmail(b.email);
      if (!email || !['equipo', 'asesor', 'admin'].includes(b.role)) return json(res, 400, { error: 'Datos no válidos' });
      if (get('select 1 x from users where email=?', email)) return json(res, 409, { error: 'Ese correo ya existe' });
      const r = await addUser(db, { role: b.role, email, name: String(b.name || '').slice(0, 120) });
      audit(s.user_id, 'user_created', email, ip, { role: b.role }); return json(res, 201, r);
    }
    if (m === 'GET' && p === '/api/audit') {
      const s = need(req, res, ADM); if (!s) return;
      return json(res, 200, { events: all('select * from audit order by id desc limit 200') });
    }
    if (m === 'GET' && p === '/api/legal') { // textos y consentimientos vigentes (públicos: es lo que ve el paciente antes de aceptar)
      const cfg = settings(), docs = {};
      for (const k of Object.keys(L.DOCS)) docs[k] = { title: L.DOCS[k].title, html: L.render(k, cfg) };
      return json(res, 200, { docs, consents: L.CONSENTS, limit: L.LIMIT_TXT, cfg: { correo: cfg.correo, canales: cfg.canales.filter(c => c.disp).map(c => ({ nom: c.nom, num: c.num })) },
        form: { meds: F.MEDS_ING, meds_all: F.MEDS_ALL, exc: F.EXC, pq: F.PQ, niveles: F.NIVELES, qs: F.QS, rangos: F.RANGOS, steps: F.STEPS.map(x => ({ t: x.t, consents: x.consents })) } });
    }
    if (m === 'GET' && p === '/api/onboarding') {
      const s = need(req, res, ['paciente']); if (!s) return;
      const pr = profileOf(s.user_id) || { step: 0, data: {}, completed_at: null };
      return json(res, 200, { step: pr.step, data: pr.data, completed: !!pr.completed_at, consents: consentsOf(s.user_id) });
    }
    if (m === 'POST' && p === '/api/onboarding/save') {
      const s = need(req, res, ['paciente']); if (!s) return;
      const idx = Number(b.step), pr = profileOf(s.user_id) || { step: 0, data: {}, completed_at: null };
      if (!Number.isInteger(idx) || idx < 0 || idx >= F.STEPS.length - 1 || idx > pr.step) return json(res, 400, { error: 'Paso no válido' });
      const st = F.STEPS[idx], c = F.clean(idx, b.data);
      if (c.error) return json(res, 400, { error: c.error });
      const data = { ...pr.data, ...c.data };
      for (const k of (st.req || [])) if (data[k] === undefined || data[k] === '') return json(res, 400, { error: 'Completa los campos obligatorios' });
      const ex = st.extra && st.extra(data); if (ex) return json(res, 400, { error: ex });
      const have = new Set(consentsOf(s.user_id).map(x => x.kind)), given = new Set(Array.isArray(b.accept) ? b.accept.filter(k => st.consents.includes(k)) : []);
      const missing = st.need(data).filter(k => !have.has(k) && !given.has(k));
      if (missing.length) return json(res, 400, { error: 'Falta aceptar lo requerido para continuar' });
      const cfg = settings();
      for (const k of given) { // el consentimiento se guarda aquí, con el texto exacto que mostró el servidor
        const def = L.CONSENTS.find(x => x.kind === k); if (!def || have.has(k)) continue;
        const txt = def.label + '\n' + (def.doc ? L.render(def.doc, cfg) : '');
        run('insert or ignore into consents(user_id,kind,version,title,text_hash,ts,ip) values(?,?,?,?,?,?,?)', s.user_id, k, def.version, def.label, S.sha(txt), now(), ip);
        audit(s.user_id, 'consent_accepted', k, ip, { version: def.version });
      }
      if (data.nombre) run('update users set name=?,phone=? where id=?', data.nombre, data.cel || null, s.user_id);
      const done = idx >= F.LAST_INFO && !pr.completed_at;
      saveProfile(s.user_id, Math.max(pr.step, idx + 1), data, idx >= F.LAST_INFO);
      if (done) {
        audit(s.user_id, 'onboarding_completed', s.email, ip);
        const fl = F.flags(data); addAlert(s.user_id, 'ingreso', 'Nuevo ingreso completo: definir el plan del mes y el plan del Personal Coach.' + (fl.length ? ' Requiere valoración previa: ' + fl.join('; ') : ''));
      }
      return json(res, 200, { ok: true, step: Math.max(pr.step, idx + 1), completed: idx >= F.LAST_INFO || !!pr.completed_at, consents: consentsOf(s.user_id) });
    }
    if (m === 'GET' && p === '/api/patients') {
      const s = need(req, res, PRO); if (!s) return;
      const rows = all("select u.id,u.email,u.name,u.created_at from users u where u.role='paciente' order by u.id desc").map(u => {
        const pr = profileOf(u.id), d = pr ? pr.data : {};
        return { id: u.id, email: u.email, name: u.name, created_at: u.created_at, state: statusOf(u.id).state, step: pr ? pr.step : 0, completed: !!(pr && pr.completed_at), completed_at: pr && pr.completed_at, flags: F.flags(d), med: d.med || null };
      });
      return json(res, 200, { patients: rows, total: F.STEPS.length });
    }
    if (m === 'GET' && p === '/api/team/overview') { // Vista general: solo lectura, sin detalle clínico; la ven ambos profesionales
      const s = need(req, res, PRO); if (!s) return;
      const open = {}; for (const a of all('select user_id,count(*) n from alerts where resolved_at is null group by user_id')) open[a.user_id] = a.n;
      const rows = all("select u.id,u.email,u.name from users u where u.role='paciente' order by u.id desc").map(u => {
        const pr = profileOf(u.id), st = statusOf(u.id), med = planOf(u.id, 'medico'), co = planOf(u.id, 'coach');
        return { id: u.id, name: u.name || u.email, completed: !!(pr && pr.completed_at), state: st.state, end: st.end, days_left: st.days_left, flags: pr ? F.flags(pr.data).length : 0, alerts: open[u.id] || 0, cardio: logsOf(u.id, 200).filter(l => l.tipo === 'cardio').slice(0, 30).map(l => ({ f: l.fecha || l.ts, min: l.min })), medico: med ? { ts: med.ts, by: med.an } : null, coach: co ? { ts: co.ts, by: co.an } : null };
      });
      audit(s.user_id, 'overview_viewed', null, ip);
      return json(res, 200, { readonly: true, patients: rows, me: s.role });
    }
    let mm;
    if (m === 'GET' && (mm = p.match(/^\/api\/patients\/(\d+)$/))) {
      const s = need(req, res, PRO); if (!s) return;
      const u = get("select id,email,name,created_at from users where id=? and role='paciente'", Number(mm[1]));
      if (!u) return json(res, 404, { error: 'No encontrado' });
      const pr = profileOf(u.id) || { step: 0, data: {}, completed_at: null };
      audit(s.user_id, 'patient_viewed', String(u.id), ip);
      if (s.role === 'asesor') { // vista reducida: perfil de entrenamiento, cardio y un resumen de alertas, sin detalle clínico ni pagos
        const st = statusOf(u.id), dd = {}; for (const k of ENT_DATA) if (pr.data[k] !== undefined) dd[k] = pr.data[k];
        return json(res, 200, { patient: { id: u.id, email: u.email, name: u.name }, step: pr.step, completed_at: pr.completed_at, data: dd, flags: F.flags(pr.data), consents: [], plans: { medico: planOf(u.id, 'medico'), coach: planOf(u.id, 'coach') }, logs: logsOf(u.id).filter(l => l.tipo === 'cardio'), sym: [], status: { state: st.state, end: st.end, days_left: st.days_left }, payments: [], notes: [], files: filesOf(u.id, ['coach']), limited: true, form: { meds: F.MEDS_ING, meds_all: F.MEDS_ALL, exc: [], pq: [], niveles: F.NIVELES, qs: F.QS, rangos: F.RANGOS } });
      }
      return json(res, 200, { patient: u, step: pr.step, completed_at: pr.completed_at, data: pr.data, flags: F.flags(pr.data), consents: consentsOf(u.id), plans: { medico: planOf(u.id, 'medico'), coach: planOf(u.id, 'coach') }, logs: logsOf(u.id), sym: F.SYM, status: statusOf(u.id), payments: all('select id,level,amount,method,ref,status,created_at,decided_at,reason,file_id from payments where user_id=? order by id desc', u.id), notes: noteThreads(u.id), files: filesOf(u.id, ['clin', 'paciente', 'plan', 'coach']), form: { meds: F.MEDS_ING, meds_all: F.MEDS_ALL, exc: F.EXC, pq: F.PQ, niveles: F.NIVELES, qs: F.QS, rangos: F.RANGOS } });
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/patients\/(\d+)\/plan$/))) {
      const s = need(req, res, b.kind === 'coach' ? ENT : b.kind === 'medico' ? MED : TEAMR); if (!s) return;
      const uid = Number(mm[1]), u = get("select id from users where id=? and role='paciente'", uid);
      if (!u) return json(res, 404, { error: 'No encontrado' });
      const pr = profileOf(uid); if (!pr || !pr.completed_at) return json(res, 400, { error: 'El paciente aún no termina su ingreso' });
      const c = F.cleanPlan(b.kind, b.data); if (c.error) return json(res, 400, { error: c.error });
      const cur = planOf(uid, b.kind); if (cur && JSON.stringify(cur.data) === JSON.stringify(c.data)) return json(res, 200, { ok: true, unchanged: true, plan: cur });
      run('insert into plans(user_id,kind,data,author,ts) values(?,?,?,?,?)', uid, b.kind, S.seal(JSON.stringify(c.data)), s.user_id, now());
      audit(s.user_id, 'plan_saved', String(uid), ip, { kind: b.kind });
      const activated = await tryActivate(uid);
      return json(res, 200, { ok: true, plan: planOf(uid, b.kind), activated });
    }
    if (m === 'GET' && (mm = p.match(/^\/api\/patients\/(\d+)\/rutinas$/))) { // plantillas sugeridas para este paciente según sus rangos
      const s = need(req, res, ENT); if (!s) return;
      const pr = profileOf(Number(mm[1])); if (!pr || !pr.completed_at) return json(res, 404, { error: 'No encontrado' });
      const q = new URL(req.url, 'http://x').searchParams;
      audit(s.user_id, 'rutinas_viewed', mm[1], ip);
      return json(res, 200, RUT.sugerir(pr.data, { nivel: q.get('nivel'), lugar: q.get('lugar'), dias: q.get('dias') }));
    }
    if (m === 'GET' && (mm = p.match(/^\/api\/patients\/(\d+)\/plan-history$/))) {
      const s = need(req, res, PRO); if (!s) return;
      const kind = new URL(req.url, 'http://x').searchParams.get('kind'); if (!F.PLAN_FIELDS[kind]) return json(res, 400, { error: 'Tipo de plan no válido' });
      const rows = all('select p.id,p.data,p.ts,case when length(u.name)=0 then u.email else u.name end an from plans p join users u on u.id=p.author where p.user_id=? and p.kind=? order by p.id desc limit 50', Number(mm[1]), kind);
      return json(res, 200, { versions: rows.map(r => ({ v: r.id, ts: r.ts, by: r.an || 'Equipo', data: JSON.parse(S.open(r.data)) })) });
    }
    if (m === 'GET' && p === '/api/myplan') {
      const s = need(req, res, ['paciente']); if (!s) return;
      const pr = profileOf(s.user_id); if (!pr || !pr.completed_at) return json(res, 200, { medico: null, coach: null, locked: true });
      if (!statusOf(s.user_id).access) return json(res, 200, { medico: null, coach: null, indicaciones: [], material: [], mis_archivos: filesOf(s.user_id, ['paciente']), locked: true }); // el plan se muestra al activarse
      return json(res, 200, { medico: planOf(s.user_id, 'medico'), coach: planOf(s.user_id, 'coach'), indicaciones: noteThreads(s.user_id, true), material: filesOf(s.user_id, ['plan', 'coach']), mis_archivos: filesOf(s.user_id, ['paciente']) });
    }
    if (m === 'POST' && p === '/api/log') {
      const s = need(req, res, ['paciente']); if (!s) return;
      const pr = profileOf(s.user_id); if (!pr || !pr.completed_at) return json(res, 400, { error: 'Primero termina tu ingreso' });
      if (statusOf(s.user_id).state !== 'activo') return json(res, 403, { error: 'Tu plan no está activo. Renueva tu mensualidad para registrar nuevos datos.' });
      if (!hit('log:' + s.user_id, 10, 864e5)) return json(res, 429, { error: 'Ya enviaste varios registros hoy. Si es urgente, contacta a tu médica.' });
      const c = F.cleanLog(b); if (c.error) return json(res, 400, { error: c.error });
      run('insert into logs(user_id,data,ts) values(?,?,?)', s.user_id, S.seal(JSON.stringify(c.data)), now());
      const alarm = c.data.sint.length > 0;
      if (alarm) { addAlert(s.user_id, 'sintomas', 'Síntomas reportados: ' + c.data.sint.map(i => F.SYM[i]).join('; ') + (c.data.com ? '. Comentario: ' + c.data.com : '')); audit(s.user_id, 'alert_symptoms', s.email, ip); }
      audit(s.user_id, 'log_saved', s.email, ip);
      return json(res, 200, { ok: true, alarm });
    }
    if (m === 'GET' && p === '/api/logs') {
      const s = need(req, res, ['paciente']); if (!s) return;
      return json(res, 200, { logs: logsOf(s.user_id), sym: F.SYM });
    }
    if (m === 'GET' && p === '/api/sintomas') {
      const s = need(req, res, ['paciente']); if (!s) return;
      const cfg = settings(), can = (cfg.canales || [])[0] || {};
      return json(res, 200, { tipos: SG.SINT.map(x => ({ id: x.id, nombre: x.nombre, libre: !!x.libre })), alarma: F.SYM, lugares: F.LUGARES, meds: F.MEDS,
        medico: { wa: String(cfg.medico_wa || can.num || ''), nom: cfg.medico_nom || can.nom || 'tu médica' }, urgencias: SG.URGENCIAS, general: SG.GENERAL, guia: SG.GUIA });
    }
    if (m === 'POST' && p === '/api/aplicacion') {
      const s = need(req, res, ['paciente']); if (!s) return;
      if (regGuard(res, s, 'apl')) return;
      const c = F.cleanAplicacion(b, now()); if (c.error) return json(res, 400, { error: c.error });
      const r = run('insert into logs(user_id,data,ts) values(?,?,?)', s.user_id, S.seal(JSON.stringify(c.data)), now());
      audit(s.user_id, 'application_saved', s.email, ip);
      return json(res, 200, { ok: true, id: Number(r.lastInsertRowid) });
    }
    if (m === 'POST' && p === '/api/cardio') {
      const s = need(req, res, ['paciente']); if (!s) return;
      if (regGuard(res, s, 'car')) return;
      const c = F.cleanCardio(b, now()); if (c.error) return json(res, 400, { error: c.error });
      const r = run('insert into logs(user_id,data,ts) values(?,?,?)', s.user_id, S.seal(JSON.stringify(c.data)), now());
      audit(s.user_id, 'cardio_saved', s.email, ip);
      return json(res, 200, { ok: true, id: Number(r.lastInsertRowid) });
    }
    if (p === '/api/recordatorios') {
      const s = need(req, res, ['paciente']); if (!s) return;
      const pr = profileOf(s.user_id); if (!pr || !pr.completed_at) return json(res, 400, { error: 'Primero termina tu ingreso' });
      if (m === 'GET') return json(res, 200, F.recDe(pr.data));
      if (m !== 'POST') return json(res, 405, { error: 'Método no permitido' });
      const c = F.cleanRecordatorios(b); if (c.error) return json(res, 400, { error: c.error });
      saveProfile(s.user_id, pr.step, { ...pr.data, ...c.data }, false); audit(s.user_id, 'reminders_saved', s.email, ip);
      return json(res, 200, { ok: true, ...F.recDe({ ...pr.data, ...c.data }) });
    }
    if (m === 'POST' && p === '/api/sintoma') {
      const s = need(req, res, ['paciente']); if (!s) return;
      if (regGuard(res, s, 'sin')) return;
      const c = F.cleanSintoma(b); if (c.error) return json(res, 400, { error: c.error });
      const d = c.data, alarma = d.alarma.length > 0, soloOtros = d.tipos.length > 0 && d.tipos.every(t => t === 'otros');
      d.estado = alarma ? 'alarma' : soloOtros ? 'revision' : 'abierto';
      const r = run('insert into logs(user_id,data,ts) values(?,?,?)', s.user_id, S.seal(JSON.stringify(d)), now());
      const nombres = d.tipos.filter(t => t !== 'otros').map(t => SG.byId[t].nombre);
      if (alarma) { addAlert(s.user_id, 'alarma', 'SEÑAL DE ALARMA: ' + d.alarma.map(i => F.SYM[i]).join('; ') + (nombres.length ? '. También reporta: ' + nombres.join(', ') : '') + (d.otro ? '. Texto libre: ' + d.otro : '')); audit(s.user_id, 'alert_alarm', s.email, ip); }
      else if (d.tipos.includes('otros')) { addAlert(s.user_id, 'sintomas', 'Síntoma «Otros»: ' + d.otro + (nombres.length ? '. También reporta: ' + nombres.join(', ') : '')); audit(s.user_id, 'alert_symptoms', s.email, ip); }
      audit(s.user_id, 'symptom_saved', s.email, ip);
      const guia = d.tipos.filter(t => !SG.byId[t].libre).map(t => { const g = SG.byId[t]; return { id: g.id, nombre: g.nombre, explica: g.explica, hacer: g.hacer, consulta: g.consulta }; });
      return json(res, 200, { ok: true, id: Number(r.lastInsertRowid), alarma, guia, otros: d.tipos.includes('otros'), estado: d.estado });
    }
    const sg = p.match(/^\/api\/sintoma\/(\d+)\/seguimiento$/);
    if (m === 'POST' && sg) { // los registros no se modifican: el seguimiento se guarda como un registro nuevo que apunta al síntoma
      const s = need(req, res, ['paciente']); if (!s) return;
      if (!['mejoro', 'persiste'].includes(b.estado)) return json(res, 400, { error: 'Elige si mejoraste o sigues igual' });
      const id = Number(sg[1]), todos = logsOf(s.user_id, 500), orig = todos.find(l => l.id === id && l.tipo === 'sintoma');
      if (!orig) return json(res, 404, { error: 'No encontrado' });
      if (orig.estado !== 'abierto' || todos.some(l => l.tipo === 'seguimiento' && l.ref === id)) return json(res, 400, { error: 'Este registro ya tiene seguimiento' });
      run('insert into logs(user_id,data,ts) values(?,?,?)', s.user_id, S.seal(JSON.stringify({ tipo: 'seguimiento', ref: id, estado: b.estado })), now());
      if (b.estado === 'persiste') addAlert(s.user_id, 'sintomas', 'Sigue con síntomas después de seguir las recomendaciones: ' + orig.tipos.filter(t => t !== 'otros').map(t => SG.byId[t].nombre).join(', ') + (orig.otro ? '. Otros: ' + orig.otro : ''));
      audit(s.user_id, 'symptom_followup', s.email, ip);
      return json(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/alerts') {
      const s = need(req, res, ALR); if (!s) return;
      let rows = all("select a.*,case when length(u.name)=0 then u.email else u.name end pn from alerts a join users u on u.id=a.user_id order by (a.resolved_at is not null), a.id desc limit 200");
      if (s.role === 'admin') rows = rows.filter(a => ADMIN_KINDS.includes(a.kind)); // la Administrativa no ve alertas clínicas
      return json(res, 200, { alerts: rows.map(a => ({ id: a.id, patient_id: a.user_id, patient: a.pn, kind: a.kind, text: S.open(a.text), ts: a.ts, resolved_at: a.resolved_at, resolution: a.resolution ? S.open(a.resolution) : null })), open: rows.filter(a => !a.resolved_at).length });
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/alerts\/(\d+)\/resolve$/))) {
      const s = need(req, res, ALR); if (!s) return;
      if (s.role === 'admin') { const al = get('select kind from alerts where id=?', Number(mm[1])); if (!al || !ADMIN_KINDS.includes(al.kind)) return json(res, 403, { error: 'Sin permiso' }); }
      const nt = typeof b.note === 'string' ? b.note.trim().slice(0, 1000) : '';
      const r = run('update alerts set resolved_by=?,resolved_at=?,resolution=? where id=? and resolved_at is null', s.user_id, now(), nt ? S.seal(nt) : null, Number(mm[1]));
      if (!r.changes) return json(res, 404, { error: 'No encontrada o ya resuelta' });
      audit(s.user_id, 'alert_resolved', mm[1], ip); return json(res, 200, { ok: true });
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/patients\/(\d+)\/notes$/))) {
      const s = need(req, res, MED); if (!s) return;
      const uid = Number(mm[1]); if (!get("select 1 x from users where id=? and role='paciente'", uid)) return json(res, 404, { error: 'No encontrado' });
      const c = F.cleanNote(b); if (c.error) return json(res, 400, { error: c.error });
      let thread = null, ind = c.indication;
      if (b.thread !== undefined && b.thread !== null) { // modificar una nota/indicación existente: nueva versión en el mismo hilo
        const first = get('select * from notes where id=? and user_id=?', Number(b.thread), uid); if (!first || first.thread !== null) return json(res, 404, { error: 'Nota no encontrada' });
        thread = first.id; ind = !!first.indication;
      }
      run('insert into notes(thread,user_id,author,text,indication,ts) values(?,?,?,?,?,?)', thread, uid, s.user_id, S.seal(c.text), ind ? 1 : 0, now());
      audit(s.user_id, ind ? 'indication_saved' : 'note_saved', String(uid), ip, { edit: !!thread });
      return json(res, 200, { ok: true, notes: noteThreads(uid) });
    }
    if (m === 'GET' && (mm = p.match(/^\/api\/files\/(\d+)$/))) {
      const s = need(req, res, null); if (!s) return;
      const f = get('select * from files where id=? and deleted_at is null', Number(mm[1]));
      const team = PRO.includes(s.role) && (s.role === 'equipo' || f?.sec === 'coach');
      if (!f || (!team && (f.user_id !== s.user_id || f.sec === 'clin' || ((f.sec === 'plan' || f.sec === 'coach') && !statusOf(s.user_id).access)))) return json(res, 404, { error: 'No encontrado' });
      let buf; try { buf = S.openBuf(fs.readFileSync(path.join(filesDir, f.stored))); } catch { return json(res, 410, { error: 'El archivo no está disponible' }); }
      audit(s.user_id, 'file_downloaded', String(f.id), ip);
      res.writeHead(200, { 'Content-Type': f.mime, 'Content-Length': buf.length, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'Content-Security-Policy': "sandbox; default-src 'none'" });
      return res.end(buf);
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/files\/(\d+)\/delete$/))) { // el equipo retira un archivo (queda registro; no se borra de la auditoría)
      const s = need(req, res, MED); if (!s) return;
      const r = run('update files set deleted_at=?,deleted_by=? where id=? and deleted_at is null', now(), s.user_id, Number(mm[1]));
      if (!r.changes) return json(res, 404, { error: 'No encontrado' });
      audit(s.user_id, 'file_removed', mm[1], ip); return json(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/mypay') {
      const s = need(req, res, ['paciente']); if (!s) return;
      const cfg = settings(), st = statusOf(s.user_id);
      return json(res, 200, { status: st, price: priceFor(s.user_id, st.next_level), options: MONTHS.map(n => priceMonths(s.user_id, st.next_level, n)), cfg: { tarifa: cfg.tarifa, cuenta: cfg.cuenta, correo: cfg.correo, canales: cfg.canales.filter(c => c.disp) }, can_pay: canPay(s.user_id, st), online: pagos.ready || pagos.sim,
        payments: all('select id,level,months,amount,list_amount,discount_id,method,ref,status,created_at,decided_at,reason from payments where user_id=? order by id desc', s.user_id) });
    }
    if (m === 'POST' && p === '/api/pay') {
      const s = need(req, res, ['paciente']); if (!s) return;
      const st = statusOf(s.user_id), why = canPay(s.user_id, st); if (why !== true) return json(res, 400, { error: why });
      let fid = null; if (b.file !== undefined && b.file !== null) { const f = get("select id from files where id=? and user_id=? and sec='paciente' and deleted_at is null", Number(b.file), s.user_id); if (!f) return json(res, 400, { error: 'Comprobante no válido' }); fid = f.id; }
      const cfg = settings(), ref = 'MVX-' + S.rnd(5).replace(/[^A-Za-z0-9]/g, 'X').slice(0, 6).toUpperCase();
      const nm = MONTHS.includes(Number(b.months)) ? Number(b.months) : 1, pr = priceMonths(s.user_id, st.next_level, nm);
      const r = run("insert into payments(user_id,level,months,amount,method,ref,status,file_id,created_at,list_amount,discount_id) values(?,?,?,?,'transferencia',?,'pendiente',?,?,?,?)", s.user_id, st.next_level, nm, pr.final, ref, fid, now(), pr.list, pr.discount ? pr.discount.id : null);
      audit(s.user_id, 'payment_created', String(r.lastInsertRowid), ip, { level: st.next_level, months: nm, amount: pr.final, descuento: pr.discount ? pr.discount.id : null });
      await notify(null, 'pago_nuevo', String(r.lastInsertRowid), 'Metavyx: transferencia por aprobar', 'Un paciente registró una transferencia pendiente de aprobar' + (nm > 1 ? ` (${nm} meses juntos)` : '') + '. Revisa la pestaña Pagos de la plataforma.');
      await notify(s.user_id, 'pago_recibido', String(r.lastInsertRowid), 'Recibimos tu transferencia', `Registramos tu transferencia (referencia ${ref}). Te avisamos cuando se apruebe.`);
      return json(res, 200, { ok: true, ref });
    }
    if (m === 'POST' && p === '/api/pay/online') { // pago con tarjeta/PSE/Nequi: se aprueba solo cuando la pasarela lo confirma
      const s = need(req, res, ['paciente']); if (!s) return;
      if (!pagos.ready && !pagos.sim) return json(res, 503, { error: 'El pago en línea aún no está disponible. Usa la transferencia.' });
      const st = statusOf(s.user_id), why = canPay(s.user_id, st); if (why !== true) return json(res, 400, { error: why });
      const ref = 'MVX-' + S.rnd(5).replace(/[^A-Za-z0-9]/g, 'X').slice(0, 6).toUpperCase();
      const nm = MONTHS.includes(Number(b.months)) ? Number(b.months) : 1, pr = priceMonths(s.user_id, st.next_level, nm);
      const r = run("insert into payments(user_id,level,months,amount,method,ref,status,created_at,list_amount,discount_id) values(?,?,?,?,'en_linea',?,'pendiente',?,?,?)", s.user_id, st.next_level, nm, pr.final, ref, now(), pr.list, pr.discount ? pr.discount.id : null);
      audit(s.user_id, 'payment_created', String(r.lastInsertRowid), ip, { level: st.next_level, months: nm, amount: pr.final, metodo: 'en_linea' });
      const back = (env.PUBLIC_URL || '').replace(/\/$/, '') + '/app?pago=' + ref;
      return json(res, 200, { ok: true, ref, url: pagos.ready ? PAG.checkoutUrl(pagos, { reference: ref, amount: pr.final, redirect: back }) : null, sim: !pagos.ready });
    }
    if (m === 'POST' && p === '/api/pay/sim') { // SOLO desarrollo y demo (PAY_SIM=1): simula que la pasarela aprobó el pago
      const s = need(req, res, ['paciente']); if (!s) return;
      if (!pagos.sim || pagos.ready) return json(res, 404, { error: 'No encontrado' });
      const pay = get("select * from payments where ref=? and user_id=? and method='en_linea' and status='pendiente'", String(b.ref || ''), s.user_id); if (!pay) return json(res, 404, { error: 'Pago no encontrado' });
      return json(res, 200, { ok: true, activated: await settleOnline(pay, true, 'sim-' + pay.ref) });
    }
    if (m === 'POST' && p === '/api/webhooks/wompi') { // evento de la pasarela: sin sesión, la firma es la autenticación
      if (!hit('wh:' + ip, 120, 6e4)) return json(res, 429, { error: 'Demasiadas solicitudes' });
      if (!PAG.verifyEvent(pagos, b, req.headers['x-event-checksum'])) { audit(null, 'webhook_rechazado', null, ip); return json(res, 401, { error: 'Firma no válida' }); }
      const tx = b.data && b.data.transaction; if (b.event !== 'transaction.updated' || !tx) return json(res, 200, { ok: true });
      const pay = get("select * from payments where ref=? and method='en_linea'", String(tx.reference || ''));
      if (!pay || pay.status !== 'pendiente') return json(res, 200, { ok: true }); // desconocido o ya resuelto: no se repite
      if (tx.status === 'APPROVED') {
        if (Number(tx.amount_in_cents) !== pay.amount * 100 || tx.currency !== 'COP') { addAlert(pay.user_id, 'pago_inconsistente', `Pago en línea ${pay.ref}: la pasarela reporta un valor distinto (${tx.amount_in_cents} ${tx.currency}). No se aprobó solo; revisarlo.`); return json(res, 200, { ok: true }); }
        await settleOnline(pay, true, String(tx.id || ''));
      } else if (['DECLINED', 'VOIDED', 'ERROR'].includes(tx.status)) await settleOnline(pay, false, String(tx.id || ''));
      return json(res, 200, { ok: true });
    }
    if (m === 'POST' && p === '/api/pay/cancel') {
      const s = need(req, res, ['paciente']); if (!s) return;
      const r = run("update payments set status='cancelado',decided_at=? where id=? and user_id=? and status='pendiente'", now(), Number(b.id), s.user_id);
      if (!r.changes) return json(res, 404, { error: 'No encontrado' }); audit(s.user_id, 'payment_cancelled', String(b.id), ip); return json(res, 200, { ok: true });
    }
    if (m === 'POST' && p === '/api/unlock') { // desbloquear el siguiente nivel con un mes ya prepagado (no hay cobro nuevo)
      const s = need(req, res, ['paciente']); if (!s) return;
      const st = statusOf(s.user_id), cr = creditsOf(s.user_id)[0];
      if (!st.can_unlock || !cr) return json(res, 400, { error: st.credits > 0 ? 'Podrás desbloquear tu siguiente nivel cuando falten 10 días o menos para que venza tu plan' : 'No tienes meses prepagados por desbloquear' });
      const n = now(), ps = periodsOf(s.user_id), start = Math.max(n, ps.length ? ps[ps.length - 1].end_at : 0), end = start + PERIOD;
      run('insert into periods(user_id,level,payment_id,start_at,end_at,created_at) values(?,?,?,?,?,?)', s.user_id, st.next_level, cr.id, start, end, n);
      audit(s.user_id, 'level_unlocked', String(cr.id), ip, { level: st.next_level, start, end });
      addAlert(s.user_id, 'desbloqueo', `El paciente desbloqueó el nivel ${st.next_level} con un mes prepagado. Sube las indicaciones del nuevo mes (médica y Personal Coach). Vigencia: ${dstr(start)} al ${dstr(end)}.`);
      await notify(s.user_id, 'desbloqueo_' + st.next_level, String(cr.id), 'Desbloqueaste tu siguiente nivel', `Tu nivel ${st.next_level} está desbloqueado. Vigencia: del ${dstr(start)} al ${dstr(end)}. Tu equipo preparará las indicaciones del nuevo mes.`);
      return json(res, 200, { ok: true, level: st.next_level });
    }
    if (m === 'POST' && p === '/api/pay/refund') { // retracto: pagó y aún no se activa => se avisa al equipo para devolver el 100 %
      const s = need(req, res, ['paciente']); if (!s) return;
      const pay = get("select * from payments where id=? and user_id=? and status='aprobado' and id not in (select payment_id from periods)", Number(b.id), s.user_id);
      if (!pay) return json(res, 404, { error: 'Solo puedes pedir la devolución de un pago aprobado cuyo plan aún no se activó' });
      if (pay.refund_at) return json(res, 200, { ok: true });
      run('update payments set refund_at=? where id=?', now(), pay.id);
      addAlert(s.user_id, 'reembolso', `Solicitud de retracto con devolución del 100 % del pago ${pay.ref} (plan aún no activado). Devolver dentro de los plazos de la política de reembolsos.`);
      audit(s.user_id, 'refund_requested', pay.ref, ip); return json(res, 200, { ok: true });
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/payments\/(\d+)\/refunded$/))) { // el equipo confirma que ya devolvió el dinero
      const s = need(req, res, ADM); if (!s) return;
      const r = run("update payments set status='reembolsado',decided_by=?,decided_at=? where id=? and status='aprobado' and refund_at is not null and id not in (select payment_id from periods)", s.user_id, now(), Number(mm[1]));
      if (!r.changes) return json(res, 404, { error: 'No hay una devolución pendiente para este pago' });
      audit(s.user_id, 'payment_refunded', mm[1], ip);
      const pay = get('select * from payments where id=?', Number(mm[1]));
      await notify(pay.user_id, 'reembolsado', String(pay.id), 'Devolución realizada', `Realizamos la devolución del pago ${pay.ref}. Puede tardar en reflejarse según tu banco.`);
      return json(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/payments') {
      const s = need(req, res, ADM); if (!s) return;
      const nm = 'case when length(u.name)=0 then u.email else u.name end';
      const pays = all(`select p.*,${nm} pn,f.name fname from payments p join users u on u.id=p.user_id left join files f on f.id=p.file_id order by (p.status='pendiente') desc, p.id desc limit 300`);
      const ren = all(`select u.id,${nm} pn from users u join profiles pr on pr.user_id=u.id where u.role='paciente' and pr.completed_at is not null order by u.id desc`).map(u => { const st = statusOf(u.id), why = canPay(u.id, st); return { patient_id: u.id, patient: u.pn, ...st, options: MONTHS.map(n => priceMonths(u.id, st.next_level, n)), manual_ok: why }; });
      return json(res, 200, { payments: pays.map(x => ({ id: x.id, patient_id: x.user_id, patient: x.pn, level: x.level, months: x.months, origin: x.origin, method: x.method, note: x.note ? S.open(x.note) : null, amount: x.amount, list_amount: x.list_amount, discount_id: x.discount_id, method: x.method, ref: x.ref, status: x.status, created_at: x.created_at, decided_at: x.decided_at, reason: x.reason, refund_requested: !!x.refund_at, sla: x.status === 'aprobado' && !x.refund_at && x.decided_at && !get('select 1 y from periods where payment_id=?', x.id) ? slaState(x.decided_at, now()) : null, file: x.file_id ? { id: x.file_id, name: x.fname } : null })),
        renewals: ren, pending: pays.filter(x => x.status === 'pendiente').length });
    }
    if (m === 'POST' && p === '/api/payments/manual') { // el equipo registra (y aprueba) un pago que el paciente no alcanzó a reportar
      const s = need(req, res, ADM); if (!s) return;
      const uid = Number(b.patient_id), u = get("select id from users where id=? and role='paciente'", uid); if (!u) return json(res, 404, { error: 'Paciente no encontrado' });
      const st = statusOf(uid), why = canPay(uid, st); if (why !== true) return json(res, 400, { error: why });
      const nm = MONTHS.includes(Number(b.months)) ? Number(b.months) : 1, pr = priceMonths(uid, st.next_level, nm);
      let amount = pr.final; if (b.amount !== undefined && b.amount !== null && b.amount !== '') { amount = Math.round(Number(b.amount)); if (!(amount >= 1000 && amount <= 1e8)) return json(res, 400, { error: 'Revisa el valor del pago' }); }
      const note = String(b.note || '').trim().slice(0, 300); if (note.length < 3) return json(res, 400, { error: 'Escribe cómo y cuándo recibiste el pago' });
      const ref = 'MVX-' + S.rnd(5).replace(/[^A-Za-z0-9]/g, 'X').slice(0, 6).toUpperCase(), t = now();
      const r = run("insert into payments(user_id,level,months,amount,method,ref,status,created_at,decided_by,decided_at,list_amount,discount_id,origin,note) values(?,?,?,?,'manual',?,'aprobado',?,?,?,?,?,'equipo',?)", uid, st.next_level, nm, amount, ref, t, s.user_id, t, pr.list, pr.discount ? pr.discount.id : null, S.seal(note));
      audit(s.user_id, 'payment_manual', String(r.lastInsertRowid), ip, { patient: uid, level: st.next_level, months: nm, amount });
      await notify(uid, 'pago_registrado', String(r.lastInsertRowid), 'Registramos tu pago', `Registramos tu pago (referencia ${ref}) y quedó aprobado.`);
      const pay = get('select * from payments where id=?', Number(r.lastInsertRowid));
      return json(res, 200, { ok: true, ref, amount, level: st.next_level, months: nm, activated: await afterApproval(pay) });
    }
    if (m === 'POST' && p === '/api/training') { // el paciente completa o actualiza su perfil de entrenamiento (lo suele pedir el Personal Coach)
      const s = need(req, res, ['paciente']); if (!s) return;
      const pr = profileOf(s.user_id); if (!pr || !pr.completed_at) return json(res, 400, { error: 'Primero termina tu ingreso' });
      if (!consentsOf(s.user_id).some(c => c.kind === 'coach')) return json(res, 400, { error: 'Falta tu autorización para que tu Personal Coach vea tu información' });
      const c = F.cleanFields(F.TRAINING_FIELDS, b.data); if (c.error) return json(res, 400, { error: c.error });
      const data = { ...pr.data, ...c.data };
      for (const k of F.TRAINING_REQ) if (data[k] === undefined || data[k] === '') return json(res, 400, { error: 'Completa la edad y tu objetivo general' });
      const first = !(pr.data.tr_at); data.tr_at = now();
      saveProfile(s.user_id, pr.step, data, false); audit(s.user_id, 'training_saved', s.email, ip);
      if (pr.data.tr_req && (!pr.data.tr_at || pr.data.tr_at < pr.data.tr_req)) addAlert(s.user_id, 'perfil', 'El paciente completó el perfil de entrenamiento que pidió el Personal Coach.');
      return json(res, 200, { ok: true, first, data });
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/patients\/(\d+)\/request-training$/))) { // el Personal Coach le pide al paciente su perfil de entrenamiento
      const s = need(req, res, ENT); if (!s) return;
      const uid = Number(mm[1]), u = get("select id from users where id=? and role='paciente'", uid); if (!u) return json(res, 404, { error: 'No encontrado' });
      const pr = profileOf(uid); if (!pr || !pr.completed_at) return json(res, 400, { error: 'El paciente aún no termina su ingreso' });
      const t = now(); saveProfile(uid, pr.step, { ...pr.data, tr_req: t }, false); audit(s.user_id, 'training_requested', String(uid), ip);
      await notify(uid, 'perfil_pedido', String(t), 'Tu Personal Coach te pidió un dato', 'Tu Personal Coach necesita que completes tu perfil de entrenamiento para armar tu plan. Ingresa a la plataforma, entra a Mi ficha y respóndelo.');
      return json(res, 200, { ok: true });
    }
    if (m === 'POST' && (mm = p.match(/^\/api\/payments\/(\d+)\/(approve|reject)$/))) {
      const s = need(req, res, ADM); if (!s) return;
      const pay = get('select * from payments where id=?', Number(mm[1])); if (!pay || pay.status !== 'pendiente') return json(res, 404, { error: 'Pago no encontrado o ya decidido' });
      const reason = typeof b.reason === 'string' ? b.reason.trim().slice(0, 500) : '';
      if (mm[2] === 'reject') {
        run("update payments set status='rechazado',decided_by=?,decided_at=?,reason=? where id=?", s.user_id, now(), reason || null, pay.id); audit(s.user_id, 'payment_rejected', String(pay.id), ip);
        await notify(pay.user_id, 'pago_rechazado', String(pay.id), 'No pudimos confirmar tu transferencia', `No pudimos confirmar tu transferencia (referencia ${pay.ref}).${reason ? ' Motivo: ' + reason + '.' : ''} Escríbenos para revisarlo; puedes registrar otro pago desde la plataforma.`);
        return json(res, 200, { ok: true });
      }
      run("update payments set status='aprobado',decided_by=?,decided_at=? where id=?", s.user_id, now(), pay.id); audit(s.user_id, 'payment_approved', String(pay.id), ip);
      const activated = await afterApproval(pay);
      return json(res, 200, { ok: true, activated });
    }
    if (m === 'GET' && p === '/api/push/key') {
      const s = need(req, res, null); if (!s) return;
      return json(res, 200, { key: vapid().pub });
    }
    if (m === 'POST' && p === '/api/push/subscribe') {
      const s = need(req, res, null); if (!s) return;
      const ep = String(b.endpoint || ''), k = b.keys || {}, p256 = String(k.p256dh || ''), au = String(k.auth || '');
      if (!PUSH.endpointOk(ep, env.PUSH_ALLOW_ANY === '1') || Buffer.from(p256, 'base64url').length !== 65 || Buffer.from(au, 'base64url').length !== 16) return json(res, 400, { error: 'Suscripción no válida' });
      if ((get('select count(*) n from push_subs where user_id=?', s.user_id) || {}).n >= 10 && !get('select 1 y from push_subs where endpoint=?', ep)) return json(res, 400, { error: 'Demasiados dispositivos' });
      run('insert into push_subs(user_id,endpoint,p256dh,auth,created_at) values(?,?,?,?,?) on conflict(endpoint) do update set user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth,fails=0', s.user_id, ep, S.seal(p256), S.seal(au), now());
      audit(s.user_id, 'push_on', null, ip); return json(res, 200, { ok: true });
    }
    if (m === 'POST' && p === '/api/push/unsubscribe') {
      const s = need(req, res, null, true); if (!s) return;
      run('delete from push_subs where endpoint=? and user_id=?', String(b.endpoint || ''), s.user_id); audit(s.user_id, 'push_off', null, ip); return json(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/discounts') {
      const s = need(req, res, ADM); if (!s) return;
      const rows = all(`select d.*, (select case when length(name)=0 then email else name end from users where email=d.email and role='paciente') pn, (select email from users where id=d.created_by) por,
        (select count(*) from payments where discount_id=d.id) usos from discounts d order by (d.revoked_at is null) desc, d.id desc limit 300`);
      return json(res, 200, { discounts: rows, tarifa: settings().tarifa });
    }
    if (m === 'POST' && p === '/api/discounts') {
      const s = need(req, res, ADM); if (!s) return;
      const email = normEmail(b.email), kind = b.kind, value = Math.round(Number(b.value)), months = b.months === 'todas' || b.months === 0 || b.months === '0' ? 0 : b.months !== undefined ? Math.round(Number(b.months)) : b.scope === 'siempre' ? 0 : 1, note = String(b.note || '').trim().slice(0, 300), base = settings().tarifa;
      if (!email) return json(res, 400, { error: 'Escribe el correo del cliente' });
      if (kind !== 'pct' && kind !== 'fijo' && kind !== 'precio') return json(res, 400, { error: 'Elige el tipo de descuento o de precio' });
      if (kind === 'precio' && !(value >= 10000 && value <= 2e7)) return json(res, 400, { error: 'El precio especial debe estar entre $10.000 y $20.000.000 por mes' });
      if (kind === 'pct' && !(value >= 1 && value <= 90)) return json(res, 400, { error: 'El porcentaje debe estar entre 1 y 90' });
      if (kind === 'fijo' && !(value >= 1000 && value <= base - 1000)) return json(res, 400, { error: 'El valor a descontar debe ser mayor a $1.000 y menor que la tarifa' });
      if (!(months >= 0 && months <= 24)) return json(res, 400, { error: 'Elige a cuántas mensualidades aplica' });
      const scope = months === 1 ? 'primero' : 'siempre';
      if (note.length < 3) return json(res, 400, { error: 'Escribe qué se pactó con el cliente' });
      const t = now(); run('update discounts set revoked_at=?, revoked_by=? where email=? and revoked_at is null', t, s.user_id, email);
      const r = run('insert into discounts(email,kind,value,scope,months,note,created_by,created_at) values(?,?,?,?,?,?,?,?)', email, kind, value, scope, months || null, note, s.user_id, t);
      audit(s.user_id, 'discount_set', String(r.lastInsertRowid), ip, { email, kind, value, months });
      return json(res, 200, { ok: true, id: Number(r.lastInsertRowid) });
    }
    let dm;
    if (m === 'POST' && (dm = p.match(/^\/api\/discounts\/(\d+)\/revoke$/))) {
      const s = need(req, res, ADM); if (!s) return;
      const r = run('update discounts set revoked_at=?, revoked_by=? where id=? and revoked_at is null', now(), s.user_id, Number(dm[1]));
      if (!r.changes) return json(res, 404, { error: 'No encontrado' });
      audit(s.user_id, 'discount_revoked', dm[1], ip); return json(res, 200, { ok: true });
    }
    if (m === 'GET' && p === '/api/backup/status') {
      const s = need(req, res, ADM); if (!s) return;
      const last = get("select ts from audit where action='backup_downloaded' order by id desc limit 1");
      return json(res, 200, { last_download: last ? last.ts : null, auto: BK.list(dataDir) });
    }
    if (m === 'GET' && p === '/api/backup/download') {
      const s = need(req, res, ADM); if (!s) return;
      if (!hit('bk:' + s.user_id, 5, 36e5)) return json(res, 429, { error: 'Demasiadas descargas seguidas. Intenta en una hora.' });
      const tmp = path.join(dataDir, 'tmp'); fs.mkdirSync(tmp, { recursive: true, mode: 0o700 });
      const out = path.join(tmp, 'bk-' + S.rnd(8) + '.mvbak'); let info;
      try { info = BK.create(db, dataDir, out); } catch (e) { console.error(e); return json(res, 500, { error: 'No se pudo crear el respaldo' }); }
      audit(s.user_id, 'backup_downloaded', s.email, ip, { files: info.files });
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': fs.statSync(out).size, 'Content-Disposition': `attachment; filename="metavyx-respaldo-${new Date().toISOString().slice(0, 10)}.mvbak"`, 'Cache-Control': 'no-store' });
      const st = fs.createReadStream(out); st.on('close', () => fs.rmSync(out, { force: true })); return st.pipe(res);
    }
    if (m === 'GET' && p === '/api/settings') {
      const s = need(req, res, ADM); if (!s) return;
      return json(res, 200, settings());
    }
    if (m === 'POST' && p === '/api/settings') {
      const s = need(req, res, ADM); if (!s) return;
      const tarifa = Math.round(Number(b.tarifa)), correo = normEmail(b.correo);
      const canales = Array.isArray(b.canales) ? b.canales.slice(0, 6).map(c => ({ nom: String(c.nom || '').trim().slice(0, 60), num: waNorm(c.num), disp: c.disp === true })).filter(c => c.nom || c.num) : null; // se ignoran filas vacías
      if (!(tarifa >= 1000 && tarifa <= 1e8) || !correo || !canales || canales.some(c => !c.nom || c.num.length < 10)) return json(res, 400, { error: 'Revisa la tarifa, el correo y los canales (nombre y número)' });
      const mw = waNorm(b.medico_wa), mn = String(b.medico_nom || '').trim().slice(0, 60);
      if (mw && mw.length < 10) return json(res, 400, { error: 'Revisa el WhatsApp de la médica (10 dígitos, o con indicativo de país)' });
      const up = (k, v) => run('insert into settings(key,value) values(?,?) on conflict(key) do update set value=excluded.value', k, v);
      const cu = b.cuenta && typeof b.cuenta === 'object' ? { banco: String(b.cuenta.banco || '').trim().slice(0, 60), tipo: String(b.cuenta.tipo || '').trim().slice(0, 30), numero: String(b.cuenta.numero || '').replace(/[^\d-]/g, '').slice(0, 30), titular: String(b.cuenta.titular || '').trim().slice(0, 80) } : null;
      if (!cu || !cu.banco || !cu.numero || !cu.titular) return json(res, 400, { error: 'Completa banco, número de cuenta y titular' });
      up('medico_wa', JSON.stringify(mw)); up('medico_nom', JSON.stringify(mn)); up('tarifa', String(tarifa)); up('correo', correo); up('canales', JSON.stringify(canales)); up('cuenta', JSON.stringify(cu));
      audit(s.user_id, 'settings_changed', 'tarifa/correo/canales', ip, { tarifa });
      return json(res, 200, settings());
    }
    return json(res, 404, { error: 'No encontrado' });
  }

  const server = http.createServer(async (req, res) => {
    const ip = (trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress;
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('X-Frame-Options', 'DENY');
    if (secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    try {
      const url = new URL(req.url, 'http://x'), p = url.pathname;
      if (p.startsWith('/api/')) {
        res.setHeader('Cache-Control', 'no-store');
        if (req.method === 'POST') { // anti-CSRF: el origen debe ser este mismo sitio
          const org = req.headers.origin; if (org && new URL(org).host !== req.headers.host) return json(res, 403, { error: 'Origen no permitido' });
        }
        return await api(req, res, p, ip);
      }
      if (req.method !== 'GET') return json(res, 405, { error: 'Método no permitido' });
      const f = path.normalize(path.join(pub, p === '/' ? 'inicio.html' : (p === '/app' || p === '/equipo') ? 'index.html' : p === '/instalar' ? 'instalar.html' : p));
      if (!f.startsWith(pub + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('No encontrado'); }
      const hd = { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }; if (p === '/sw.js') { hd['Cache-Control'] = 'no-cache'; hd['Service-Worker-Allowed'] = '/'; } if (p === '/app' || p === '/equipo') hd['X-Robots-Tag'] = 'noindex, nofollow';
      // Estáticos: ETag + compresión gzip (en memoria) para texto; así la app pesa ~4 veces menos y carga rápido en datos móviles
      const st = fs.statSync(f), ext = path.extname(f), tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
      hd.ETag = tag; if (p !== '/sw.js') hd['Cache-Control'] = ['.png', '.jpg', '.svg', '.ico', '.woff2'].includes(ext) ? 'public, max-age=86400' : 'no-cache';
      if (req.headers['if-none-match'] === tag) { res.writeHead(304, hd); return res.end(); }
      if (['.js', '.css', '.html', '.svg', '.json', '.webmanifest'].includes(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) {
        const k = f + tag; let z = GZ.get(k); if (!z) { if (GZ.size > 60) GZ.clear(); z = require('zlib').gzipSync(fs.readFileSync(f), { level: 9 }); GZ.set(k, z); }
        hd['Content-Encoding'] = 'gzip'; hd['Vary'] = 'Accept-Encoding'; hd['Content-Length'] = z.length; res.writeHead(200, hd); return res.end(z);
      }
      res.writeHead(200, hd); fs.createReadStream(f).pipe(res);
    } catch (e) {
      if (e.code === 413 || e.code === 400) return json(res, e.code, { error: 'Solicitud no válida' });
      console.error(e); json(res, 500, { error: 'Error interno' });
    }
  });
  const autoBackup = () => { try { const n = BK.auto(db, dataDir); if (n) audit(null, 'backup_auto', n); } catch (e) { console.error('Copia automática falló:', e.message); } };
  const safeJob = f => () => Promise.resolve().then(f).catch(e => console.error('Tarea programada falló:', e.message));
  if (!env.NO_JOBS) { setTimeout(safeJob(runReminders), 15e3).unref(); setInterval(safeJob(runReminders), 36e5).unref(); setTimeout(safeJob(runRecordatorios), 20e3).unref(); setInterval(safeJob(runRecordatorios), 6e5).unref(); setTimeout(autoBackup, 30e3).unref(); setInterval(autoBackup, 36e5).unref(); } // avisos de vencimiento y copia diaria
  return { runRecordatorios, server, db, mail, runReminders, autoBackup, dir: dataDir };
}
module.exports = { createApp };

if (require.main === module) {
  const { server, db } = createApp();
  // SOLO PRUEBAS (hosting sin disco): crea cuentas del equipo al arrancar si faltan. Quita estas variables al pasar a producción.
  const bp = process.env.BOOTSTRAP_PASSWORD;
  if (bp) for (const [role, key] of [['equipo', 'BOOTSTRAP_EQUIPO'], ['asesor', 'BOOTSTRAP_ASESOR'], ['admin', 'BOOTSTRAP_ADMIN']]) {
    const em = String(process.env[key] || '').trim().toLowerCase();
    if (em && !db.prepare('select 1 from users where email=?').get(em)) require('./db').addUser(db, { role, email: em, name: process.env[key + '_NOMBRE'] || '', password: bp }).then(() => console.log('Cuenta de prueba creada:', role, em));
  }
  const port = process.env.PORT || 3000;
  server.listen(port, () => { console.log(`Metavyx en http://localhost:${port}`); if (!SG.APROBADA && !process.env.QUIET) console.warn('AVISO: la guía de síntomas (src/sintomas.js) está en BORRADOR pendiente de aprobación médica. Revísala con tu médica antes de recibir pacientes reales.'); });
}
