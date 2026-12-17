'use strict';
const $app = document.getElementById('app');
const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Indicadores de carga: una barra fina arriba (si tarda más de 150 ms) y el botón que originó la acción queda «ocupado»
const LD = { n: 0, t: 0, el: null }, CLK = { b: null, t: 0 };
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); CLK.b = b; CLK.t = performance.now(); }, true);
const ldBar = () => LD.el || (LD.el = Object.assign(document.body.appendChild(document.createElement('div')), { id: 'ld', ariaHidden: 'true' }));
const api = async (path, body) => {
  const btn = CLK.b && performance.now() - CLK.t < 40 && !CLK.b.closest('.ni,.tab,.burger,.seg,[data-pt],[data-t]') && !CLK.b.hasAttribute('aria-busy') ? CLK.b : null;
  if (btn) btn.setAttribute('aria-busy', 'true');
  if (++LD.n === 1) LD.t = setTimeout(() => ldBar().classList.add('on'), 150);
  try {
    const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
    let d = {}; try { d = await r.json(); } catch {}
    return { ok: r.ok, status: r.status, d };
  } finally {
    if (btn) btn.removeAttribute('aria-busy');
    if (--LD.n === 0) { clearTimeout(LD.t); if (LD.el) LD.el.classList.remove('on'); }
  }
};
// Transición breve al cambiar de sección (no al guardar ni al recargar los mismos datos)
let ENTER = false;
const enterNext = () => { ENTER = true; };
// Marca del acceso: el nombre en mayúsculas espaciadas y el dial de 30 días como fondo decorativo
const brandMark = () => '<span class="wordmark">Metavyx</span>' + ring(12, 30, '', '').replace('role="img" aria-label=" "', 'aria-hidden="true" focusable="false"');
const authPage = (h, sub, inner) => {
  $app.classList.remove('wide', 'shellm'); $app.classList.add('authm'); document.body.classList.add('lg');
  $app.innerHTML = `<div class="auth"><div class="auth-brand">${brandMark()}<h1>${h}</h1><p class="sub">${sub || ''}</p><ul class="perks"><li>Puedes pausar cuando quieras: lo que guardes queda listo</li><li>Tus datos de salud se guardan cifrados</li><li>Sin cobros automáticos ni permanencia</li></ul></div><div class="auth-form">${inner}</div></div>`;
};
const head = (t, s) => `<img class="logo" src="/logo.jpg" alt="Metavyx"><h1>${t}</h1><p class="sub">${s || ''}</p>`;
const S = { mode: 'p', step: 0, email: '', pending: '', err: '' };

const zonaEquipo = () => location.pathname === '/equipo';
function login() {
  S.mode = zonaEquipo() ? 't' : 'p'; document.body.classList.toggle('team', S.mode === 't'); document.body.classList.remove('coach'); $app.classList.remove('wide'); $app.classList.add('authm'); document.body.classList.add('lg');
  const e = S.err ? `<p class="err">${esc(S.err)}</p>` : '';
  let f = '';
  if (S.mode === 'p' && S.step === 0) f = `<label for="e">Tu correo</label><input id="e" type="email" autocomplete="email" autocapitalize="none" value="${esc(S.email)}"><label for="pw">Tu contraseña</label><input id="pw" type="password" autocomplete="current-password"><label class="chk"><input type="checkbox" id="vp"> Ver contraseña</label><button id="go">Entrar</button><button class="alt" id="nuevo">Soy nuevo: crear mi cuenta</button><p class="note" style="margin:14px 0 6px">¿No recuerdas tu contraseña? Te enviamos un código al correo.</p><button class="alt" id="cod">Olvidé mi contraseña</button>`;
  if (S.mode === 'p' && S.step === 3) f = `<p><b>Crea tu cuenta</b> con tu correo y una contraseña. Nada más.</p><label for="e">Tu correo</label><input id="e" type="email" autocomplete="email" autocapitalize="none" value="${esc(S.email)}"><label for="np">Crea tu contraseña</label><input id="np" type="password" autocomplete="new-password"><p class="note">Usa algo fácil de recordar: dos o tres palabras, como el nombre de tu mascota y tu barrio. Mínimo 8 caracteres.</p><label class="chk"><input type="checkbox" id="vp"> Ver contraseña</label><button id="go">Crear cuenta y entrar</button><button class="alt" id="back">Ya tengo cuenta</button>`;
  if (S.mode === 'p' && S.step === 1) f = `<p>Te enviamos un código de 6 dígitos a <b>${esc(S.email)}</b>.</p><label for="c">Código</label><input id="c" inputmode="numeric" maxlength="6" autocomplete="one-time-code"><button id="go">Entrar</button><button class="alt" id="back">Cambiar correo</button>`;
  if (S.mode === 'p' && S.step === 2) f = `<p><b>Crea tu contraseña</b> y la próxima vez entras sin código.</p><p class="note">Usa algo fácil de recordar: dos o tres palabras, como el nombre de tu mascota y tu barrio. Mínimo 8 caracteres.</p><label for="np">Contraseña nueva</label><input id="np" type="password" autocomplete="new-password"><label class="chk"><input type="checkbox" id="vp"> Ver contraseña</label><button id="go">Guardar y entrar</button><button class="alt" id="skip">Ahora no</button>`;
  if (S.mode === 't' && S.step === 0) f = `<label for="e">Correo del equipo</label><input id="e" type="email" value="${esc(S.email)}"><label for="pw">Contraseña</label><input id="pw" type="password" autocomplete="current-password"><button id="go">Continuar</button>`;
  if (S.mode === 't' && S.step === 1) f = (S.setup ? `<p><b>Activa la verificación en dos pasos.</b> En tu app autenticadora agrega una cuenta manual con esta clave:</p><p><code>${esc(S.secret)}</code></p>` : '<p>Escribe el código de tu aplicación autenticadora.</p>') + `<label for="c">Código de 6 dígitos</label><input id="c" inputmode="numeric" maxlength="6">` + (S.setup ? '' : '<label style="display:flex;gap:8px;align-items:flex-start;color:inherit;font-size:.9rem"><input type="checkbox" id="tr" style="width:auto;margin-top:4px"><span>Confiar en este dispositivo por 30 días (solo en computadores tuyos)</span></label>') + '<button id="go">Entrar</button>';
  const equipo = S.mode === 't';
  const marca = equipo
    ? `<div class="zone">Zona interna del equipo</div><h1>Acceso del equipo</h1><p class="sub">Solo para el equipo de Metavyx. Entras con tu correo y tu contraseña.</p>`
    : `<h1>Bienvenido a Metavyx</h1><p class="sub">Ciencia para una versión más saludable de ti.</p><ul class="perks"><li>Entras solo con tu correo y tu contraseña</li><li>Tus datos de salud se guardan cifrados</li><li>Sin cobros automáticos ni permanencia</li></ul>`;
  const pie = equipo ? `<p class="note">¿Eres paciente? <a href="/app">Entra por aquí</a>.</p>` : `<p class="note"><a href="/">← Volver al inicio</a></p>`;
  $app.innerHTML = `<div class="auth"><div class="auth-brand">${brandMark()}${marca}</div><div class="auth-form"><div class="card"><h2>${equipo ? 'Ingresar' : 'Ingresa a tu cuenta'}</h2>${f}${e}</div>${pie}</div></div>`;
  const back = document.getElementById('back'); if (back) back.onclick = () => { S.step = 0; S.err = ''; login(); };
  const cod = document.getElementById('cod'); if (cod) cod.onclick = async () => { S.email = (document.getElementById('e') || {}).value || ''; S.err = ''; S.reset = true; const r = await api('/api/auth/patient/request', { email: S.email }); if (r.ok) S.step = 1; else S.err = r.d.error || 'Error'; login(); };
  const nuevo = document.getElementById('nuevo'); if (nuevo) nuevo.onclick = () => { S.email = (document.getElementById('e') || {}).value || ''; S.step = 3; S.err = ''; login(); };
  const skip = document.getElementById('skip'); if (skip) skip.onclick = () => { S.reset = false; home(); };
  const vp = document.getElementById('vp'); if (vp) vp.onchange = () => { const i = document.getElementById('np') || document.getElementById('pw'); if (i) i.type = vp.checked ? 'text' : 'password'; };
  document.getElementById('go').onclick = async () => {
    const v = id => (document.getElementById(id) || {}).value || '';
    S.err = '';
    if (S.mode === 'p' && S.step === 0) { S.email = v('e'); if (!v('pw')) S.err = 'Escribe tu contraseña. Si eres nuevo, toca «Soy nuevo: crear mi cuenta».'; else { const r = await api('/api/auth/patient/login', { email: S.email, password: v('pw') }); if (r.ok) return home(); S.err = r.d.error || 'No pudimos entrar. Intenta de nuevo.'; } }
    else if (S.mode === 'p' && S.step === 3) { S.email = v('e'); const r = await api('/api/auth/patient/register', { email: S.email, password: v('np') }); if (r.ok) return home(); S.err = r.d.error || 'No pudimos crear la cuenta.'; }
    else if (S.mode === 'p' && S.step === 1) { const r = await api('/api/auth/patient/verify', { email: S.email, code: v('c') }); if (r.ok) { if (r.d.has_password && !S.reset) return home(); S.step = 2; S.err = ''; return login(); } S.err = r.d.error || 'Error'; }
    else if (S.mode === 'p') { const r = await api('/api/auth/patient/password', { new: v('np') }); if (r.ok) { S.reset = false; return home(); } S.err = r.d.error || 'No pudimos guardar la contraseña.'; }
    else if (S.step === 0) { S.email = v('e'); const r = await api('/api/auth/team/login', { email: S.email, password: v('pw') }); if (r.ok && r.d.trusted) return home(); if (r.ok) { Object.assign(S, { step: 1, pending: r.d.pending, setup: r.d.setup, secret: r.d.secret }); } else S.err = r.d.error || 'Error'; }
    else { const r = await api('/api/auth/team/totp', { pending: S.pending, code: v('c'), trust: !!(document.getElementById('tr') || {}).checked }); if (r.ok) return home(); S.err = r.d.error || 'Error'; }
    login();
  };
}


const $ = id => document.getElementById(id);
const fmt = t => t ? new Date(t).toLocaleString('es-CO') : '—';
const cop = n => '$' + Number(n).toLocaleString('es-CO') + ' COP';
const precio = py => { const p = py.price; if (!p || !p.discount) return cop(py.cfg.tarifa); const d = p.discount;
  if (d.kind === 'precio') return `${cop(p.final)}</b> <span class="pill ok">Precio acordado con tu equipo${d.months === 1 ? ' · primera mensualidad' : d.months > 1 ? ' · primeras ' + d.months + ' mensualidades' : ''}</span><b>`;
  const t = d.kind === 'pct' ? d.value + ' %' : cop(d.value);
  return `<s style="color:var(--mute)">${cop(p.list)}</s> ${cop(p.final)}</b> <span class="pill ok">Descuento pactado ${t}${d.months === 1 ? ' · primera mensualidad' : d.months > 1 ? ' · primeras ' + d.months + ' mensualidades' : ''}</span><b>`; };
const wide = on => { $app.classList.remove('authm', 'shellm'); document.body.classList.remove('lg'); $app.classList.toggle('wide', on); };
async function logout() { await pushUnsub(); await api('/api/auth/logout', {}); Object.assign(S, { step: 0, err: '', reset: false }); wide(false); login(); }

async function home() {
  const me = await api('/api/me'); if (!me.ok) { wide(false); return login(); }
  const u = me.d;
  const esEquipo = u.role !== 'paciente'; // cada rol vive en su propia dirección: pacientes en /app, equipo en /equipo
  if (esEquipo && location.pathname !== '/equipo') history.replaceState(null, '', '/equipo');
  if (!esEquipo && location.pathname === '/equipo') history.replaceState(null, '', '/app');
  document.body.classList.toggle('team', esEquipo);
  if (u.must_change) {
    wide(false);
    authPage('Crea tu contraseña', 'Por seguridad, cambia la contraseña temporal.', `<div class="card"><h2>Nueva contraseña</h2><label for="a">Contraseña actual</label><input id="a" type="password"><label for="n">Nueva contraseña (mínimo 12 caracteres)</label><input id="n" type="password"><button id="go">Guardar</button><p class="err" id="er"></p></div>`);
    $('go').onclick = async () => { const r = await api('/api/auth/password', { current: $('a').value, new: $('n').value }); if (r.ok) home(); else $('er').textContent = r.d.error || 'Error'; };
    return;
  }
  if (u.role === 'paciente') return patientHome(u);
  return teamHome(u);
}

/* ================= PACIENTE: ingreso paso a paso ================= */
const P = { step: 0, data: {}, consents: [], L: null, completed: false, err: '', view: 'ingreso' };

/* ---- barra lateral (computador) / menú desplegable (celular) ---- */
const ICO = { cuentas: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5.5a3 3 0 010 5.5M17.5 14.5c2 .6 3.5 2.6 3.5 5.5"/>', general: '<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', salir: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9"/>', plan: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', registro: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', avance: '<path d="M4 19V5M4 19h16M8 15l4-5 3 3 5-7"/>', ficha: '<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/>', pagos: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>', privacidad: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', ingresos: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6"/><circle cx="17" cy="9" r="2.5"/>', alertas: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4"/>', descuentos: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1"/>', ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M5.6 18.4l2-2M16.4 7.6l2-2"/>', actividad: '<path d="M4 6h16M4 12h10M4 18h6"/>', aplicacion: '<path d="M4 20l5-5M13 6l5 5M11 8l5 5-6 6-5-5zM15 4l5 5"/>', sintomas: '<path d="M14 14.8V5a2 2 0 10-4 0v9.8a4 4 0 104 0z"/>', cardio: '<path d="M3 12h4l2-6 4 12 2-6h6"/>', texto: '<path d="M4 19l5-14 5 14M6 14h6M16 19l3-8 3 8M17 16h4"/>', recordatorios: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l3 2M5 4l-2 2M19 4l2 2"/>' };
const ico = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICO[k] || ''}</svg>`;
function shell({ items, cur, attr, who, sub, body, extra = '' }) {
  const enter = ENTER; if (ENTER) { ENTER = false; setTimeout(() => { const c = document.querySelector('.content'); if (c) c.removeAttribute('data-enter'); }, 500); }
  const label = (items.find(i => i[0] === cur) || [0, ''])[1];
  $app.classList.remove('authm'); document.body.classList.remove('lg'); $app.classList.add('shellm'); document.body.classList.toggle('coach', attr === 't' && sub === 'Entrenador'); document.body.classList.toggle('admin', attr === 't' && sub === 'Administrativa');
  return `<div class="shell"><header class="mtop"><button class="burger" id="burger" type="button" aria-label="Abrir menú" aria-expanded="false">${ico('menu')}</button><b>${esc(label)}</b></header><div class="scrim" id="scrim" hidden></div>
  <aside class="side" id="side"><div class="sbrand"><span class="wordmark">Metavyx</span></div><div class="who"><b>${who}</b><span>${esc(sub)}</span></div>
  <nav aria-label="Menú">${items.map(([k, l, n]) => k[0] === '_' ? `<p class="nav-h">${l}</p>` : `<button class="ni ${cur === k ? 'on' : ''}" ${cur === k ? 'aria-current="page" ' : ''}data-${attr}="${k}">${ico(k)}<span>${l}</span>${n ? `<em>${n}</em>` : ''}</button>`).join('')}</nav>
  <div class="sfoot">${extra}<button class="ni" id="tam" type="button" aria-label="Cambiar el tamaño del texto">${ico('texto')}<span>Tamaño del texto</span></button><button class="ni" id="out">${ico('salir')}<span>Salir</span></button></div></aside>
  <section class="content"${enter ? ' data-enter' : ''} aria-label="${esc(label)}"><h1 class="ptitle" id="ptitle" tabindex="-1">${esc(label)}</h1>${body}</section></div>`;
}
// Accesibilidad: tamaño del texto (se recuerda en este dispositivo), foco al cambiar de sección y avisos para lectores de pantalla
const TAMS = [['100%', 'normal'], ['115%', 'grande'], ['130%', 'muy grande']];
const tamGet = () => { try { return Number(localStorage.getItem('mvx-tam')) || 0; } catch { return 0; } };
const tamSet = i => { document.documentElement.style.fontSize = TAMS[i][0]; try { localStorage.setItem('mvx-tam', String(i)); } catch {} };
tamSet(tamGet());
new MutationObserver(() => { document.querySelectorAll('.err:not([role]),.alarm.err:not([role])').forEach(x => x.setAttribute('role', 'alert')); document.querySelectorAll('.ok-t:not([role])').forEach(x => x.setAttribute('role', 'status')); }).observe(document.body, { childList: true, subtree: true });
function bindShell() {
  if ($('tam')) $('tam').onclick = () => { const i = (tamGet() + 1) % TAMS.length; tamSet(i); $('tam').setAttribute('aria-label', 'Tamaño del texto: ' + TAMS[i][1] + '. Toca para cambiarlo'); };
  if (P.focusTitle && $('ptitle')) { P.focusTitle = false; $('ptitle').focus({ preventScroll: true }); document.title = 'Metavyx · ' + $('ptitle').textContent; }
  const b = $('burger'), sd = $('side'), sc = $('scrim'); if (!b) return;
  const close = () => { sd.classList.remove('on'); sc.hidden = true; b.setAttribute('aria-expanded', 'false'); };
  b.onclick = () => { sd.classList.add('on'); sc.hidden = false; b.setAttribute('aria-expanded', 'true'); };
  sc.onclick = close; document.querySelectorAll('.ni').forEach(x => x.addEventListener('click', close));
  // Gesto: deslizar el menú hacia la izquierda lo cierra. Mientras el dedo está abajo, el menú sigue el dedo 1:1; al soltar, decide la distancia o la velocidad.
  let g = null, lastDrag = 0;
  sd.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || !sd.classList.contains('on')) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, dx: 0, v: 0, lx: e.clientX, lt: performance.now() }; });
  sd.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; } if (dx > -10) return; g.on = true; sd.setPointerCapture(e.pointerId); sd.style.transition = 'none'; }
    const t = performance.now(); g.v = (e.clientX - g.lx) / Math.max(1, t - g.lt); g.lx = e.clientX; g.lt = t; g.dx = Math.min(0, dx);
    sd.style.transform = `translateX(${g.dx}px)`; sc.style.opacity = String(1 + g.dx / sd.offsetWidth);
  });
  const release = e => {
    if (!g || e.pointerId !== g.id) return; const d = g; g = null; if (!d.on) return; lastDrag = performance.now();
    sd.style.transition = ''; sd.style.transform = ''; sc.style.opacity = '';
    if (-d.dx > sd.offsetWidth * 0.4 || d.v < -0.5) close();
  };
  sd.addEventListener('pointerup', release); sd.addEventListener('pointercancel', release);
  sd.addEventListener('click', e => { if (performance.now() - lastDrag < 300) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.onkeydown = e => { if (e.key === 'Escape') close(); };
}
async function patientHome(u) {
  wide(false);
  const [l, o, pl] = await Promise.all([api('/api/legal'), api('/api/onboarding'), api('/api/myplan')]);
  if (!l.ok || !o.ok) return login(); P.plan = pl.ok ? pl.d : {}; { const py = await api('/api/mypay'); if (py.ok) P.pay = py.d; } { const lg = await api('/api/logs'); if (lg.ok) { P.logs = lg.d.logs; P.sym = lg.d.sym; } } { const sg = await api('/api/sintomas'); if (sg.ok) P.sg = sg.d; } { const rc = await api('/api/recordatorios'); if (rc.ok) P.rec = rc.d; } P.tab = 'plan';
  P.L = l.d; P.data = o.d.data; P.consents = o.d.consents; P.completed = o.d.completed; P.step = o.d.completed ? 7 : Math.min(o.d.step, 6); P.err = '';
  drawPatient(u);
  // De vuelta de la pasarela: el aviso del pago puede tardar unos segundos; se consulta hasta confirmarlo
  if (/[?&]pago=/.test(location.search) && P.completed) {
    history.replaceState(null, '', '/app'); P.tab = 'pagos'; P.msg = 'Estamos confirmando tu pago…'; drawPatient(u);
    let n = 0; const t = setInterval(async () => {
      const py = await api('/api/mypay'); if (py.ok) P.pay = py.d; n++;
      if (!py.ok || py.d.status.state !== 'pendiente' || n > 20) { clearInterval(t); const r = await api('/api/myplan'); if (r.ok) P.plan = r.d; P.msg = py.ok && py.d.status.state !== 'pendiente' ? 'Pago confirmado.' : ''; drawPatient(u); }
    }, 3000);
  }
}
const trPending = () => !!(P.data.tr_req && (!P.data.tr_at || P.data.tr_at < P.data.tr_req));
const accepted = k => P.consents.some(c => c.kind === k);
const inp = (k, label, type = 'text', ph = '') => `<label for="f_${k}">${label}</label><input id="f_${k}" data-k="${k}" type="${type}" value="${esc(P.data[k] ?? '')}" placeholder="${esc(ph)}"${type === 'number' ? ' step="any" inputmode="decimal"' : ''}>`;
const area = (k, label) => `<label for="f_${k}">${label}</label><textarea id="f_${k}" data-k="${k}" rows="3">${esc(P.data[k] ?? '')}</textarea>`;
const chk = (k, label) => `<label class="chk"><input type="checkbox" data-k="${k}" ${P.data[k] ? 'checked' : ''}><span>${label}</span></label>`;
// La rutina trae nombres como «Martes · Espalda y bíceps»: el día de la semana real ya sale arriba, así que se quita para no contradecirlo
const diaNom = n => String(n || '').replace(/^\s*(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\s*[·\-–—:]*\s*/i, '') || String(n || '');
const NOMED = m => m === 'ninguno' || m === 'otros'; // sin medicamento semanal que registrar aquí
const sel = (k, label, opts) => `<label for="f_${k}">${label}</label><select id="f_${k}" data-k="${k}"><option value="">Selecciona</option>${opts.map(([v, t]) => `<option value="${v}" ${P.data[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
const consent = k => { const c = P.L.consents.find(x => x.kind === k), ok = accepted(k); return `<label class="chk"><input type="checkbox" data-c="${k}" ${ok ? 'checked disabled' : ''}><span>${esc(c.label)}${ok ? ' <em class="note">(aceptado)</em>' : ''}</span></label>`; };
const doc = (key, open) => { const d = P.L.docs[key]; return `<details ${open ? 'open' : ''}><summary>${esc(d.title)}</summary><div class="legal">${d.html}</div></details>`; };

function stepBody(i) {
  const F = P.L.form;
  if (i === 0) return `<p>Vamos paso a paso. Te tomará unos 5 minutos y puedes pausar cuando quieras: lo que guardes queda listo para seguir después.</p><p>Antes de empezar necesitamos tu autorización para tratar tus datos de salud con fines de seguimiento.</p>${doc('politica')}${consent('datos')}`;
  if (i === 1) return `<div class="legal">${P.L.docs.informado.html}</div>${consent('inf')}`;
  if (i === 2) return inp('nombre', 'Nombre completo') + inp('doc', 'Documento de identidad') + inp('nac', 'Fecha de nacimiento', 'date') + inp('cel', 'Celular', 'tel') + `<p class="note">Tu correo de acceso es <b>${esc(P.email)}</b>.</p><p>¿Por dónde quieres recibir avisos?</p>` + chk('n_mail', 'Correo electrónico') + chk('n_sms', 'SMS') + chk('n_wa', 'WhatsApp (una persona del equipo te escribe)') + consent('notif') + consent('coach');
  if (i === 3) return inp('peso', 'Peso (kg)', 'number') + inp('talla', 'Altura (cm)', 'number') + inp('cint', 'Cintura (cm)', 'number') + sel('med', 'Medicamento que usas', F.meds) + (P.data.med === 'otros' ? inp('med_otro', 'Escribe el medicamento que usas') + '<p class="note">Tu médica lo revisará. Por ahora no registramos aplicaciones de este medicamento en la app.</p>' : '') + (P.data.med === 'ninguno' ? '<p class="note">Está bien: podrás registrar tu medicamento más adelante si empiezas uno.</p>' : inp('dosis', 'Dosis y fecha de inicio')) + (['noap', 'reta'].includes(P.data.med) ? `<div class="alarm">${esc(P.L.limit)}</div>${consent('lim')}` : '');
  if (i === 4) return `<p class="note">Marca lo que aplique. Si marcas alguno, tu médica te pedirá una valoración presencial antes de empezar.</p>` + F.exc.map((x, j) => chk('x' + j, esc(x))).join('');
  if (i === 5) return sel('nivel', 'Tu nivel de actividad actual', F.niveles) + F.pq.map((x, j) => chk('q' + j, esc(x))).join('') + area('obj', 'Tus objetivos');
  if (i === 6) return `<div class="alarm">${P.L.docs.alerta.html}</div>${consent('alerta')}${doc('terminos')}${consent('pago')}${consent('inicio')}${accepted('coach') ? '' : consent('coach')}`;
  return '';
}
function drawPatient(u) {
  P.email = u.email;
  const n = P.L.form.steps.length, i = P.step;
  let body;
  if (i >= 7) {
    body = patientTabs();
  } else {
    body = `<div class="card"><p class="note">Paso ${i + 1} de ${n}</p><div class="bar"><div style="width:${(i + 1) / n * 100}%"></div></div><h2>${esc(P.L.form.steps[i].t)}</h2>${stepBody(i)}${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}<div class="row">${i ? '<button class="alt" id="bk">Atrás</button>' : ''}<button id="nx">${i === 6 ? 'Aceptar y terminar' : [0, 1, 2].includes(i) ? 'Aceptar y continuar' : 'Continuar'}</button></div></div>`;
  }
  if (i >= 7) $app.innerHTML = shell({ items: PT.map(([k, l]) => [k, l]), cur: P.tab, attr: 'pt', who: 'Hola' + (P.data.nombre ? ', ' + esc(P.data.nombre.split(' ')[0]) : ''), sub: u.email, body });
  else authPage('Hola' + (P.data.nombre ? ', ' + esc(P.data.nombre.split(' ')[0]) : ''), esc(u.email), body + '<p><button class="alt" id="out" style="max-width:200px">Salir</button></p>');
  $('out').onclick = logout;
  document.querySelectorAll('[data-k]').forEach(el => el.onchange = el.oninput = () => {
    const k = el.dataset.k; P.data[k] = el.type === 'checkbox' ? el.checked : el.value;
    if (k === 'med' || k === 'supl') { const pos = window.scrollY; drawPatient(u); window.scrollTo(0, pos); }
  });
  if (i >= 7) { bindTabs(u); bindShell(); }
  if ($('bk')) $('bk').onclick = () => { P.step--; P.err = ''; drawPatient(u); window.scrollTo(0, 0); };
  if ($('nx')) $('nx').onclick = async () => {
    const accept = [...document.querySelectorAll('[data-c]')].filter(c => c.checked && !c.disabled).map(c => c.dataset.c);
    const r = await api('/api/onboarding/save', { step: i, data: P.data, accept });
    if (!r.ok) { P.err = r.d.error || 'No se pudo guardar'; return drawPatient(u); }
    P.consents = r.d.consents; P.err = ''; P.step = r.d.completed && i >= 6 ? 7 : i + 1; drawPatient(u); window.scrollTo(0, 0);
  };
}


/* ===== Archivos: ayudas compartidas ===== */
const ACC = '.pdf,.jpg,.jpeg,.png,.webp,.mp4,.mov,.docx,.xlsx,.txt';
const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const fileRows = (files, canRemove) => files.length ? files.map(f => `<div class="file"><a href="/api/files/${f.id}" download>${esc(f.name)}</a><span class="note">${size(f.size)} · ${fmt(f.ts)} · ${esc(f.by)}</span>${canRemove ? `<button class="alt sm" data-rm="${f.id}">Retirar</button>` : ''}</div>`).join('') : '<p class="note">Aún no hay archivos.</p>';
async function sendFiles(input, sec, patientId, msgEl) { // sube uno por uno; muestra el resultado
  const out = []; msgEl.className = 'note'; msgEl.textContent = 'Subiendo…';
  for (const f of input.files) {
    const r = await fetch('/api/files', { method: 'POST', credentials: 'same-origin', headers: { 'X-Filename': encodeURIComponent(f.name), 'X-Sec': sec, ...(patientId ? { 'X-Patient': String(patientId) } : {}) }, body: f });
    let d = {}; try { d = await r.json(); } catch {}
    if (!r.ok) { msgEl.className = 'err'; msgEl.textContent = `${f.name}: ${d.error || 'no se pudo subir'}`; return false; }
    out.push(f.name); P.lastFile = d.id;
  }
  msgEl.className = 'note ok-t'; msgEl.textContent = out.length ? 'Listo: ' + out.join(', ') : ''; return out.length > 0;
}
const zone = (sec, label, hint) => `<label for="up_${sec}">${label}</label>${hint ? `<div class="note">${hint}</div>` : ''}<input type="file" id="up_${sec}" data-up="${sec}" multiple accept="${ACC}"><p data-upmsg="${sec}" class="note"></p>`;

/* ===== Paciente: pestañas después del ingreso ===== */
P.tab = 'plan'; P.logs = []; P.sym = []; P.msg = ''; P.alarm = false; P.sg = null; P.sres = null; P.sform = null; P.aform = null;
const PT = [['plan', 'Mi plan'], ['aplicacion', 'Aplicación'], ['sintomas', 'Síntomas'], ['cardio', 'Cardio'], ['registro', 'Registro'], ['avance', 'Mi avance'], ['recordatorios', 'Recordatorios'], ['ficha', 'Mi ficha'], ['pagos', 'Pagos'], ['privacidad', 'Privacidad']];
function chart(points) { // points: [{l, v}] en orden cronológico
  if (points.length < 2) return '<p class="note">Con dos registros de peso verás aquí tu evolución.</p>';
  const W = 360, H = 140, pad = 24, vs = points.map(p => p.v), lo = Math.min(...vs) - 1, hi = Math.max(...vs) + 1;
  const x = i => pad + i * (W - 2 * pad) / (points.length - 1), y = v => H - pad - (v - lo) / (hi - lo) * (H - 2 * pad);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Evolución del peso" data-fx="avance-peso"><polyline class="draw" pathLength="1" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${points.map((p, i) => x(i) + ',' + y(p.v)).join(' ')}"/>${points.map((p, i) => `<circle class="dot" cx="${x(i)}" cy="${y(p.v)}" r="3.5" fill="var(--acc)"><title>${esc(p.l)}: ${p.v} kg</title></circle>`).join('')}<text x="${pad}" y="${H - 6}" font-size="10" fill="var(--mute)">${esc(points[0].l)}</text><text x="${W - pad}" y="${H - 6}" font-size="10" fill="var(--mute)" text-anchor="end">${esc(points[points.length - 1].l)}</text><text x="${pad}" y="12" font-size="10" fill="var(--mute)">${hi.toFixed(0)} kg</text><text x="${pad}" y="${H - pad - 4}" font-size="10" fill="var(--mute)">${lo.toFixed(0)} kg</text></svg>`;
}
const wpoints = (logs, first) => [...(first ? [{ l: 'Ingreso', v: Number(first) }] : []), ...[...logs].reverse().filter(l => l.peso).map(l => ({ l: new Date(l.ts).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }), v: l.peso }))];
function patientTabs() {
  const tabs = '';
  let h = '';
  const pm = (P.plan || {}).medico, pc = (P.plan || {}).coach, pf = x => esc(x || 'Pendiente').replace(/\n/g, '<br>');
  if (P.tab === 'plan') h = (trPending() ? '<div class="card" style="margin-bottom:14px"><h2>Tu Personal Coach te pidió un dato</h2><p>Para armar tu plan de acondicionamiento necesita que completes tu perfil de entrenamiento. Te toma unos minutos.</p><button class="sm" data-pt="ficha" style="margin-top:6px">Completar mi perfil</button></div>' : '') + planTop() + (P.plan.locked ? `<div class="alarm"><b>Si tienes una señal de alarma</b>, suspende la siguiente dosis y contacta a la médica o ve a urgencias.</div>` : ((pm || pc) ? `<div class="card"><h2>Tu plan de este mes</h2>${pm ? `<p><b>Foco del mes:</b> ${pf(pm.data.foco)}</p><p><b>Metas de proteína e hidratación:</b> ${pf(pm.data.prot)}</p><p><b>Controles y datos a vigilar:</b> ${pf(pm.data.ctrl)}</p><p><b>Objetivos del mes:</b> ${pf(pm.data.obj)}</p><p class="note">Actualizado el ${fmt(pm.ts)}</p>` : '<p class="note">Tu médica aún está preparando tu plan.</p>'}</div><div class="card" style="margin-top:14px"><h2>Tu rutina con el Personal Coach</h2>${pc ? `${rutinaHtml(pc.data)}<p class="note">Actualizado el ${fmt(pc.ts)}</p>` : '<p class="note">Tu Personal Coach aún está preparando tu plan.</p>'}</div>` : `<div class="card"><h2>Tu ingreso quedó completo</h2><p>Gracias${P.data.nombre ? ', ' + esc(P.data.nombre.split(' ')[0]) : ''}. Tu médica y tu Personal Coach ya pueden ver tu información y están preparando tu plan.</p></div>`) +
    ((P.plan.indicaciones || []).length ? `<div class="card" style="margin-top:14px"><h3>Indicaciones de tu médica</h3>${P.plan.indicaciones.map(t => `<div class="log"><b>${fmt(t.versions[0].ts)}</b> ${esc(t.versions[0].text).replace(/\n/g, '<br>')}${t.versions.length > 1 ? `<details><summary>Cambios anteriores (${t.versions.length - 1})</summary>${t.versions.slice(1).map(v => `<p class="note">${fmt(v.ts)}: ${esc(v.text)}</p>`).join('')}</details>` : ''}</div>`).join('')}</div>` : '') + ((P.plan.material || []).length ? `<div class="card" style="margin-top:14px"><h3>Material de tu equipo</h3>${fileRows(P.plan.material, false)}</div>` : '') +     `<div class="alarm"><b>Si tienes una señal de alarma</b>, suspende la siguiente dosis y contacta a la médica o ve a urgencias.</div>`);
  if (P.tab === 'plan') h += installCard() + pushCard();
  if (P.tab === 'registro' && !(P.pay && P.pay.status.state === 'activo')) h = statusCard();
  else if (P.tab === 'registro') h = `<div class="card"><h2>Registro semanal</h2><label for="rw">Peso (kg)</label><input id="rw" type="number" step="0.1" inputmode="decimal" placeholder="Ej. 92.4"><label class="chk"><input type="checkbox" id="rd" checked><span>Apliqué mi dosis esta semana</span></label><p>¿Tuviste alguno de estos síntomas?</p>${P.sym.map((x, i) => `<label class="chk"><input type="checkbox" class="sy" value="${i}"><span>${esc(x)}</span></label>`).join('')}<label for="rc">Comentarios</label><textarea id="rc" rows="3"></textarea><button id="env">Enviar registro</button>${P.msg ? `<p class="${P.alarm ? '' : 'ok-t'}">${P.alarm ? '' : esc(P.msg)}</p>` : ''}${P.alarm ? urgentCard() : ''}${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}</div><div class="card" style="margin-top:14px"><h3>Tus archivos</h3>${zone('paciente', 'Adjuntar laboratorios, fotos o videos', 'Tu equipo los verá en tu ficha. Máximo 25 MB por archivo.')}${fileRows((P.plan.mis_archivos) || [], false)}</div>`;
  if (P.tab === 'aplicacion') h = vAplicacion();
  if (P.tab === 'sintomas') h = vSintomas();
  if (P.tab === 'cardio') h = vCardio();
  if (P.tab === 'recordatorios') h = vRec();
  if (P.tab === 'avance') { const pts = wpoints(P.logs, P.data.peso); h = `<div class="card"><h2>Tu evolución de peso</h2>${chart(pts)}${pts.length > 1 ? `<p class="note">Del primer al último registro: ${(pts[pts.length - 1].v - pts[0].v).toFixed(1)} kg.</p>` : ''}</div><div class="card" style="margin-top:14px"><h3>Tus registros</h3>${weekly(P.logs).length ? `<div class="tw"><table><tr><th>Fecha</th><th>Peso</th><th>Dosis</th><th>Síntomas</th></tr>${weekly(P.logs).map(l => `<tr><td>${fmt(l.ts)}</td><td>${l.peso || '—'}</td><td>${l.dosis ? 'Sí' : 'No'}</td><td>${l.sint.length || '—'}</td></tr>`).join('')}</table></div>` : '<p class="note">Aún no tienes registros. Haz el primero en la pestaña Registro.</p>'}</div>`; }
  if (P.tab === 'ficha') h = `<div class="card"><h2>Tu perfil de entrenamiento</h2>${trPending() ? '<div class="alarm" style="background:var(--bg);border-color:var(--acc)"><b>Tu Personal Coach te pidió completar este perfil.</b> Con tus respuestas arma tu plan de acondicionamiento. Los campos obligatorios son la edad y tu objetivo general.</div>' : '<p class="note">Cuéntale a tu Personal Coach cómo entrenas y cómo vives. Actualízalo cuando algo cambie.</p>'}${P.L.form.qs.filter(q => q[0] !== 'suplq' || P.data.supl === 'si').map(([k, l, t]) => t === 'area' ? area(k, esc(l)) : t === 'yn' ? sel(k, esc(l), [['si', 'Sí'], ['no', 'No']]) : t === 'rango' ? sel(k, esc(l), P.L.form.rangos[k]) : inp(k, esc(l), t)).join('')}<button id="gf">Guardar cambios</button>${P.msg ? `<p class="ok-t">${esc(P.msg)}</p>` : ''}${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}</div>`;
  if (P.tab === 'pagos') h = payTab();
  if (P.tab === 'privacidad') h = `<div class="card"><h2>Tu privacidad</h2>${doc('politica')}<p class="note">Para ejercer tus derechos o revocar tu autorización, escribe a ${esc(P.L.cfg.correo)}.</p></div><div class="card" style="margin-top:14px"><h3>Lo que has aceptado</h3><table>${P.consents.map(c => `<tr><td>${esc(c.title)}</td><td>v${esc(c.version)}</td><td>${fmt(c.ts)}</td></tr>`).join('')}</table></div><div class="card" style="margin-top:14px">${doc('terminos')}<button class="alt" id="rev">Revisar o corregir mis respuestas del ingreso</button></div>`;
  return tabs + h;
}

/* ---- Aplicación del medicamento y síntomas ---- */
const weekly = logs => logs.filter(l => !l.tipo);
const SINT_NOM = { cabeza: 'Dolor de cabeza', nauseas: 'Náuseas', vomito: 'Vómito', mareo: 'Mareo', estrenimiento: 'Estreñimiento', diarrea: 'Diarrea', agriera: 'Agriera, llenura o eructos', cansancio: 'Cansancio', piel: 'Enrojecimiento o picazón donde te inyectas', cabello: 'Caída del cabello', apetito: 'Poco apetito', otros: 'Otros' };
const LUG_ORDEN = ['abd_izq', 'abd_der', 'muslo_izq', 'muslo_der', 'brazo_izq', 'brazo_der'];
const LUG_NOM = { abd_izq: 'Abdomen izquierdo', abd_der: 'Abdomen derecho', muslo_izq: 'Muslo izquierdo', muslo_der: 'Muslo derecho', brazo_izq: 'Brazo izquierdo', brazo_der: 'Brazo derecho' };
const MED_NOM = { tirz: 'Tirzepatida', sema: 'Semaglutida', reta: 'Retatrutida' };
const URG_TXT = 'Acude directamente a urgencias o llama a la línea de emergencias de tu zona.';
const waLink = (num, msg) => { let n = String(num).replace(/\D/g, ''); if (n.length === 10) n = '57' + n; return 'https://wa.me/' + n + (msg ? '?text=' + encodeURIComponent(msg) : ''); };
const medicoBtn = (msg, label, cls = '') => { const m = (P.sg && P.sg.medico) || {}; return m.wa ? `<a class="bt ${cls}" href="${waLink(m.wa, msg)}" target="_blank" rel="noopener">${esc(label)}</a>` : ''; };
const urgentCard = msg => `<div class="urg"><h2>Busca atención ahora</h2><p><b>${esc((P.sg && P.sg.urgencias) || URG_TXT)}</b></p><p>Suspende la siguiente dosis hasta que te valore tu médica. Ya avisamos al equipo.</p>${medicoBtn(msg || 'Hola, tengo una señal de alarma y voy a urgencias.', 'Escribirle a mi médica por WhatsApp', 'danger')}</div>`;
const planActivo = () => !!(P.pay && P.pay.status.state === 'activo');
const primerNombre = () => (P.data && P.data.nombre ? P.data.nombre.split(' ')[0] : '');
function nextAppCard(sinBoton) {
  if (!planActivo()) return '';
  const last = P.logs.find(l => l.tipo === 'aplicacion');
  if (!last && NOMED(P.data.med)) return '';
  if (!last) return `<div class="card"><h2>Tu primera aplicación</h2><p>Registra cuándo te aplicas tu medicamento y aquí verás cuánto falta para la próxima dosis.</p>${sinBoton ? '' : '<button class="sm" data-pt="aplicacion">Registrar aplicación</button>'}</div>`;
  const next = last.fecha + 7 * 864e5, ms = next - Date.now(), a = Math.abs(ms), d = Math.floor(a / 864e5), h = Math.floor(a % 864e5 / 36e5);
  return `<div class="card"><h2>Próxima aplicación</h2><p class="big">${ms < 0 ? 'Atrasada' : d + ' días ' + h + ' horas'}</p><p class="note">${ms < 0 ? 'Te tocaba el ' + fmt(next) : 'Próxima dosis: ' + fmt(next)} · ${esc(String(last.dosis))} mg · ${esc(MED_NOM[last.med] || '')}</p>${sinBoton ? '' : '<button class="sm" data-pt="aplicacion">Registrar aplicación</button>'}</div>`;
}
function vAplicacion() {
  if (!planActivo()) return `<div class="card"><h2>Aplicación</h2><p class="note">Se habilita cuando tu plan esté activo.</p></div>`;
  const apl = P.logs.filter(l => l.tipo === 'aplicacion'), last = apl[0];
  const defMed = last ? last.med : (MED_NOM[P.data.med] ? P.data.med : 'tirz');
  const sug = last ? LUG_ORDEN[(LUG_ORDEN.indexOf(last.lugar) + 1) % LUG_ORDEN.length] : LUG_ORDEN[0];
  const ahora = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16), f = P.aform || {};
  return `${nextAppCard(true)}${!last && P.data.med === 'ninguno' ? '<div class="card" style="margin-bottom:14px"><p>Indicaste que <b>no usas ningún medicamento</b>. Si empiezas uno, ya puedes registrar tu primera aplicación aquí.</p></div>' : ''}<div class="card"><div class="row" style="border:0;padding:0"><h2 style="margin:0">Registrar aplicación</h2><button class="alt sm" data-pt="sintomas" type="button" style="margin-left:auto">${ico('sintomas')} Síntomas</button></div>
  <label for="af">Fecha y hora</label><input id="af" type="datetime-local" value="${esc(f.af || ahora)}" max="${ahora}">
  <label>Medicamento</label><div class="opts">${Object.entries(MED_NOM).map(([k, n]) => `<label class="opt"><input type="radio" name="am" value="${k}" ${k === (f.med || defMed) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
  <label for="ad">Dosis (mg)</label><input id="ad" type="number" step="0.05" min="0.1" max="30" inputmode="decimal" value="${esc(f.dosis !== undefined ? f.dosis : (last ? String(last.dosis) : ''))}" placeholder="Ej. 2.5">
  <label>Lugar de aplicación</label><div class="chips">${LUG_ORDEN.map(k => `<label class="cpill"><input type="radio" name="al" value="${k}" ${k === (f.lugar || sug) ? 'checked' : ''}><span>${LUG_NOM[k]}</span></label>`).join('')}</div>
  <p class="note">Sugerencia para rotar: <b>${LUG_NOM[sug]}</b>${last ? ' · Último lugar usado: ' + LUG_NOM[last.lugar] : ''}</p>
  <label for="ap">Nivel de dolor: <b id="apv">${f.dolor || 0}</b> de 10</label><input id="ap" type="range" min="0" max="10" value="${f.dolor || 0}">
  <label for="an">Notas (opcional)</label><textarea id="an" rows="2" maxlength="500">${esc(f.nota || '')}</textarea>
  <button id="apl-go">Guardar aplicación</button>${P.msg ? `<p class="ok-t">${esc(P.msg)}</p>` : ''}${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}</div>
  <div class="card"><h3>Tus aplicaciones</h3>${apl.length ? `<div class="tw"><table><tr><th>Fecha</th><th>Medicamento</th><th>Dosis</th><th>Lugar</th><th>Dolor</th></tr>${apl.slice(0, 12).map(l => `<tr><td>${fmt(l.fecha)}</td><td>${esc(MED_NOM[l.med] || l.med)}</td><td>${esc(String(l.dosis))} mg</td><td>${esc(LUG_NOM[l.lugar] || '')}</td><td>${l.dolor}/10</td></tr>`).join('')}</table></div>` : '<p class="note">Aún no has registrado aplicaciones.</p>'}</div>`;
}
const sintEstado = () => { const seg = new Map(P.logs.filter(l => l.tipo === 'seguimiento').map(l => [l.ref, l.estado])); return l => l.estado === 'alarma' ? 'alarma' : l.estado === 'revision' ? 'revision' : (seg.get(l.id) || 'abierto'); };
const sintNombres = l => [...l.tipos.filter(t => t !== 'otros').map(t => SINT_NOM[t]), ...(l.otro ? ['Otros: ' + l.otro] : [])].join(', ');
function vSintomas() {
  const sg = P.sg || { tipos: [], urgencias: URG_TXT, general: '', medico: {} };
  if (!planActivo()) return `<div class="card"><h2>Síntomas</h2><p class="note">Se habilita cuando tu plan esté activo.</p></div><div class="urg"><h2>Si tienes una señal de alarma</h2><p><b>${esc(sg.urgencias || URG_TXT)}</b></p>${medicoBtn('Hola, tengo una señal de alarma y voy a urgencias.', 'Escribirle a mi médica por WhatsApp', 'danger')}</div>`;
  const nm = primerNombre() ? 'Hola, soy ' + primerNombre() + '. ' : 'Hola. ';
  if (P.sres) {
    const r = P.sres;
    if (r.alarma) return urgentCard(nm + 'Reporté una señal de alarma en Metavyx (' + (r.nombres || 'ver registro') + ') y voy a urgencias.') + `<div class="card"><button class="alt" id="sn-otro">Volver</button></div>`;
    return r.guia.map(g => `<div class="card"><h2>${esc(g.nombre)}</h2><h3>Por qué pasa</h3><p>${esc(g.explica)}</p><h3>Qué puedes hacer</h3><ul class="ul">${g.hacer.map(x => `<li>${esc(x)}</li>`).join('')}</ul><h3>Consulta a tu médica si…</h3><ul class="ul">${g.consulta.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')
      + (r.otros ? `<div class="card"><h2>Otros síntomas</h2><p>Tu médica va a revisar lo que escribiste. Ya avisamos al equipo.</p></div>` : '')
      + `<div class="card"><p>${esc(sg.general)}</p><p><b>Si después de seguir estas recomendaciones no mejoras</b>, escríbele a ${esc((sg.medico && sg.medico.nom) || 'tu médica')}.</p>${medicoBtn(nm + 'Quiero consultarte por: ' + (r.nombres || '') + '.', 'Hablar con mi médica')}<button class="alt" id="sn-otro">Registrar otro síntoma</button></div>`;
  }
  const guiaGlp = (sg.guia || []).length ? `<div class="card"><h2>Tu medicamento GLP-1: molestias frecuentes y cómo manejarlas</h2><p class="note">Guía de tu médica. Toca cada tema para abrirlo.</p>${sg.guia.map(g => `<details ${g.alarma ? 'class="alarm"' : ''}><summary>${esc(g.t)}</summary>${g.intro ? `<p>${esc(g.intro)}</p>` : ''}<ul class="ul">${g.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${g.cierre ? `<p>${esc(g.cierre)}</p>` : ''}</details>`).join('')}</div>` : '';
  const est = sintEstado(), hist = P.logs.filter(l => l.tipo === 'sintoma').slice(0, 8), f = P.sform || { tipos: [], alarma: [], otro: '' };
  const PILL = { alarma: ['Señal de alarma', 'warn'], revision: ['La revisa tu médica', ''], abierto: ['Sin seguimiento', ''], mejoro: ['Mejoró', 'ok'], persiste: ['Sigue igual', 'warn'] };
  return `<div class="card"><h2>¿Qué sientes?</h2><p class="note">Elige todo lo que aplique. Te mostramos qué puedes hacer y cuándo consultar.</p><div class="chips">${sg.tipos.map(t => `<label class="cpill"><input type="checkbox" class="st" value="${t.id}" ${f.tipos.includes(t.id) ? 'checked' : ''}><span>${esc(t.nombre)}</span></label>`).join('')}</div><div id="sn-otro-box" ${f.tipos.includes('otros') ? '' : 'hidden'}><label for="sn-otro-t">Cuéntanos qué sientes</label><textarea id="sn-otro-t" rows="3" maxlength="500">${esc(f.otro)}</textarea></div></div>
  <div class="card"><h2>Señales de alarma</h2><p class="note">Si tienes alguna de estas, márcala: te diremos qué hacer de inmediato.</p>${P.sym.map((x, i) => `<label class="chk"><input type="checkbox" class="sa" value="${i}" ${f.alarma.includes(i) ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div>
  <button id="sn-go">Ver recomendaciones</button>${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}
  <div class="card" style="margin-top:14px"><h3>Tus síntomas</h3>${hist.length ? hist.map(l => { const e = est(l), p = PILL[e]; return `<div class="hist"><div><b>${fmt(l.ts)}</b> <span class="pill ${p[1]}">${p[0]}</span><br>${esc(sintNombres(l) || '—')}${l.alarma && l.alarma.length ? '<br><span class="note">' + esc(l.alarma.map(i => P.sym[i]).join('; ')) + '</span>' : ''}</div>${e === 'abierto' ? `<div class="seg2"><p class="note">¿Cómo vas con las recomendaciones?</p><button class="sm" data-seg="${l.id}:mejoro">Ya mejoré</button> <button class="alt sm" data-seg="${l.id}:persiste">Sigo igual</button></div>` : ''}${e === 'persiste' ? medicoBtn(nm + 'Sigo con: ' + sintNombres(l) + '. Ya seguí las recomendaciones de la plataforma y no mejoro.', 'Hablar con mi médica') : ''}</div>`; }).join('') : '<p class="note">Aún no has registrado síntomas.</p>'}</div>${guiaGlp}`;
}

// ---- Cardio, recordatorios y la tarjeta «Hoy» ----
const CAR_NOM = { caminata: 'Caminata', trote: 'Trote o carrera', bici: 'Bicicleta', eliptica: 'Elíptica', natacion: 'Natación', otro: 'Otro' };
const INT_NOM = { suave: 'Suave', moderada: 'Moderada', fuerte: 'Fuerte' };
const DIAS_SEM = [['1', 'Lun'], ['2', 'Mar'], ['3', 'Mié'], ['4', 'Jue'], ['5', 'Vie'], ['6', 'Sáb'], ['0', 'Dom']];
const semanaIni = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
function cardioSemana(logs) { const ini = semanaIni(); return logs.filter(l => l.tipo === 'cardio' && (l.fecha || l.ts) >= ini).reduce((a, l) => a + l.min, 0); }
const fecha8 = t => new Date(t).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
function vCardio() {
  if (!planActivo()) return `<div class="card"><h2>Cardio</h2><p class="note">Se habilita cuando tu plan esté activo.</p></div>`;
  const car = P.logs.filter(l => l.tipo === 'cardio'), f = P.cform || {}, min = cardioSemana(P.logs);
  const ahora = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  return `<div class="card"><div class="rg">${ring(Math.min(min, 150), 150, String(min), 'min', 'cardio-ring')}<div><h2 style="margin:0 0 4px">Cardio de esta semana</h2><p style="margin:0">${min >= 150 ? '<b>Meta cumplida.</b> ¡Muy bien!' : `Te faltan <b>${150 - min} min</b> para la meta de 150 min.`}</p><p class="note" style="margin:4px 0 0">150 minutos a la semana es la meta general para adultos; tu equipo puede ajustarla para ti.</p></div></div></div>
  <div class="card" style="margin-top:14px"><h2>Registrar cardio</h2>
  <label>Tipo de cardio</label><div class="opts g3">${Object.entries(CAR_NOM).map(([k, n]) => `<label class="opt"><input type="radio" name="ca" value="${k}" ${(f.act || 'caminata') === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
  <label for="cm">Minutos</label><input id="cm" type="number" min="5" max="300" inputmode="numeric" value="${esc(f.min ?? '')}" placeholder="Ej. 30">
  <label>Qué tan fuerte fue</label><div class="opts">${[['suave', 'Suave: puedo conversar con calma'], ['moderada', 'Moderada: hablo con frases cortas'], ['fuerte', 'Fuerte: casi no puedo hablar']].map(([k, n]) => `<label class="opt"><input type="radio" name="ci" value="${k}" ${(f.int || 'moderada') === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
  <details class="more"><summary>Más datos (opcional)</summary><label for="ck">Distancia (km)</label><input id="ck" type="number" step="0.1" min="0" inputmode="decimal" value="${esc(f.km ?? '')}"><label for="cp">Pasos</label><input id="cp" type="number" min="0" inputmode="numeric" value="${esc(f.pasos ?? '')}"><label for="cf">Frecuencia cardíaca promedio (latidos por minuto)</label><input id="cf" type="number" min="40" max="220" inputmode="numeric" value="${esc(f.fc ?? '')}"></details>
  <label for="cd">Fecha y hora</label><input id="cd" type="datetime-local" value="${esc(f.cd || ahora)}" max="${ahora}">
  <label for="cn">Nota (opcional)</label><input id="cn" maxlength="300" value="${esc(f.nota || '')}" placeholder="Cómo te sentiste, dónde lo hiciste…">
  <button id="car-go">Guardar cardio</button>${P.err ? `<p class="err" role="alert">${esc(P.err)}</p>` : ''}${P.msg ? `<p class="ok-t" role="status">${esc(P.msg)}</p>` : ''}</div>
  <div class="card" style="margin-top:14px"><h3>Tu cardio</h3>${car.length ? `<div class="tw"><table><caption class="sr">Sesiones de cardio registradas</caption><tr><th scope="col">Fecha</th><th scope="col">Tipo</th><th scope="col">Minutos</th><th scope="col">Intensidad</th><th scope="col">Distancia</th></tr>${car.slice(0, 15).map(l => `<tr><td>${fecha8(l.fecha || l.ts)}</td><td>${esc(CAR_NOM[l.act] || l.act)}</td><td>${l.min}</td><td>${esc(INT_NOM[l.int] || '')}</td><td>${l.km ? l.km + ' km' : '—'}</td></tr>`).join('')}</table></div>` : '<p class="note">Aún no has registrado cardio.</p>'}</div>`;
}
function bindCardio(u) {
  if (!$('car-go')) return;
  $('car-go').onclick = async () => {
    const g = n => (document.querySelector(`input[name=${n}]:checked`) || {}).value, f = { act: g('ca'), min: $('cm').value, int: g('ci'), km: $('ck').value, pasos: $('cp').value, fc: $('cf').value, cd: $('cd').value, nota: $('cn').value };
    const r = await api('/api/cardio', { act: f.act, min: Number(f.min), int: f.int, km: f.km, pasos: f.pasos, fc: f.fc, nota: f.nota, fecha: new Date(f.cd).getTime() });
    P.err = r.ok ? '' : (r.d.error || 'No se pudo guardar'); P.msg = r.ok ? 'Cardio guardado.' : ''; P.cform = r.ok ? null : f;
    if (r.ok) { const l = await api('/api/logs'); if (l.ok) P.logs = l.d.logs; }
    drawPatient(u); if (!r.ok) $('car-go') && document.querySelector('.err') && document.querySelector('.err').scrollIntoView({ block: 'center' });
  };
}
function teamCardio(logs) {
  const c = logs.filter(l => l.tipo === 'cardio'), min = cardioSemana(logs);
  return `<h3>Cardio</h3>${c.length ? `<p class="note">Esta semana: <b>${min} min</b> de 150.</p><div class="tw"><table><tr><th>Fecha</th><th>Tipo</th><th>Min</th><th>Intensidad</th><th>Distancia</th><th>Pasos</th><th>FC</th><th>Nota</th></tr>${c.slice(0, 20).map(l => `<tr><td>${fecha8(l.fecha || l.ts)}</td><td>${esc(CAR_NOM[l.act] || l.act)}</td><td>${l.min}</td><td>${esc(INT_NOM[l.int] || '')}</td><td>${l.km ? l.km + ' km' : '—'}</td><td>${l.pasos || '—'}</td><td>${l.fc || '—'}</td><td>${esc(l.nota || '')}</td></tr>`).join('')}</table></div>` : '<p class="note">Aún no registra cardio.</p>'}`;
}
// Recordatorios: la hora y los días los elige el paciente; el aviso llega al celular si tiene las notificaciones activas
const horasOpts = (cur, any) => `<option value="no" ${cur === 'no' ? 'selected' : ''}>No avisarme</option>` + Array.from({ length: 18 }, (_, i) => i + 5).map(h => `<option value="${h}" ${String(cur) === String(h) ? 'selected' : ''}>${h <= 12 ? h : h - 12}:00 ${h < 12 ? 'a. m.' : 'p. m.'}</option>`).join('');
function vRec() {
  const r = P.rec || { dia: '20', ent: '17', dias: [1, 3, 5] };
  return `<div class="card"><h2>Recordatorios</h2><p class="note">Te avisamos en tu celular. Los avisos no incluyen datos de salud.</p>
  <label for="rd">Recordatorio diario: registra cómo vas</label><select id="rd">${horasOpts(r.dia)}</select>
  <label for="re">Recordatorio de entrenar</label><select id="re">${horasOpts(r.ent)}</select>
  <fieldset class="dset"><legend>Días que entrenas</legend><div class="chips">${DIAS_SEM.map(([v, n]) => `<label class="cpill"><input type="checkbox" class="rdia" value="${v}" ${r.dias.includes(Number(v)) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
  <button id="rec-go">Guardar recordatorios</button>${P.err ? `<p class="err" role="alert">${esc(P.err)}</p>` : ''}${P.msg ? `<p class="ok-t" role="status">${esc(P.msg)}</p>` : ''}</div>
  <div style="margin-top:14px">${pushCard()}</div><p class="note">Sin los avisos del celular, los recordatorios solo se ven aquí dentro, en «Mi plan».</p>`;
}
function bindRec(u) {
  if ($('rec-go')) $('rec-go').onclick = async () => {
    const r = await api('/api/recordatorios', { dia: $('rd').value, ent: $('re').value, dias: [...document.querySelectorAll('.rdia:checked')].map(x => Number(x.value)) });
    P.err = r.ok ? '' : (r.d.error || 'No se pudo guardar'); P.msg = r.ok ? 'Recordatorios guardados.' : ''; if (r.ok) P.rec = { dia: r.d.dia, ent: r.d.ent, dias: r.d.dias }; drawPatient(u);
  };
}
// «Hoy» en Mi plan: si hoy toca entrenar muestra la sesión de tu rutina; si no, un recordatorio amable

/* ---- «Hoy»: lo que toca ahora, tu semana y tus indicadores, todo con datos que registraste tú o tu equipo ---- */
const fcorta = t => new Date(t).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
const DS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const PULSE = '<svg class="pulse" viewBox="0 0 480 80" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path class="draw" pathLength="1" d="M0 62 H70 l8 -16 l9 30 l9 -44 l9 30 l7 0 H190 C240 62 270 56 310 44 S390 18 480 8"/></svg>';
const sparkSvg = (pts, k) => { if (pts.length < 2) return ''; const W = 120, H = 36, vs = pts.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), rg = (hi - lo) || 1, x = i => 2 + i * (W - 4) / (pts.length - 1), y = v => H - 4 - (v - lo) / rg * (H - 8);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" data-fx="${k}" role="img" aria-label="Evolución del peso"><path class="draw" pathLength="1" d="${pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ')}"/><circle class="dot" r="3" cx="${x(pts.length - 1).toFixed(1)}" cy="${y(pts[pts.length - 1].v).toFixed(1)}"/></svg>`; };
const bar = p => `<div class="bar" style="--p:${Math.max(0, Math.min(1, p)).toFixed(3)}"><i></i></div>`;
function heroToday() {
  const st = P.pay.status, r = P.rec || { dias: [1, 3, 5] }, now = new Date(), hoy = now.getDay(), toca = r.dias.includes(hoy);
  const rut = ((P.plan || {}).coach || {}).data, dias = (rut && rut.dias) || [];
  const idx = r.dias.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).indexOf(hoy), d = toca && dias.length ? dias[idx % dias.length] : null;
  const last = P.logs.find(l => l.tipo === 'aplicacion'), next = last ? last.fecha + 7 * 864e5 : null, conMed = !NOMED(P.data.med);
  const dosis = conMed && (!last || next < Date.now() || sameDay(next, now));
  const hecho = P.logs.some(l => l.tipo === 'cardio' && sameDay(l.fecha || l.ts, now));
  const fecha = now.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }), nom = primerNombre();
  let titulo, texto = '', ex = '', btn;
  if (dosis) { titulo = last ? 'Te toca tu aplicación' : 'Registra tu primera aplicación'; texto = last ? `${esc(String(last.dosis))} mg · ${esc(MED_NOM[last.med] || '')}. ${next < Date.now() && !sameDay(next, now) ? 'Se te pasó el ' + fmt(next) + ': regístrala cuando te la apliques.' : 'Hoy es tu día.'}` : 'Cuando te apliques tu medicamento, anótalo aquí y verás cuánto falta para la próxima dosis.'; btn = '<button data-pt="aplicacion">Registrar aplicación</button>' + (toca ? '<button class="alt" data-pt="cardio">Registrar cardio</button>' : ''); }
  else if (toca) { titulo = d ? 'Hoy: ' + esc(diaNom(d.n)) : 'Hoy toca entrenar'; texto = hecho ? 'Ya registraste cardio hoy. Muy bien.' : 'Ve juicioso: la constancia es lo que da resultados.'; ex = d && d.e.length ? `<ul class="ex">${d.e.filter(x => x.n).slice(0, 6).map(x => `<li>${esc(x.n)}${x.s ? ' · ' + esc(x.s) + '×' + esc(x.r || '') : ''}</li>`).join('')}</ul>` : ''; btn = '<button data-pt="cardio">Registrar cardio</button><button class="alt" data-pt="registro">Registrar mi día</button>'; }
  else { titulo = 'Día de descanso activo'; texto = hecho ? 'Ya registraste cardio hoy.' : 'Una caminata suave también suma.'; btn = '<button data-pt="cardio">Registrar cardio</button><button class="alt" data-pt="registro">Registrar mi día</button>'; }
  const dl = Math.max(0, st.days_left);
  return `<div class="hero" data-fx="hoy"><div><p class="eyebrow">${nom ? 'Hola, ' + esc(nom) + ' · ' : ''}${esc(fecha)}</p><h2>${titulo}</h2><p>${texto}</p>${ex}<div class="act">${btn}</div></div><div class="rgd">${ring(dl, 30, String(dl), 'días', 'plan-ring')}<small>Nivel ${st.level} de tu plan</small></div>${PULSE}</div>`;
}
function weekStrip() {
  const ini = semanaIni(), r = P.rec || { dias: [1, 3, 5] }, apps = P.logs.filter(l => l.tipo === 'aplicacion').map(l => l.fecha), next = apps.length ? Math.max(...apps) + 7 * 864e5 : null, conMed = !NOMED(P.data.med);
  const cells = Array.from({ length: 7 }, (_, i) => { const t = ini + i * 864e5, dw = new Date(t).getDay(), car = P.logs.some(l => l.tipo === 'cardio' && sameDay(l.fecha || l.ts, t)), tr = r.dias.includes(dw), hechaD = apps.some(a => sameDay(a, t)), prox = next && sameDay(next, t);
    return `<div class="wd${sameDay(t, Date.now()) ? ' hoy' : ''}"><small>${DS[dw]}</small><b>${new Date(t).getDate()}</b><div class="mks">${tr ? `<span class="mk${car ? ' on' : ''}"></span>` : ''}${conMed && (hechaD || prox) ? `<span class="mk m${hechaD ? ' on' : ''}"></span>` : ''}</div></div>`; });
  return `<div class="card"><h3 style="margin-top:0">Tu semana</h3><div class="week rv" data-reveal data-fx="semana">${cells.join('')}</div><div class="legend"><span><i class="mk"></i> Día de entreno (relleno si registraste cardio)</span>${conMed ? '<span><i class="mk m"></i> Aplicación</span>' : ''}</div></div>`;
}
function metrics() {
  const pts = wpoints(P.logs, P.data.peso), min = cardioSemana(P.logs), ses = P.logs.filter(l => l.tipo === 'cardio' && (l.fecha || l.ts) >= semanaIni()).length;
  const last = P.logs.find(l => l.tipo === 'aplicacion'), next = last ? last.fecha + 7 * 864e5 : null, conMed = !NOMED(P.data.med);
  const peso = pts.length ? (() => { const v = pts[pts.length - 1].v, dl = v - pts[0].v; return `<div class="met" data-fx="m-peso"><small>Peso</small><b><span data-count="${v}" data-dec="1">${fxN(v, 1)}</span><u>kg</u></b>${pts.length > 1 ? `<span class="delta">${dl > 0 ? '+' : ''}${fxN(dl, 1)} kg desde tu ingreso</span>${sparkSvg(pts, 'spark-peso')}` : '<span class="delta">Registra otra semana para ver tu curva</span>'}</div>`; })() : `<div class="met"><small>Peso</small><b>—</b><span class="delta">Aún no tienes registros</span></div>`;
  const car = `<div class="met" data-fx="m-cardio"><small>Cardio esta semana</small><b><span data-count="${min}">${min}</span><u>min</u></b>${bar(min / 150)}<span class="delta">${ses} ${ses === 1 ? 'sesión' : 'sesiones'} · meta de 150 min</span></div>`;
  let ter;
  if (conMed && next) { const ms = next - Date.now(), dd = Math.ceil(ms / 864e5); ter = `<div class="met" data-fx="m-dosis"><small>Próxima aplicación</small><b>${ms < 0 ? 'Atrasada' : `<span data-count="${dd}">${dd}</span><u>${dd === 1 ? 'día' : 'días'}</u>`}</b><span class="delta">${ms < 0 ? 'Te tocaba el ' + fcorta(next) : fcorta(next)}</span></div>`; }
  else { const n = weekly(P.logs).length; ter = `<div class="met" data-fx="m-reg"><small>Registros semanales</small><b><span data-count="${n}">${n}</span></b><span class="delta">Tu constancia cuenta</span></div>`; }
  return `<div class="mets rv" data-reveal data-fx="mets">${peso}${car}${ter}</div>`;
}
function duoCard() {
  const pm = (P.plan || {}).medico, pc = (P.plan || {}).coach, ok = pm && pc;
  return `<div class="card"><h3 style="margin-top:0">Tu equipo, un solo plan</h3><div class="duo" data-fx="duo"><div class="node med"><i>M</i><b>Médica</b><small>${pm ? 'Plan al ' + fcorta(pm.ts) : 'En preparación'}</small></div><svg class="lnk ${ok ? 'ok' : ''}" viewBox="0 0 80 14" aria-hidden="true"><path class="draw" pathLength="1" d="M2 7 H78"/><circle class="dot" cx="40" cy="7" r="4"/></svg><div class="node dep"><i>E</i><b>Entrenador</b><small>${pc ? 'Rutina al ' + fcorta(pc.ts) : 'En preparación'}</small></div></div><p class="note" style="text-align:center;margin:var(--s3) 0 0">${ok ? 'Tu médica y tu entrenador trabajan sobre tu mismo avance.' : 'Cuando ambos dejen su parte lista, verás tu plan completo aquí.'}</p></div>`;
}
const planTop = () => planActivo() ? heroToday() + weekStrip() + metrics() + duoCard() + statusCard(true) : statusCard() + hoyCard() + nextAppCard();
function hoyCard() {
  if (!planActivo()) return '';
  const r = P.rec || { dias: [1, 3, 5] }, hoy = new Date().getDay(), toca = r.dias.includes(hoy), rut = ((P.plan || {}).coach || {}).data, dias = (rut && rut.dias) || [];
  const hechoHoy = P.logs.some(l => l.tipo === 'cardio' && new Date(l.fecha || l.ts).toDateString() === new Date().toDateString());
  const idx = r.dias.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).indexOf(hoy), d = toca && dias.length ? dias[idx % dias.length] : null;
  return `<div class="card hoy" style="margin-bottom:14px"><h2>Hoy</h2>${toca ? `<p><b>Hoy toca entrenar.</b> Ve juicioso: la constancia es lo que da resultados.</p>${d ? `<div class="rt-v"><h4>${esc(d.n)}</h4>${d.e.length ? `<ul class="ul">${d.e.map(x => `<li>${esc(x.n)}${x.s ? ' · ' + esc(x.s) + ' series' : ''}${x.r ? ' × ' + esc(x.r) : ''}</li>`).join('')}</ul>` : ''}</div>` : ''}` : '<p>Hoy es día de descanso activo. Una caminata suave también suma.</p>'}${hechoHoy ? '<p class="ok-t"><b>Ya registraste cardio hoy.</b></p>' : ''}<div class="row" style="flex-wrap:wrap"><button class="sm" data-pt="cardio">Registrar cardio</button><button class="alt sm" data-pt="registro">Registrar mi día</button></div></div>`;
}
function bindSint(u) {
  bindCardio(u); bindRec(u);
  if ($('apl-go')) {
    $('ap').oninput = () => { $('apv').textContent = $('ap').value; };
    $('apl-go').onclick = async () => {
      const med = (document.querySelector('input[name=am]:checked') || {}).value, lugar = (document.querySelector('input[name=al]:checked') || {}).value;
      const r = await api('/api/aplicacion', { med, lugar, dosis: $('ad').value, dolor: Number($('ap').value), nota: $('an').value, fecha: new Date($('af').value).getTime() });
      P.err = r.ok ? '' : (r.d.error || 'No se pudo guardar'); P.msg = r.ok ? 'Aplicación guardada.' : '';
      P.aform = r.ok ? null : { med, lugar, dosis: $('ad').value, dolor: $('ap').value, nota: $('an').value, af: $('af').value };
      if (r.ok) { const l = await api('/api/logs'); if (l.ok) P.logs = l.d.logs; }
      drawPatient(u);
    };
  }
  document.querySelectorAll('.st').forEach(c => c.onchange = () => { const o = document.querySelector('.st[value=otros]'); $('sn-otro-box').hidden = !(o && o.checked); });
  if ($('sn-go')) $('sn-go').onclick = async () => {
    const tipos = [...document.querySelectorAll('.st')].filter(c => c.checked).map(c => c.value), alarma = [...document.querySelectorAll('.sa')].filter(c => c.checked).map(c => Number(c.value));
    const r = await api('/api/sintoma', { tipos, alarma, otro: $('sn-otro-t') ? $('sn-otro-t').value : '' });
    if (!r.ok) { P.err = r.d.error || 'No se pudo enviar'; P.sform = { tipos, alarma, otro: $('sn-otro-t') ? $('sn-otro-t').value : '' }; return drawPatient(u); }
    P.err = ''; P.sform = null; P.sres = { ...r.d, nombres: [...tipos.filter(t => t !== 'otros').map(t => SINT_NOM[t]), ...(tipos.includes('otros') ? ['Otros'] : []), ...alarma.map(i => P.sym[i])].join(', ') };
    const l = await api('/api/logs'); if (l.ok) P.logs = l.d.logs; drawPatient(u); window.scrollTo(0, 0);
  };
  if ($('sn-otro')) $('sn-otro').onclick = () => { P.sres = null; drawPatient(u); };
  document.querySelectorAll('[data-seg]').forEach(b => b.onclick = async () => {
    const [id, estado] = b.dataset.seg.split(':'); const r = await api(`/api/sintoma/${id}/seguimiento`, { estado });
    P.err = r.ok ? '' : (r.d.error || 'No se pudo guardar'); const l = await api('/api/logs'); if (l.ok) P.logs = l.d.logs; drawPatient(u);
  });
}
/* vista del equipo */
const SEG_TXT = { alarma: 'Señal de alarma', revision: 'Por revisar', abierto: 'Sin seguimiento', mejoro: 'Mejoró', persiste: 'Sigue igual' };
function teamAplicaciones(logs) {
  const a = logs.filter(l => l.tipo === 'aplicacion');
  return `<h3>Aplicaciones</h3>${a.length ? `<div class="tw"><table><tr><th>Fecha</th><th>Medicamento</th><th>Dosis</th><th>Lugar</th><th>Dolor</th><th>Notas</th></tr>${a.map(l => `<tr><td>${fmt(l.fecha)}</td><td>${esc(MED_NOM[l.med] || l.med)}</td><td>${esc(String(l.dosis))} mg</td><td>${esc(LUG_NOM[l.lugar] || '')}</td><td>${l.dolor}/10</td><td>${esc(l.nota || '')}</td></tr>`).join('')}</table></div>` : '<p class="note">Aún no registra aplicaciones.</p>'}`;
}
function teamSintomas(logs, sym) {
  const s = logs.filter(l => l.tipo === 'sintoma'), seg = new Map(logs.filter(l => l.tipo === 'seguimiento').map(l => [l.ref, l.estado]));
  const est = l => l.estado === 'alarma' ? 'alarma' : l.estado === 'revision' ? 'revision' : (seg.get(l.id) || 'abierto');
  return `<h3>Síntomas reportados</h3>${s.length ? `<div class="tw"><table><tr><th>Fecha</th><th>Síntomas</th><th>Estado</th></tr>${s.map(l => `<tr><td>${fmt(l.ts)}</td><td>${esc(sintNombres(l) || '—')}${l.alarma && l.alarma.length ? '<br><b>' + esc(l.alarma.map(i => sym[i]).join('; ')) + '</b>' : ''}</td><td><span class="pill ${['alarma', 'persiste'].includes(est(l)) ? 'warn' : ''}">${SEG_TXT[est(l)]}</span></td></tr>`).join('')}</table></div>` : '<p class="note">Aún no reporta síntomas.</p>'}`;
}
// Dial de 30 marcas (identidad visual): las marcas encendidas son la fracción v/t; la marca larga es «hoy»
const ring = (v, t, big, small) => { const n = 30, on = Math.round(Math.max(0, Math.min(1, v / t)) * n); let l = ''; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2, now = i === on && on < n, ri = now ? 78 : 84, ro = now ? 99 : 96; l += `<line class="${i < on ? 'd-on' : now ? 'd-now' : 'd-off'}" style="--i:${i}" x1="${(100 + Math.cos(a) * ri).toFixed(1)}" y1="${(100 + Math.sin(a) * ri).toFixed(1)}" x2="${(100 + Math.cos(a) * ro).toFixed(1)}" y2="${(100 + Math.sin(a) * ro).toFixed(1)}"/>`; } return `<svg class="dial" viewBox="0 0 200 200" width="132" height="132" role="img" aria-label="${big} ${small}"><circle class="d-face" cx="100" cy="100" r="72"/>${l}<text class="d-num" x="100" y="112" text-anchor="middle">${big}</text><text class="d-unit" x="100" y="136" text-anchor="middle">${String(small).toUpperCase()}</text></svg>`; };
const PAYST = { pendiente: 'En verificación', aprobado: 'Aprobado', rechazado: 'Rechazado', cancelado: 'Cancelado', reembolsado: 'Devuelto' };
const ddate = t => new Date(t).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
function statusCard(compact) {
  const py = P.pay; if (!py) return '';
  const st = py.status, tab = (k, l) => `<button class="sm" data-pt="${k}" style="margin-top:10px">${l}</button>`;
  let body;
  if (st.state === 'activo' && compact) body = st.days_left <= 10 && py.can_pay === true ? `<p><b>Tu plan vence el ${ddate(st.end)}.</b> Puedes renovar ya, sin perder días: el nuevo mes empieza cuando termina este.</p>${tab('pagos', 'Renovar mi plan')}` : '';
  else if (st.state === 'activo') body = `<div class="rg">${ring(Math.max(0, st.days_left), 30, String(Math.max(0, st.days_left)), 'días')}<div><p><b>Plan activo · Nivel ${st.level}</b></p><p>Vigente hasta el ${ddate(st.end)}.</p><p class="note">Te quedan ${Math.max(0, st.days_left)} días de acompañamiento.</p></div></div>${st.days_left <= 10 && py.can_pay === true ? `<p class="note">Tu plan vence pronto. Puedes renovar ya, sin perder días: el nuevo mes empieza cuando termina este.</p>${tab('pagos', 'Renovar mi plan')}` : ''}`;
  else if (st.state === 'vencido') body = `<p><b>Tu plan venció el ${ddate(st.end)}.</b></p><p>Conservas acceso de solo lectura a tu historial. Para seguir con el acompañamiento, renueva tu mensualidad.</p>${tab('pagos', 'Renovar mi plan')}`;
  else if (st.state === 'pendiente') body = (py.payments.find(x => x.status === 'pendiente') || {}).method === 'en_linea' ? `<p><b>Estamos confirmando tu pago en línea.</b></p><p>Normalmente tarda unos segundos. Si ya pagaste, actualiza esta pantalla; si no terminaste el pago, puedes cancelarlo desde Pagos.</p><button class="alt sm" data-pt="pagos" style="margin-top:10px">Ver mi pago</button>` : `<p><b>Estamos verificando tu transferencia.</b></p><p>Te avisamos por correo apenas se apruebe.</p>`;
  else if (st.state === 'preparacion') body = `<p><b>Tu pago fue aprobado.</b></p><p>Tu médica y tu Personal Coach están preparando tu plan. En 2 a 3 días hábiles recibirás tu información y tu plan se activará solo${st.sla ? ' (a más tardar el ' + ddate(st.sla.deadline) + ')' : ''}. Te avisamos por correo.</p>`;
  else if (st.state === 'reembolso') body = `<p><b>Tu solicitud de devolución está en trámite.</b></p><p>Te devolvemos el 100 % de lo pagado. Te avisamos cuando esté hecha.</p>`;
  else body = `<p><b>Tu ingreso quedó completo${P.data.nombre ? ', ' + esc(P.data.nombre.split(' ')[0]) : ''}.</b></p><p>Para empezar, ve a la pestaña de pago: allí verás el valor de tu plan. Después de la aprobación, tu plan se activa solo cuando tu médica y tu Personal Coach lo dejan listo.</p>${tab('pagos', 'Ir a pagar')}`;
  if (st.credits > 0 && (st.state === 'activo' || st.state === 'vencido')) body += st.can_unlock
    ? `<div class="alarm" style="background:var(--bg);border-color:var(--acc)"><b>Tienes ${st.credits} ${st.credits === 1 ? 'mes prepagado' : 'meses prepagados'}.</b> No necesitas pagar de nuevo.<button id="unlock">Desbloquear siguiente nivel (nivel ${st.next_level})</button></div>`
    : `<p class="note">Tienes ${st.credits} ${st.credits === 1 ? 'mes prepagado' : 'meses prepagados'}. Cuando falten 10 días o menos para que venza tu plan podrás desbloquear tu siguiente nivel aquí, sin pagar de nuevo.</p>`;
  if (compact && !body) return '';
  return `<div class="card" style="margin-bottom:14px"><h2>${compact ? 'Tu plan' : 'Estado de tu plan'}</h2>${body}</div>`;
}
const MLBL = n => n === 1 ? '1 mes' : n + ' meses';
function monthsBox(py, lvl) {
  const opts = py.options || [], cur = opts.find(o => o.months === (P.months || 1)) || opts[0]; if (!cur) return `<p>Mensualidad: <b>${precio(py)}</b> · Nivel ${lvl}</p>`;
  const save = cur.list - cur.final;
  return `<h3 style="margin-top:0">¿Cuántos meses quieres pagar ahora?</h3><div class="seg" id="mseg">${opts.map(o => `<button data-m="${o.months}" class="${o.months === cur.months ? 'on' : ''}">${MLBL(o.months)}</button>`).join('')}</div>
  <p>Total a pagar: <b>${cop(cur.final)}</b>${cur.months > 1 ? ` · niveles ${lvl} a ${lvl + cur.months - 1}` : ` · Nivel ${lvl}`}${save > 0 ? `${save > 0 ? `<br><span class="note">Valor de lista ${cop(cur.list)}; incluye tu descuento pactado de ${cop(save)}.</span>` : cur.discount && cur.discount.kind === 'precio' ? '<br><span class="note">Precio acordado con tu equipo.</span>' : ''}` : ''}</p>
  ${cur.months > 1 ? `<p class="note">Pagar varios meses juntos no cambia cómo funciona tu plan: cada nivel sigue siendo de 30 días y se activa con las indicaciones de tu equipo. Los meses siguientes los desbloqueas tú desde <b>Mi plan</b> cuando falten 10 días o menos para que venza el actual.</p>` : ''}`;
}
function payTab() {
  const py = P.pay; if (!py) return '';
  const c = py.cfg.cuenta, ok = py.can_pay === true, lvl = py.status.next_level, pm = py.online ? (P.pm || 'online') : 'transf';
  const info = `<div class="card"><h2>${py.status.state === 'activo' || py.status.state === 'vencido' ? 'Renovar mi plan' : 'Pagar mi plan'}</h2>${ok ? monthsBox(py, lvl) : `<p>Mensualidad: <b>${precio(py)}</b></p>`}
  ${ok && py.online ? `<h3>¿Cómo quieres pagar?</h3><div class="opts"><label class="opt"><input type="radio" name="pm" value="online" ${pm === 'online' ? 'checked' : ''}><span>Pagar en línea<br><small class="note">Tarjeta, PSE (tu banco), Nequi</small></span></label><label class="opt"><input type="radio" name="pm" value="transf" ${pm === 'transf' ? 'checked' : ''}><span>Transferencia<br><small class="note">Con comprobante</small></span></label></div>` : ''}
  ${ok && py.online && pm === 'online' ? `<div class="paybox"><h3 style="margin-top:0">Pagar en línea</h3><p>Te llevamos a la página segura de Wompi, donde eliges tarjeta, PSE (la lista de bancos) o Nequi. <b>Se confirma al instante</b> y no necesitas esperar aprobación del equipo. Metavyx no ve ni guarda los datos de tu tarjeta ni de tu banco.</p><button id="payon">Pagar ${cop(((py.options || []).find(o => o.months === (P.months || 1)) || {}).final || 0)} en línea</button></div>` : `<p>Haz una transferencia por ese valor a:</p><div class="alarm" style="background:var(--bg);border-color:var(--line)"><b>${esc(c.banco)}</b> · ${esc(c.tipo)}<br>Cuenta <b>${esc(c.numero)}</b><br>Titular: ${esc(c.titular)}</div>`}
  <p class="note">No hay cobros automáticos ni renovación automática. Una vez confirmado el pago, tu médica y tu Personal Coach dispondrán de 2 a 3 días hábiles para preparar tu información, y tu plan se activa cuando ambos hayan dejado listo tu plan. Desde ese día cuentan tus 30 días.</p>
  ${ok && !(py.online && pm === 'online') ? `${zone('paciente', 'Comprobante de la transferencia (opcional)', 'Ayuda al equipo a aprobar tu pago más rápido.')}${P.lastFile ? '<p class="ok-t">Comprobante adjunto.</p>' : ''}<button id="paygo">Ya hice la transferencia</button>` : ok ? '' : `<p class="note">${esc(typeof py.can_pay === 'string' ? py.can_pay : '')}</p>`}${P.err ? `<p class="err">${esc(P.err)}</p>` : ''}${P.msg ? `<p class="ok-t">${esc(P.msg)}</p>` : ''}</div>`;
  const rows = py.payments.map(x => `<tr><td>${x.months > 1 ? x.level + '–' + (x.level + x.months - 1) + ' (' + x.months + ' meses)' : x.level}</td><td>${cop(x.amount)}${x.discount_id && x.list_amount !== x.amount ? ` <span class="note">(lista ${cop(x.list_amount)})</span>` : ''}</td><td>${new Date(x.created_at).toLocaleDateString('es-CO')}</td><td>${esc(x.ref)}</td><td>${PAYST[x.status] || esc(x.status)}${x.reason ? `<div class="note">${esc(x.reason)}</div>` : ''}</td><td>${x.status === 'pendiente' ? `<button class="alt sm" data-cancel="${x.id}">Cancelar</button>` : x.status === 'aprobado' && !py.status.access && !py.status.refund ? `<button class="alt sm" data-refund="${x.id}">Pedir devolución</button>` : ''}</td></tr>`).join('');
  return info + `<div class="card" style="margin-top:14px"><h3>Historial</h3>${py.payments.length ? `<div class="tw"><table><tr><th>Nivel</th><th>Valor</th><th>Fecha</th><th>Referencia</th><th>Estado</th><th></th></tr>${rows}</table></div><p class="note">Devolución del 100 %: si ejerces tu derecho de retracto (5 días hábiles desde el pago) antes de que tu plan se active, o si no cumplimos lo pactado. Una vez activado, no hay devolución por simple cambio de decisión.</p>` : '<p class="note">Aún no tienes pagos.</p>'}</div>`;
}
function bindTabs(u) {
  bindSint(u);
  document.querySelectorAll('[data-pt]').forEach(b => b.onclick = async () => { enterNext(); P.focusTitle = true; P.tab = b.dataset.pt; P.msg = ''; P.err = ''; P.alarm = false; P.sres = null; P.sform = null; P.aform = null; if (['avance', 'registro', 'aplicacion', 'sintomas'].includes(P.tab)) { const r = await api('/api/logs'); if (r.ok) { P.logs = r.d.logs; P.sym = r.d.sym; } } if (['plan', 'pagos', 'registro', 'aplicacion', 'sintomas'].includes(P.tab)) { const r = await api('/api/myplan'); if (r.ok) P.plan = r.d; const py = await api('/api/mypay'); if (py.ok) P.pay = py.d; } drawPatient(u); });
  if ($('rev')) $('rev').onclick = () => { P.step = 0; drawPatient(u); window.scrollTo(0, 0); };
  if ($('env')) $('env').onclick = async () => {
    const sint = [...document.querySelectorAll('.sy')].filter(c => c.checked).map(c => Number(c.value));
    const r = await api('/api/log', { peso: $('rw').value, dosis: $('rd').checked, sint, com: $('rc').value });
    P.err = r.ok ? '' : (r.d.error || 'No se pudo enviar'); P.alarm = !!(r.ok && r.d.alarm); P.msg = r.ok ? 'Registro enviado. Gracias.' : '';
    if (r.ok) { const l = await api('/api/logs'); if (l.ok) P.logs = l.d.logs; }
    drawPatient(u);
  };
  document.querySelectorAll('[data-up]').forEach(inp => inp.onchange = async () => { const ok = await sendFiles(inp, inp.dataset.up, null, document.querySelector(`[data-upmsg="${inp.dataset.up}"]`)); if (ok) { const r = await api('/api/myplan'); if (r.ok) P.plan = r.d; drawPatient(u); } });
  const refreshPay = async () => { const py = await api('/api/mypay'); if (py.ok) P.pay = py.d; const r = await api('/api/myplan'); if (r.ok) P.plan = r.d; };
  document.querySelectorAll('#mseg [data-m]').forEach(b => b.onclick = () => { P.months = Number(b.dataset.m); drawPatient(u); });
  if ($('unlock')) $('unlock').onclick = async () => { const r = await api('/api/unlock', {}); P.err = r.ok ? '' : (r.d.error || 'No se pudo desbloquear'); P.msg = r.ok ? 'Desbloqueaste el nivel ' + r.d.level + '. Tu equipo preparará las indicaciones del nuevo mes.' : ''; await refreshPay(); drawPatient(u); };
  document.querySelectorAll('[name=pm]').forEach(r => r.onchange = () => { P.pm = r.value; P.err = ''; P.msg = ''; drawPatient(u); });
  if ($('payon')) $('payon').onclick = async () => { $('payon').disabled = true; const r = await api('/api/pay/online', { months: P.months || 1 }); if (!r.ok) { P.err = r.d.error || 'No se pudo iniciar el pago'; P.msg = ''; await refreshPay(); return drawPatient(u); } if (r.d.url) { location.href = r.d.url; return; } const z = await api('/api/pay/sim', { ref: r.d.ref }); P.err = z.ok ? '' : (z.d.error || 'Error'); P.msg = z.ok ? 'Pago aprobado (simulación).' : ''; P.months = 1; await refreshPay(); drawPatient(u); };
  if ($('paygo')) $('paygo').onclick = async () => { const r = await api('/api/pay', { file: P.lastFile || null, months: P.months || 1 }); P.months = 1; P.lastFile = null; P.err = r.ok ? '' : (r.d.error || 'No se pudo registrar'); P.msg = r.ok ? 'Registramos tu transferencia (referencia ' + r.d.ref + '). Te avisamos cuando se apruebe.' : ''; await refreshPay(); drawPatient(u); };
  document.querySelectorAll('[data-cancel]').forEach(b => b.onclick = async () => { if (confirm('¿Cancelar este pago?')) { await api('/api/pay/cancel', { id: Number(b.dataset.cancel) }); await refreshPay(); drawPatient(u); } });
  document.querySelectorAll('[data-refund]').forEach(b => b.onclick = async () => { if (confirm('¿Pedir la devolución del 100 % de este pago? Tu plan no se activará.')) { const r = await api('/api/pay/refund', { id: Number(b.dataset.refund) }); P.msg = r.ok ? 'Recibimos tu solicitud. Te devolvemos el 100 % y te avisamos.' : ''; P.err = r.ok ? '' : (r.d.error || 'Error'); await refreshPay(); drawPatient(u); } });
  if ($('gf')) $('gf').onclick = async () => { const r = await api('/api/training', { data: P.data }); P.err = r.ok ? '' : (r.d.error || 'No se pudo guardar'); if (r.ok) { P.data = r.d.data; P.msg = 'Listo, tu Personal Coach ya puede ver tu perfil.'; } else P.msg = ''; drawPatient(u); };
}

/* ================= EQUIPO ================= */
const T = { tab: 'ingresos', sel: null, nPay: 0, nOpen: 0, ptab: null, ro: false };
async function teamHome(u) {
  document.body.classList.toggle('coach', u.role === 'asesor'); // solo visual: el espacio del Entrenador va en verde azulado
  $app.classList.remove('authm', 'wide'); $app.classList.add('shellm'); document.body.classList.remove('lg'); // ancho completo desde el primer instante: sin saltos al cambiar de sección
  const doc = u.role === 'equipo', adm = u.role === 'admin'; // «equipo» = Doctora, «asesor» = Entrenador, «admin» = Administrativa
  const ac = doc || adm ? await api('/api/alerts') : { ok: false }, nOpen = ac.ok ? ac.d.open : 0;
  const pyc = adm ? await api('/api/payments') : { ok: false }, nPay = pyc.ok ? pyc.d.pending : 0;
  T.nPay = nPay; T.nOpen = nOpen;
  const tabs = adm
    ? [['_a', 'Espacio administrativo'], ['pagos', 'Pagos', nPay], ['alertas', 'Alertas', nOpen], ['descuentos', 'Descuentos'], ['ajustes', 'Ajustes'], ['cuentas', 'Cuentas del equipo'], ['actividad', 'Actividad']]
    : doc
      ? [['_a', 'Espacio de la doctora'], ['ingresos', 'Pacientes'], ['alertas', 'Alertas', nOpen], ['_b', 'Equipo'], ['general', 'Vista general']]
      : [['_a', 'Espacio del entrenador'], ['ingresos', 'Mis pacientes'], ['_b', 'Equipo'], ['general', 'Vista general']];
  if (!tabs.some(t => t[0] === T.tab)) T.tab = adm ? 'pagos' : 'ingresos';
  $app.innerHTML = shell({ items: tabs, cur: T.tab, attr: 't', who: esc(u.name || u.email), sub: adm ? 'Administrativa' : doc ? 'Doctora' : 'Entrenador', extra: `<button class="ni" id="fd">${ico('privacidad')}<span>Olvidar dispositivos</span></button>`, body: '<div id="tv"></div>' });
  bindShell();
  $('out').onclick = logout;
  $('fd').onclick = async () => { await api('/api/auth/devices/revoke', {}); $('fd').textContent = 'Listo'; };
  document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { enterNext(); T.tab = b.dataset.t; T.sel = null; T.ro = false; T.ptab = null; teamHome(u); });
  if (T.tab === 'general') return T.sel ? patientDetail(T.sel, u, true) : generalView(u);
  if (T.tab === 'ingresos') return T.sel ? patientDetail(T.sel, u) : patientList(u);
  if (T.tab === 'pagos') return paymentsView(u, pyc.ok ? pyc.d : { payments: [], renewals: [] });
  if (T.tab === 'alertas') return alertsView(u, ac.ok ? ac.d.alerts : []);
  if (T.tab === 'descuentos') return discountsView();
  if (T.tab === 'ajustes') return settingsView();
  if (T.tab === 'cuentas') return accountsView();
  return activityView();
}
// Vista general: consulta de ambos espacios, sin ningún botón de guardar, editar o borrar
const semMin = c => (c || []).filter(x => x.f >= semanaIni()).reduce((a, x) => a + x.min, 0);
const openPc = (u, ro) => document.querySelectorAll('[data-id]').forEach(el => { const go = () => { enterNext(); T.sel = el.dataset.id; T.ro = !!ro; T.ptab = null; teamHome(u); }; el.onclick = go; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
const kpiC = (n, l) => `<div class="kpi"><b data-count="${n}">${n}</b><span>${l}</span></div>`;
async function generalView(u) {
  const r = await api('/api/team/overview'); if (!r.ok) return;
  const ps = r.d.patients.filter(p => p.completed);
  const who = x => x ? `Guardado ${fcorta(x.ts)}` : 'Pendiente';
  $('tv').innerHTML = `<div class="card ro"><p style="margin:0">${RO} <span class="note">Aquí se consulta el trabajo de la doctora y del entrenador. Para editar, entra a tu propio espacio.</span></p></div>
  <div class="kpis rv" data-reveal data-fx="k-general" style="margin-top:14px">${kpiC(ps.length, 'Pacientes')}${kpiC(ps.filter(p => p.state === 'activo').length, 'Con plan activo')}${kpiC(ps.filter(p => !p.medico).length, 'Sin plan médico')}${kpiC(ps.filter(p => !p.coach).length, 'Sin rutina')}</div>
  ${ps.length ? `<div class="pcards rv" data-reveal data-fx="eco">${ps.map(p => { const min = semMin(p.cardio), ok = p.medico && p.coach; return `<div class="pc" tabindex="0" role="button" data-id="${p.id}" aria-label="Ver a ${esc(p.name)}">
    <div class="pc-h"><span class="av">${esc(iniciales(p.name))}</span><div><b>${esc(p.name)}</b>${stPill(p.state)}${p.alerts ? ` <span class="pill warn">${p.alerts} ${p.alerts === 1 ? 'alerta' : 'alertas'}</span>` : ''}</div></div>
    <div class="duo"><div class="node med"><i>M</i><b>Doctora</b><small>${who(p.medico)}</small></div><svg class="lnk ${ok ? 'ok' : ''}" viewBox="0 0 80 14" aria-hidden="true"><path class="draw" pathLength="1" d="M2 7 H78"/><circle class="dot" cx="40" cy="7" r="4"/></svg><div class="node dep"><i>E</i><b>Entrenador</b><small>${who(p.coach)}</small></div></div>
    <div class="pc-m"><div><span>Cardio esta semana</span><b>${min} min</b></div>${bar(min / 150)}${p.state === 'activo' ? `<div><span>Vigencia</span><b>${Math.max(0, p.days_left)} días</b></div>${bar(Math.max(0, p.days_left) / 30)}` : ''}</div></div>`; }).join('')}</div>` : empty('general', 'Aún no hay pacientes con ingreso completo', 'Aparecen aquí apenas terminan su ingreso.')}`;
  openPc(u, true);
}
async function discountsView() {
  const r = await api('/api/discounts'); if (!r.ok) return;
  const ds = r.d.discounts, DS = d => !d.months ? 'Todas las mensualidades' : d.months === 1 ? 'Primera mensualidad' : 'Primeras ' + d.months + ' mensualidades';
  const txt = d => d.kind === 'pct' ? d.value + ' % menos' : d.kind === 'precio' ? 'Precio especial ' + cop(d.value) + '/mes' : cop(d.value) + ' menos';
  $('tv').innerHTML = `<div class="card"><h2>Descuentos y precios por cliente</h2><p class="note">La tarifa no se muestra en la página de inicio: cada cliente la conoce al hablar con ustedes y la ve al momento de pagar. Aquí pactas con su correo un <b>descuento</b> o un <b>precio especial por mes</b> (por ejemplo, si su plan incluye cosas adicionales y cuesta más que la tarifa base). Cuando pague, verá ese valor y la transferencia se registra con él. Tarifa actual: ${cop(r.d.tarifa)}.</p>
  <label for="de">Correo del cliente</label><input id="de" type="email" autocomplete="off">
  <div class="row"><div style="flex:1"><label for="dk">Tipo</label><select id="dk"><option value="pct">Porcentaje (%)</option><option value="fijo">Descuento de valor fijo (COP)</option><option value="precio">Precio especial por mes (COP)</option></select></div>
  <div style="flex:1"><label for="dv">Valor</label><input id="dv" type="number" inputmode="numeric"></div></div>
  <label for="ds">Aplica a (elige cuántas mensualidades; para precio especial normalmente «todas»)</label><select id="ds"><option value="1">Solo la primera mensualidad</option><option value="2">Las primeras 2 mensualidades</option><option value="3">Las primeras 3 mensualidades</option><option value="4">Las primeras 4 mensualidades</option><option value="5">Las primeras 5 mensualidades</option><option value="6">Las primeras 6 mensualidades</option><option value="12">Las primeras 12 mensualidades</option><option value="todas">Todas las mensualidades mientras esté vigente</option></select>
  <label for="dn">Qué se pactó (queda registrado)</label><input id="dn" maxlength="300">
  <button id="dg">Guardar</button><p id="dm" class="err" hidden></p><p class="note">Si el cliente ya tenía un descuento vigente, este lo reemplaza. Un descuento no cambia pagos ya registrados.</p></div>
  <div class="card" style="margin-top:14px"><h3>Pactados por cliente</h3>${ds.length ? `<div class="tw"><table><tr><th>Cliente</th><th>Descuento / precio</th><th>Aplica a</th><th>Pacto</th><th>Usos</th><th>Estado</th><th></th></tr>${ds.map(d => `<tr><td>${esc(d.pn || '')}<div class="note">${esc(d.email)}</div></td><td>${txt(d)}</td><td>${DS(d)}</td><td>${esc(d.note)}<div class="note">${esc(d.por || '')} · ${new Date(d.created_at).toLocaleDateString('es-CO')}</div></td><td>${d.usos}</td><td>${d.revoked_at ? '<span class="pill">Reemplazado/retirado</span>' : '<span class="pill ok">Vigente</span>'}</td><td>${d.revoked_at ? '' : `<button class="alt sm" data-rv="${d.id}">Retirar</button>`}</td></tr>`).join('')}</table></div>` : '<p class="note">Aún no hay descuentos.</p>'}</div>`;
  $('dk').onchange = () => { if ($('dk').value === 'precio') $('ds').value = 'todas'; $('dv').placeholder = $('dk').value === 'pct' ? 'Ej. 10' : 'Ej. 850000'; };
  $('dg').onclick = async () => { const x = await api('/api/discounts', { email: $('de').value, kind: $('dk').value, value: $('dv').value, months: $('ds').value, note: $('dn').value }); if (!x.ok) { $('dm').hidden = false; $('dm').textContent = x.error || 'No se pudo guardar'; return; } discountsView(); };
  document.querySelectorAll('[data-rv]').forEach(b => b.onclick = async () => { if (confirm('¿Retirar este descuento? Los pagos ya hechos no cambian.')) { await api('/api/discounts/' + b.dataset.rv + '/revoke', {}); discountsView(); } });
}
async function patientList(u) {
  const doc = u.role === 'equipo';
  const [r, ov] = await Promise.all([api('/api/patients'), api('/api/team/overview')]); if (!r.ok) return;
  const ps = r.d.patients, om = new Map(ov.ok ? ov.d.patients.map(p => [String(p.id), p]) : []);
  if (!doc) { // Entrenador: rendimiento de cada paciente de un vistazo
    const lista = ps.filter(p => p.completed), mins = lista.map(p => semMin((om.get(String(p.id)) || {}).cardio)), tot = mins.reduce((a, b) => a + b, 0);
    $('tv').innerHTML = `<div class="hero slim" data-fx="h-ent"><div><p class="eyebrow">Espacio del entrenador</p><h2>Rendimiento de tus pacientes</h2><p>${tot ? `Esta semana tus pacientes suman <b>${fxN(tot)} min</b> de cardio registrado.` : 'Aún no hay cardio registrado esta semana.'}</p></div>${PULSE}</div>
    <div class="kpis rv" data-reveal data-fx="k-ent">${kpiC(lista.length, 'Pacientes')}${kpiC(lista.filter(p => p.state === 'activo').length, 'Con plan activo')}${kpiC(lista.filter(p => !(om.get(String(p.id)) || {}).coach).length, 'Sin rutina')}${kpiC(mins.filter(m => m >= 150).length, 'Con la meta de cardio')}</div>
    ${lista.length ? `<div class="pcards rv" data-reveal data-fx="p-ent">${lista.map((p, i) => { const o = om.get(String(p.id)) || {}, min = mins[i]; return `<div class="pc" tabindex="0" role="button" data-id="${p.id}" aria-label="Abrir a ${esc(p.name || p.email)}"><div class="pc-h"><span class="av">${esc(iniciales(p.name || p.email))}</span><div><b>${esc(p.name || p.email)}</b>${stPill(p.state)}</div></div>
      <div class="pc-m"><div><span>Cardio esta semana</span><b>${min} min</b></div>${bar(min / 150)}<div><span>Rutina</span><b>${o.coach ? 'Guardada ' + fcorta(o.coach.ts) : 'Pendiente'}</b></div>${p.state === 'activo' ? `<div><span>Vigencia</span><b>${Math.max(0, o.days_left || 0)} días</b></div>` : ''}</div></div>`; }).join('')}</div>` : empty('plan', 'Aún no hay pacientes en entrenamiento', 'Aparecen cuando completan su ingreso.')}`;
    return openPc(u);
  }
  const done = ps.filter(p => p.completed), cnt = f => done.filter(p => f(p.state)).length;
  const g = { a: cnt(s => s === 'activo'), b: cnt(s => s === 'pendiente' || s === 'preparacion'), c: cnt(s => s === 'vencido' || s === 'reembolso') }; g.d = done.length - g.a - g.b - g.c;
  $('tv').innerHTML = `<div class="hero slim" data-fx="h-doc"><div><p class="eyebrow">Espacio de la doctora</p><h2>Seguimiento médico</h2><p>${T.nOpen ? `<b>${T.nOpen}</b> ${T.nOpen === 1 ? 'alerta abierta' : 'alertas abiertas'} por revisar` : 'No hay alertas abiertas'}${T.nPay ? ` · <b>${T.nPay}</b> ${T.nPay === 1 ? 'pago' : 'pagos'} por aprobar` : ''}.</p></div>${PULSE}</div>
  <div class="kpis rv" data-reveal data-fx="k-doc">${kpiC(ps.length, 'Pacientes')}${kpiC(g.a, 'Con plan activo')}${kpiC(T.nOpen, 'Alertas abiertas')}</div>
  <div class="card"><h3 style="margin-top:0">Estado de los planes</h3><div class="dist" data-fx="dist" role="img" aria-label="Activos ${g.a}, en trámite ${g.b}, vencidos ${g.c}, sin pago ${g.d}">${['a', 'b', 'c', 'd'].map(k => g[k] ? `<i class="${k}" style="flex:${g[k]}"></i>` : '').join('')}</div><div class="legend"><span><i class="mk on"></i> Activos ${g.a}</span><span><i class="mk m on"></i> En trámite ${g.b}</span><span>Vencidos ${g.c}</span><span>Sin pago ${g.d}</span></div></div>
  <div class="card"><h2>Pacientes de la doctora</h2>${ps.length ? `<div class="tw"><table><tr><th>Paciente</th><th>Correo</th><th>Avance</th><th>Ingreso</th><th>Plan</th><th>Alertas</th></tr>${ps.map(p => `<tr class="lk" tabindex="0" data-id="${p.id}"><td>${esc(p.name || 'Sin nombre aún')}</td><td>${esc(p.email)}</td><td>${p.step} de ${r.d.total - 1}</td><td>${p.completed ? '<span class="pill ok">Ingreso completo</span>' : '<span class="pill">En curso</span>'}</td><td>${p.completed ? stPill(p.state) : '—'}</td><td>${p.flags.length ? `<span class="pill warn">${p.flags.length}</span>` : '—'}</td></tr>`).join('')}</table></div>` : empty('ingresos', 'Aún no hay pacientes', 'Aparecen cuando inician su ingreso.')}</div>`;
  openPc(u);
}
const RO = '<span class="pill ro-pill">Solo lectura</span>';
const empty = (icon, title, text) => `<div class="empty">${ico(icon)}<b>${title}</b><p>${text}</p></div>`;
async function patientDetail(id, u, ro) {
  const r = await api('/api/patients/' + id); if (!r.ok) return;
  const { patient: p, data: d, form: F, flags, consents } = r.d, ent = u.role === 'asesor', doc = !ent && !ro;
  const yes = k => d[k] ? 'Sí' : 'No', row = (l, v) => `<tr><th>${l}</th><td>${v === undefined || v === '' ? '—' : esc(v)}</td></tr>`;
  const med = d.med === 'otros' ? 'Otros: ' + (d.med_otro || '—') : ((F.meds_all || F.meds).find(m => m[0] === d.med) || [0, ''])[1], niv = (F.niveles.find(m => m[0] === d.nivel) || [0, ''])[1];
  const canEditPlan = !ro;
  const tabs = ro ? [['resumen', 'Resumen'], ['plan', 'Plan y rutina']] : ent ? [['resumen', 'Resumen'], ['entreno', 'Entrenamiento']] : [['resumen', 'Resumen'], ['clinico', 'Clínico'], ['entreno', 'Entrenamiento'], ['registros', 'Registros'], ['pagos', 'Pagos']];
  const cur = (T.ptab && tabs.some(t => t[0] === T.ptab)) ? T.ptab : 'resumen';
  const perfil = (() => { const done = d.edad && d.objg, pend = d.tr_req && (!d.tr_at || d.tr_at < d.tr_req); return `<p>${done ? '<span class="pill ok">Completado' + (d.tr_at ? ' el ' + fmt(d.tr_at) : '') + '</span>' : '<span class="pill">Aún no lo completa</span>'} ${pend ? '<span class="pill warn">Pedido el ' + fmt(d.tr_req) + ', sin responder</span>' : ''}</p>${ent && r.d.completed_at ? `<button class="alt sm" id="rqtr">${done ? 'Pedir que lo actualice' : 'Pedirle al paciente que lo complete'}</button><p class="note">El paciente recibe un aviso y lo completa en Mi ficha.</p>` : ''}`; })();
  const qs = `<table>${F.qs.map(([k, l]) => row(esc(l), k === 'supl' ? (d.supl === 'si' ? 'Sí' : d.supl === 'no' ? 'No' : '') : ((F.rangos || {})[k] ? (((F.rangos[k].find(o => o[0] === String(d[k])) || [])[1]) || d[k]) : d[k]))).join('')}</table>`;
  const pagos = r.d.payments.length ? `<table><tr><th>Nivel</th><th>Valor</th><th>Fecha</th><th>Referencia</th><th>Estado</th></tr>${r.d.payments.map(x => `<tr><td>${x.level}</td><td>${cop(x.amount)}</td><td>${new Date(x.created_at).toLocaleDateString('es-CO')}</td><td>${esc(x.ref)}</td><td>${esc(x.status)}</td></tr>`).join('')}</table>` : '<p class="note">Sin pagos.</p>';
  const semanal = (() => { const wk = weekly(r.d.logs), pts = wpoints(wk, d.peso); return chart(pts) + (wk.length ? `<div class="tw"><table><tr><th>Fecha</th><th>Peso</th><th>Dosis</th><th>Síntomas</th><th>Comentario</th></tr>${wk.map(l => `<tr><td>${fmt(l.ts)}</td><td>${l.peso || '—'}</td><td>${l.dosis ? 'Sí' : 'No'}</td><td>${l.sint.length ? esc(l.sint.map(i => r.d.sym[i]).join('; ')) : '—'}</td><td>${esc(l.com || '')}</td></tr>`).join('')}</table></div>` : '<p class="note">Aún no hay registros.</p>'); })();
  const panel = (k, html) => `<div id="pn-${k}" role="tabpanel" aria-label="${(tabs.find(t => t[0] === k) || [0, k])[1]}" ${cur === k ? '' : 'hidden'}>${html}<div data-host="${k}"></div></div>`;
  const resumen = `<div class="card">${ro ? '' : `<h3 style="margin-top:0">Medidas y tratamiento</h3>`}<table>${ro ? '' : `${row('Peso (kg)', d.peso)}${row('Altura (cm)', d.talla)}${row('Cintura (cm)', d.cint)}${row('Medicamento', med)}${doc ? row('Dosis e inicio', d.dosis) : ''}`}</table>
    ${doc ? `<h3>Datos</h3><table>${row('Documento', d.doc)}${row('Nacimiento', d.nac)}${row('Celular', d.cel)}${row('Avisos por', [d.n_mail && 'correo', d.n_sms && 'SMS', d.n_wa && 'WhatsApp'].filter(Boolean).join(', '))}</table>` : ''}
    <h3>Vigencia</h3><p>${stPill(r.d.status.state)} ${r.d.status.end ? 'Vence el ' + ddate(r.d.status.end) + ' (' + r.d.status.days_left + ' días)' : ''}</p></div>`;
  const resumenRo = `<div class="card"><h3 style="margin-top:0">Vigencia</h3><p>${stPill(r.d.status.state)} ${r.d.status.end ? 'Vence el ' + ddate(r.d.status.end) + ' (' + r.d.status.days_left + ' días)' : ''}</p><p class="note">La vista general no muestra datos clínicos ni pagos. Solo el resumen de cada espacio.</p></div>`;
  const clinico = `<div class="card"><h3 style="margin-top:0">Antecedentes marcados</h3><table>${F.exc.map((x, i) => `<tr><td>${esc(x)}</td><td>${yes('x' + i)}</td></tr>`).join('')}</table>
    <h3>Actividad física</h3><table>${row('Nivel', niv)}${F.pq.map((x, i) => `<tr><td>${esc(x)}</td><td>${yes('q' + i)}</td></tr>`).join('')}${row('Objetivos', d.obj)}</table>
    <h3>Consentimientos aceptados</h3>${consents.length ? `<table><tr><th>Consentimiento</th><th>Versión</th><th>Fecha y hora</th></tr>${consents.map(c => `<tr><td>${esc(c.title)}</td><td>v${esc(c.version)}</td><td>${fmt(c.ts)}</td></tr>`).join('')}</table>` : '<p class="note">Aún no ha aceptado ninguno.</p>'}</div>`;
  const entreno = `<div class="card"><h3 style="margin-top:0">Perfil de entrenamiento</h3>${perfil}${qs}</div><div class="card" style="margin-top:14px">${teamCardio(r.d.logs)}</div>`;
  const registros = `<div class="card">${teamAplicaciones(r.d.logs)}${teamSintomas(r.d.logs, r.d.sym)}<h3>Registros semanales</h3>${semanal}</div>`;
  const body = ro ? panel('resumen', resumenRo) + panel('plan', '') : ent ? panel('resumen', resumen) + panel('entreno', entreno) : panel('resumen', resumen) + panel('clinico', clinico) + panel('entreno', entreno) + panel('registros', registros) + panel('pagos', `<div class="card"><h3 style="margin-top:0">Pagos y vigencia</h3><p>${stPill(r.d.status.state)}</p>${pagos}</div>`);
  $('tv').innerHTML = `<p><button class="alt sm" id="back">← Volver</button> ${ro ? RO : ''}</p><div class="card"><h2>${esc(p.name || p.email)}</h2><p class="note">${esc(p.email)} · ${r.d.completed_at ? 'Ingreso completo el ' + fmt(r.d.completed_at) : 'Ingreso en el paso ' + r.d.step}</p>
  ${flags.length ? `<div class="alarm"><b>Requiere atención</b><ul>${flags.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
  <div class="tabs scroll" role="tablist" aria-label="Secciones de la ficha">${tabs.map(([k, l]) => `<button type="button" role="tab" class="tab ${cur === k ? 'on' : ''}" aria-selected="${cur === k}" data-pt="${k}">${l}</button>`).join('')}</div></div>${body}`;
  $('back').onclick = () => { enterNext(); T.sel = null; T.ro = false; teamHome(u); };
  document.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { T.ptab = b.dataset.pt; document.querySelectorAll('[data-pt]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); }); tabs.forEach(([k]) => { $('pn-' + k).hidden = k !== T.ptab; }); });
  if ($('rqtr')) $('rqtr').onclick = async () => { const x = await api(`/api/patients/${id}/request-training`, {}); if (x.ok) again(id, u); };
  const H = k => document.querySelector(`[data-host="${k}"]`);
  if (r.d.completed_at) {
    if (ro) planEditors(id, r.d.plans, 'ro', { medico: H('plan'), coach: H('plan') });
    else if (ent) { planEditors(id, r.d.plans, 'asesor', { medico: H('entreno'), coach: H('entreno') }); filesCard(id, r.d.files, u, 'asesor', H('entreno')); }
    else { planEditors(id, r.d.plans, 'equipo', { medico: H('clinico'), coach: H('entreno') }); notesCard(id, r.d.notes, u, H('clinico')); filesCard(id, r.d.files, u, 'equipo', H('clinico')); }
  }
}
const again = (id, u) => { const y = window.scrollY; return patientDetail(id, u).then(() => window.scrollTo(0, y)); };
function notesCard(id, notes, u, hostEl) {
  const box = document.createElement('div'); let edit = null;
  const draw = () => {
    const cur = edit ? notes.find(t => t.thread === edit) : null;
    box.innerHTML = `<div class="card" style="margin-top:14px"><h2>Notas clínicas e indicaciones</h2><p class="note">Las notas internas solo las ve el equipo. Una indicación la ve el paciente en su plan y conserva el historial de cambios.</p>${notes.length ? notes.map(t => `<div class="log"><span class="pill ${t.indication ? 'ok' : ''}">${t.indication ? 'Indicación para el paciente' : 'Interna'}</span> <b>${fmt(t.versions[0].ts)}</b> · ${esc(t.versions[0].by)}<br>${esc(t.versions[0].text).replace(/\n/g, '<br>')} <button class="alt sm" data-ed="${t.thread}">Modificar</button>${t.versions.length > 1 ? `<details><summary>Historial (${t.versions.length - 1})</summary>${t.versions.slice(1).map(v => `<p class="note">${fmt(v.ts)} · ${esc(v.by)}: ${esc(v.text)}</p>`).join('')}</details>` : ''}</div>`).join('') : '<p class="note">Aún no hay notas.</p>'}
    <label for="nn">${cur ? 'Modificar ' + (cur.indication ? 'indicación' : 'nota') : 'Nueva nota'}</label><textarea id="nn" rows="3">${cur ? esc(cur.versions[0].text) : ''}</textarea>
    <label class="chk"><input type="checkbox" id="ni" ${cur ? 'checked disabled' : ''}${cur && !cur.indication ? '' : ''}><span>Es una indicación para el paciente: la verá en su plan</span></label>
    <div class="row"><button id="ns">${cur ? 'Guardar cambio' : 'Agregar nota'}</button>${cur ? '<button class="alt" id="nc">Cancelar</button>' : ''}</div><p class="err" id="nerr"></p></div>`;
    if (cur && !cur.indication) $('ni').checked = false;
    box.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { edit = Number(b.dataset.ed); draw(); box.scrollIntoView(); });
    if ($('nc')) $('nc').onclick = () => { edit = null; draw(); };
    $('ns').onclick = async () => { const x = await api(`/api/patients/${id}/notes`, { text: $('nn').value, indication: $('ni').checked, thread: edit }); if (x.ok) again(id, u); else $('nerr').textContent = x.d.error || 'Error'; };
  };
  (hostEl || $('tv')).appendChild(box); draw();
}
function filesCard(id, files, u, role = 'equipo', hostEl) {
  const box = document.createElement('div'), by = sec => files.filter(f => f.sec === sec);
  box.innerHTML = `<div class="card" style="margin-top:14px"><h2>Archivos</h2>
    ${role === 'equipo' ? `<h3>Documentos clínicos internos</h3><p class="note">Solo los ve la doctora: laboratorios, informes, soportes.</p>${fileRows(by('clin'), true)}${zone('clin', 'Subir documentos clínicos')}
    <h3>Material para el paciente · médica</h3>${fileRows(by('plan'), true)}${zone('plan', 'Subir material de la médica')}
    <h3>Material del Personal Coach ${RO}</h3>${fileRows(by('coach'), false)}
    <h3>Archivos enviados por el paciente</h3>${fileRows(by('paciente'), true)}` : `<h3>Material para el paciente · Personal Coach</h3>${fileRows(by('coach'), true)}${zone('coach', 'Subir material del Personal Coach')}`}</div>`;
  (hostEl || $('tv')).appendChild(box);
  box.querySelectorAll('[data-up]').forEach(inp => inp.onchange = async () => { if (await sendFiles(inp, inp.dataset.up, id, box.querySelector(`[data-upmsg="${inp.dataset.up}"]`))) again(id, u); });
  box.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { if (confirm('¿Retirar este archivo? El paciente y el equipo dejarán de verlo.')) { await api(`/api/files/${b.dataset.rm}/delete`, {}); again(id, u); } });
}
const PLAN_UI = { medico: ['Plan del mes (médica)', [['foco', 'Foco del mes'], ['prot', 'Metas de proteína e hidratación'], ['ctrl', 'Controles y datos a vigilar'], ['obj', 'Objetivos del mes']]] };
// Rutina del Personal Coach: se muestra igual al paciente, en la vista previa y en el historial
function rutinaHtml(d) {
  const nl = x => esc(x).replace(/\n/g, '<br>');
  const dias = (d.dias || []).map(di => `<div class="rt-v"><h4>${esc(di.n)}</h4>${di.nota ? `<p class="note">${nl(di.nota)}</p>` : ''}${di.e.length ? `<div class="tw"><table><tr><th>Ejercicio</th><th>Series</th><th>Repeticiones / tiempo</th></tr>${di.e.map(x => `<tr><td>${esc(x.n)}${x.nota ? `<br><span class="note">${esc(x.nota)}</span>` : ''}</td><td>${esc(x.s || '—')}</td><td>${esc(x.r || '—')}</td></tr>`).join('')}</table></div>` : ''}</div>`).join('');
  return (d.obj ? `<p><b>Objetivo:</b> ${nl(d.obj)}</p>` : '') + (d.frec ? `<p><b>Frecuencia:</b> ${nl(d.frec)}</p>` : '') + dias + (d.texto ? `<p>${d.dias && d.dias.length ? '<b>Recomendaciones:</b> ' : ''}${nl(d.texto)}</p>` : '');
}
function planEditors(id, plans, role = 'equipo', hosts = {}) {
  const boxM = document.createElement('div'), cbox = document.createElement('div'), canMed = role === 'equipo', canCoach = role === 'asesor';
  const hm = hosts.medico || $('tv'), hc = hosts.coach || $('tv');
  const fieldCard = kind => { const [title, fields] = PLAN_UI[kind], cur = plans[kind];
    return `<div class="card" style="margin-top:14px" data-kind="${kind}"><h2>${title}</h2><p class="note" data-ver>${cur ? 'Versión vigente: ' + esc(cur.by) + ', ' + fmt(cur.ts) : 'Aún no hay plan. El paciente verá esto en su pantalla apenas lo guardes.'}</p>${fields.map(([k, l]) => `<label for="pl_${kind}_${k}">${l}</label><textarea id="pl_${kind}_${k}" data-f="${k}" rows="3">${esc(cur ? cur.data[k] || '' : '')}</textarea>`).join('')}<div class="row"><button data-save="${kind}">Guardar plan</button><button class="alt" data-hist="${kind}">Ver historial</button></div><p class="note" data-msg></p><div data-h></div></div>`; };
  const roMed = () => { const cur = plans.medico; return `<div class="card ro" style="margin-top:14px"><h2>Plan del mes (médica) ${RO}</h2>${cur ? `<p class="note">Versión vigente: ${esc(cur.by)}, ${fmt(cur.ts)}</p>${PLAN_UI.medico[1].map(([k, l]) => `<p><b>${l}:</b> ${esc(cur.data[k] || '—')}</p>`).join('')}` : '<p class="note">La doctora aún no ha guardado el plan.</p>'}</div>`; };
  boxM.innerHTML = canMed ? fieldCard('medico') : roMed(); hm.appendChild(boxM); hc.appendChild(cbox);
  // ---- Rutina del Personal Coach ----
  const cur = plans.coach, R = JSON.parse(JSON.stringify(cur ? cur.data : {})); R.dias = R.dias || [];
  let SUG = null, ALL = false; const OV = {};
  if (canCoach) api(`/api/patients/${id}/rutinas`).then(x => { if (x.ok) { SUG = x.d; drawC(); } });
  const NV = { bajo: 'Empezando', medio: 'Intermedio', alto: 'Avanzado' }, LG = { gym: 'Gimnasio', casa: 'Casa', ambos: 'Cualquiera' };
  const sugHtml = () => { if (!SUG) return '<p class="note">Cargando plantillas…</p>'; const p = SUG.perfil, b = SUG.bandas, list = ALL ? SUG.plantillas : SUG.plantillas.slice(0, 3);
    const opt = (k, o, cur) => `<select data-ov="${k}" aria-label="${k}">${o.map(([v, t]) => `<option value="${v}" ${String(cur) === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    return `<div class="rt-sug"><h3 style="margin-top:0">Plantillas sugeridas para este paciente</h3>
      <p class="note">Según su perfil: ${[b.peso && 'Peso ' + b.peso.label, b.talla && 'Altura ' + b.talla.label, b.cint && 'Cintura ' + b.cint.label].filter(Boolean).map(x => `<span class="pill">${esc(x)}</span>`).join(' ')} <span class="pill">Nivel ${NV[p.nivel]}</span> <span class="pill">${p.dias} días</span> <span class="pill">${LG[p.lugar]}</span><br>Son rangos para elegir más rápido; la médica ve las medidas exactas. Cambia los filtros si quieres ver otras.</p>
      <div class="rt-filt"><label>Nivel${opt('nivel', [['bajo', 'Empezando'], ['medio', 'Intermedio'], ['alto', 'Avanzado']], p.nivel)}</label><label>Lugar${opt('lugar', [['gym', 'Gimnasio'], ['casa', 'Casa'], ['ambos', 'Cualquiera']], p.lugar)}</label><label>Días por semana${opt('dias', [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], p.dias)}</label></div>
      <div class="rt-cards">${list.map((t, i) => `<div class="rt-tpl${i === 0 && !ALL ? ' best' : ''}"><b>${esc(t.nombre)}</b>${i === 0 && !ALL ? ' <span class="pill ok">Mejor coincidencia</span>' : ''}<p class="note" style="margin:4px 0">${esc(t.desc)}</p><p style="margin:4px 0">${t.razones.map(r => `<span class="pill">${esc(r)}</span>`).join(' ')}</p>${t.ajustes.length ? `<p class="note" style="margin:4px 0">Se ajusta: ${t.ajustes.map(esc).join(' ')}</p>` : ''}<button type="button" class="sm" data-tpl="${t.id}">Usar esta plantilla</button></div>`).join('')}</div>
      <button type="button" class="alt sm" data-mas>${ALL ? 'Ver solo las mejores' : 'Ver las ' + SUG.plantillas.length + ' plantillas'}</button></div>`; };
  let STEP = R.dias.length ? 2 : 1;
  const goStep = n => { STEP = n; drawC(); cbox.firstElementChild.scrollIntoView({ block: 'start', behavior: RM.matches ? 'auto' : 'smooth' }); };
  const drawC = () => {
    const hasD = R.dias.length > 0, NS = ['Plantilla', 'Ajustar', 'Revisar'];
    const stepper = `<ol class="stp" aria-label="Pasos de la rutina">${NS.map((t, i) => `<li class="${STEP === i + 1 ? 'on' : STEP > i + 1 ? 'done' : ''}"><button type="button" data-step="${i + 1}" ${i && !hasD ? 'disabled' : ''} ${STEP === i + 1 ? 'aria-current="step"' : ''}><span>${STEP > i + 1 ? '✓' : i + 1}</span>${t}</button></li>`).join('')}</ol>`;
    const diasHtml = R.dias.map((d, i) => `<div class="rt-day"><div class="rt-head"><input aria-label="Nombre del día" data-d="${i}" data-dk="n" value="${esc(d.n)}" placeholder="Nombre del día"><button type="button" class="alt sm" data-dup="${i}" title="Duplicar día">Duplicar</button><button type="button" class="alt sm" data-ddel="${i}" aria-label="Quitar día">Quitar</button></div>
        ${d.e.map((x, j) => `<div class="rt-ex"><input aria-label="Ejercicio" placeholder="Ejercicio" data-d="${i}" data-e="${j}" data-ek="n" value="${esc(x.n)}"><input aria-label="Series" placeholder="Series" data-d="${i}" data-e="${j}" data-ek="s" value="${esc(x.s)}"><input aria-label="Repeticiones o tiempo" placeholder="Reps / tiempo" data-d="${i}" data-e="${j}" data-ek="r" value="${esc(x.r)}"><button type="button" class="alt sm" data-edel="${i}.${j}" aria-label="Quitar ejercicio">✕</button></div>`).join('')}
        <button type="button" class="alt sm" data-eadd="${i}">+ Ejercicio</button>
        <input class="rt-nota" aria-label="Nota del día" placeholder="Nota del día (opcional)" data-d="${i}" data-dk="nota" value="${esc(d.nota || '')}"></div>`).join('');
    let body, bar;
    if (STEP === 1) { body = sugHtml(); bar = '<span class="sp">Elige una plantilla y la ajustas en el siguiente paso.</span><button type="button" class="alt" data-scratch>Empezar desde cero</button>'; }
    else if (STEP === 2) { body = `<div class="rt-two"><div><label for="rt_obj">Objetivo</label><input id="rt_obj" data-r="obj" value="${esc(R.obj || '')}" placeholder="Ej.: ganar fuerza y cuidar la masa muscular"></div><div><label for="rt_frec">Frecuencia</label><input id="rt_frec" data-r="frec" value="${esc(R.frec || '')}" placeholder="Ej.: 3 días por semana"></div></div>${diasHtml}${R.dias.length < 7 ? '<button type="button" class="alt sm" data-dadd>+ Agregar día</button>' : ''}`; bar = `<span class="sp">${R.dias.length} ${R.dias.length === 1 ? 'día' : 'días'} en la rutina</span><button type="button" class="alt" data-step="1">Atrás</button><button type="button" data-step="3" ${hasD ? '' : 'disabled'}>Siguiente: revisar</button>`; }
    else { body = `<label for="rt_texto">Recomendaciones generales (opcional)</label><textarea id="rt_texto" data-r="texto" rows="3" placeholder="Calentamiento, hidratación, señales para parar…">${esc(R.texto || '')}</textarea><h3>Así lo verá el paciente</h3><div class="rt-prevbox" data-prev></div><button type="button" class="alt sm" data-hist="coach">Ver historial</button><div data-h></div>`; bar = '<button type="button" class="alt" data-step="2">Atrás</button><button data-save="coach">Guardar rutina</button>'; }
    cbox.innerHTML = `<div class="card rt" style="margin-top:14px" data-kind="coach"><h2>Rutina del Personal Coach</h2><p class="note" data-ver>${cur ? 'Versión vigente: ' + esc(cur.by) + ', ' + fmt(cur.ts) : 'Aún no hay rutina. El paciente la verá en su pantalla apenas la guardes.'}</p>${stepper}<div class="rt-step">${body}</div><p class="note" data-msg role="status"></p><div class="stp-bar">${bar}</div></div>`;
    cbox.querySelectorAll('[data-step]').forEach(b => b.onclick = () => goStep(Number(b.dataset.step)));
    const sc = cbox.querySelector('[data-scratch]'); if (sc) sc.onclick = () => { if (!R.dias.length) R.dias.push({ n: 'Día 1', nota: '', e: [{ n: '', s: '', r: '' }] }); goStep(2); };
    const prev = () => { const pv = cbox.querySelector('[data-prev]'); if (pv) pv.innerHTML = rutinaHtml(R) || '<p class="note">Aún no hay nada que mostrar.</p>'; }; prev();
    cbox.querySelectorAll('[data-r]').forEach(el => el.oninput = () => { R[el.dataset.r] = el.value; prev(); });
    cbox.querySelectorAll('[data-dk]').forEach(el => el.oninput = () => { R.dias[el.dataset.d][el.dataset.dk] = el.value; prev(); });
    cbox.querySelectorAll('[data-ek]').forEach(el => el.oninput = () => { R.dias[el.dataset.d].e[el.dataset.e][el.dataset.ek] = el.value; prev(); });
    cbox.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => { const t = SUG.plantillas.find(x => x.id === b.dataset.tpl); if (!t || (R.dias.length && !confirm('Esto reemplaza lo que hay escrito en la rutina. ¿Continuar?'))) return; Object.assign(R, JSON.parse(JSON.stringify(t.data))); goStep(2); });
    cbox.querySelectorAll('[data-ov]').forEach(el => el.onchange = async () => { OV[el.dataset.ov] = el.value; const x = await api(`/api/patients/${id}/rutinas?` + new URLSearchParams(OV)); if (x.ok) { SUG = x.d; drawC(); } });
    const mas = cbox.querySelector('[data-mas]'); if (mas) mas.onclick = () => { ALL = !ALL; drawC(); };
    cbox.querySelectorAll('[data-eadd]').forEach(b => b.onclick = () => { R.dias[b.dataset.eadd].e.push({ n: '', s: '', r: '' }); drawC(); cbox.querySelectorAll('.rt-day')[b.dataset.eadd].querySelectorAll('.rt-ex input[data-ek=n]').forEach((x, k, a) => k === a.length - 1 && x.focus()); });
    cbox.querySelectorAll('[data-edel]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.edel.split('.'); R.dias[i].e.splice(j, 1); drawC(); });
    cbox.querySelectorAll('[data-ddel]').forEach(b => b.onclick = () => { R.dias.splice(b.dataset.ddel, 1); drawC(); });
    cbox.querySelectorAll('[data-dup]').forEach(b => b.onclick = () => { if (R.dias.length < 7) { R.dias.splice(Number(b.dataset.dup) + 1, 0, JSON.parse(JSON.stringify(R.dias[b.dataset.dup]))); drawC(); } });
    const add = cbox.querySelector('[data-dadd]'); if (add) add.onclick = () => { R.dias.push({ n: 'Día ' + (R.dias.length + 1), nota: '', e: [{ n: '', s: '', r: '' }] }); drawC(); };
    bindSave(cbox); bindHist(cbox);
  };
  const bindSave = root => root.querySelectorAll('[data-save]').forEach(b => b.onclick = async () => {
    const card = b.closest('[data-kind]'), kind = card.dataset.kind, data = {};
    if (kind === 'coach') Object.assign(data, { obj: R.obj || '', frec: R.frec || '', texto: R.texto || '', dias: R.dias }); else card.querySelectorAll('textarea').forEach(t => data[t.dataset.f] = t.value);
    const x = await api(`/api/patients/${id}/plan`, { kind, data }), m = card.querySelector('[data-msg]');
    if (x.ok && x.d.plan) card.querySelector('[data-ver]').textContent = 'Versión vigente: ' + x.d.plan.by + ', ' + fmt(x.d.plan.ts);
    m.className = x.ok ? 'note ok-t' : 'err'; m.textContent = x.ok ? (x.d.unchanged ? 'Sin cambios: ya estaba guardado.' : (kind === 'coach' ? 'Rutina guardada. El paciente ya la ve.' : 'Plan guardado. El paciente ya lo ve.')) : (x.d.error || 'Error');
  });
  const bindHist = root => root.querySelectorAll('[data-hist]').forEach(b => b.onclick = async () => {
    const card = b.closest('[data-kind]'), kind = card.dataset.kind, h = card.querySelector('[data-h]'), x = await api(`/api/patients/${id}/plan-history?kind=${kind}`);
    h.innerHTML = x.ok && x.d.versions.length ? x.d.versions.map(v => `<details><summary>${fmt(v.ts)} · ${esc(v.by)}</summary>${kind === 'coach' ? rutinaHtml(v.data) : PLAN_UI[kind][1].map(([k, l]) => `<p><b>${l}:</b> ${esc(v.data[k] || '—').replace(/\n/g, '<br>')}</p>`).join('')}</details>`).join('') : '<p class="note">Sin versiones.</p>';
  });
  if (canCoach) drawC(); else cbox.innerHTML = `<div class="card ro" style="margin-top:14px"><h2>Rutina del Personal Coach ${RO}</h2>${cur ? `<p class="note">Versión vigente: ${esc(cur.by)}, ${fmt(cur.ts)}</p>${rutinaHtml(cur.data)}` : '<p class="note">El entrenador aún no ha guardado la rutina.</p>'}</div>`;
  if (canMed) { bindSave(boxM.querySelector('[data-kind=medico]')); bindHist(boxM.querySelector('[data-kind=medico]')); }
}
const slaChip = sla => sla ? `<div class="note" ${sla.state !== 'ok' ? 'style="color:var(--warn)"' : ''}>${sla.state === 'vencido' ? 'Plazo de entrega vencido' : sla.state === 'por_vencer' ? 'Último día(s): entregar antes del ' + ddate(sla.deadline) : 'Entregar plan antes del ' + ddate(sla.deadline)}</div>` : '';
const STATE_LBL = { activo: 'Activo', vencido: 'Vencido', pendiente: 'Pago por aprobar', preparacion: 'Pago aprobado: falta plan', reembolso: 'Devolución pedida', sin_pago: 'Sin pago' };
const stPill = st => `<span class="pill ${st === 'activo' ? 'ok' : ['vencido', 'reembolso', 'preparacion'].includes(st) ? 'warn' : ''}">${STATE_LBL[st] || esc(st)}</span>`;
function paymentsView(u, d) {
  const PS = { pendiente: 'Por aprobar', aprobado: 'Aprobado', rechazado: 'Rechazado', cancelado: 'Cancelado', reembolsado: 'Devuelto' };
  const ren = [...d.renewals].sort((a, b) => (a.days_left ?? 1e9) - (b.days_left ?? 1e9));
  const MO = [[1, '1 mes'], [2, '2 meses'], [3, '3 meses'], [6, '6 meses']];
  $('tv').innerHTML = `<div class="card"><h2>Registrar un pago manualmente</h2><p class="note">Úsalo cuando el paciente ya transfirió pero no marcó «Ya hice la transferencia». Confirma primero en tu cuenta bancaria que el dinero llegó. Al guardar, el pago queda <b>aprobado</b> y el plan se activa si ya están los planes de la médica y del Personal Coach.</p>
  <label for="mp_p">Paciente</label><select id="mp_p"><option value="">Selecciona</option>${ren.map(r => `<option value="${r.patient_id}">${esc(r.patient)} · ${STATE_LBL[r.state] || esc(r.state)}</option>`).join('')}</select>
  <div class="row"><div style="flex:1"><label for="mp_m">Meses pagados</label><select id="mp_m">${MO.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div><div style="flex:1"><label for="mp_a">Valor recibido (COP)</label><input id="mp_a" type="number" inputmode="numeric"></div></div>
  <p id="mp_i" class="note"></p>
  <label for="mp_n">Cómo y cuándo recibiste el pago (queda registrado)</label><input id="mp_n" maxlength="300" placeholder="Ej. Transferencia Bancolombia del 17/10, comprobante por WhatsApp">
  <button id="mp_go">Registrar y aprobar pago</button><p id="mp_e" class="err" hidden></p></div>
  <div class="card" style="margin-top:14px"><h2>Pagos</h2><p class="note">Los pagos en línea se aprueban solos. Antes de aprobar una transferencia, confirma en tu cuenta bancaria que el dinero llegó. Al aprobar, el plan se activa solo si ya están los planes de la médica y del Personal Coach.</p>${d.payments.length ? `<div class="tw"><table><tr><th>Fecha</th><th>Paciente</th><th>Nivel</th><th>Valor</th><th>Referencia</th><th>Comprobante</th><th>Estado</th><th></th></tr>${d.payments.map(x => `<tr><td>${fmt(x.created_at)}</td><td><a href="#" data-pid="${x.patient_id}">${esc(x.patient)}</a></td><td>${x.months > 1 ? x.level + '–' + (x.level + x.months - 1) + ' <span class="pill">' + x.months + ' meses</span>' : x.level}</td><td>${cop(x.amount)}</td><td>${esc(x.ref)}</td><td>${x.file ? `<a href="/api/files/${x.file.id}" download>${esc(x.file.name)}</a>` : '—'}</td><td>${PS[x.status] || esc(x.status)}${x.method === 'en_linea' ? '<div class="note">Pago en línea' + (x.status === 'pendiente' ? ': se aprueba solo cuando la pasarela confirma. Aprueba a mano solo si ya ves el cobro en Wompi.' : ' · aprobado por la pasarela') + '</div>' : ''}${x.origin === 'equipo' ? '<div class="note">Registrado por el equipo' + (x.note ? ': ' + esc(x.note) : '') + '</div>' : ''}${x.reason ? `<div class="note">${esc(x.reason)}</div>` : ''}${x.refund_requested && x.status === 'aprobado' ? '<div class="note" style="color:var(--warn)">Pidió devolución</div>' : ''}${slaChip(x.sla)}</td><td>${x.status === 'pendiente' ? `<button class="sm" data-ap="${x.id}">Aprobar</button> <button class="alt sm" data-rj="${x.id}">Rechazar</button>` : x.status === 'aprobado' && x.refund_requested ? `<button class="alt sm" data-rf="${x.id}">Marcar devuelto</button>` : ''}</td></tr>`).join('')}</table></div>` : '<p class="note">Aún no hay transferencias.</p>'}<p class="err" id="perr"></p></div>
  <div class="card" style="margin-top:14px"><h2>Vigencias y renovaciones</h2>${ren.length ? `<div class="tw"><table><tr><th>Paciente</th><th>Estado</th><th>Nivel</th><th>Vence</th><th>Días</th></tr>${ren.map(r => `<tr><td><a href="#" data-pid="${r.patient_id}">${esc(r.patient)}</a></td><td>${stPill(r.state)}${slaChip(r.sla)}</td><td>${r.level || '—'}${r.credits ? ` <span class="pill ok">+${r.credits} prepagado${r.credits > 1 ? 's' : ''}</span>` : ''}</td><td>${r.end ? ddate(r.end) : '—'}</td><td>${r.days_left == null ? '—' : r.days_left}</td></tr>`).join('')}</table></div>` : '<p class="note">Aún no hay pacientes con el ingreso completo.</p>'}</div>`;
  const act = async (url, body) => { const r = await api(url, body); if (r.ok) teamHome(u); else $('perr').textContent = r.d.error || 'Error'; };
  const mpFill = () => { const r = ren.find(x => String(x.patient_id) === $('mp_p').value); $('mp_go').disabled = false;
    if (!r) { $('mp_i').textContent = ''; $('mp_a').value = ''; return; }
    if (r.manual_ok !== true) { $('mp_i').textContent = r.manual_ok; $('mp_go').disabled = true; $('mp_a').value = ''; return; }
    const o = r.options.find(x => String(x.months) === $('mp_m').value) || r.options[0]; $('mp_a').value = o.final;
    $('mp_i').textContent = 'Nivel ' + r.next_level + (o.months > 1 ? ' a ' + (r.next_level + o.months - 1) : '') + ' · valor que le corresponde: ' + cop(o.final) + '. Puedes cambiarlo si recibiste otro valor.'; };
  $('mp_p').onchange = $('mp_m').onchange = mpFill;
  $('mp_go').onclick = async () => { const r = ren.find(x => String(x.patient_id) === $('mp_p').value); if (!r) { $('mp_e').hidden = false; $('mp_e').textContent = 'Elige el paciente'; return; }
    if (!confirm('¿Registrar y aprobar este pago de ' + cop($('mp_a').value) + ' para ' + r.patient + '? Ya debes haber confirmado en el banco que el dinero llegó.')) return;
    const x = await api('/api/payments/manual', { patient_id: r.patient_id, months: $('mp_m').value, amount: $('mp_a').value, note: $('mp_n').value });
    if (!x.ok) { $('mp_e').hidden = false; $('mp_e').textContent = x.d.error || 'No se pudo registrar'; return; } teamHome(u); };
  document.querySelectorAll('[data-pid]').forEach(a => a.onclick = e => { e.preventDefault(); if (u.role === 'admin') return; /* la Administrativa no abre fichas clínicas */ T.tab = 'ingresos'; T.sel = a.dataset.pid; teamHome(u); });
  document.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => { if (confirm('¿Ya confirmaste en el banco que el dinero llegó? Al aprobar, el plan del paciente se activa si ya están los planes.')) act(`/api/payments/${b.dataset.ap}/approve`, {}); });
  document.querySelectorAll('[data-rj]').forEach(b => b.onclick = () => { const td = b.parentElement; td.innerHTML = `<textarea rows="2" placeholder="Motivo (el paciente lo recibe por correo)"></textarea><div class="row"><button class="sm" data-ok>Rechazar</button><button class="alt sm" data-no>Cancelar</button></div>`; td.querySelector('[data-ok]').onclick = () => act(`/api/payments/${b.dataset.rj}/reject`, { reason: td.querySelector('textarea').value }); td.querySelector('[data-no]').onclick = () => paymentsView(u, d); });
  document.querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { if (confirm('¿Ya devolviste el dinero al paciente?')) act(`/api/payments/${b.dataset.rf}/refunded`, {}); });
}
function alertsView(u, alerts) {
  const kind = { alarma: 'Señal de alarma', sintomas: 'Síntomas', ingreso: 'Ingreso', plan_pendiente: 'Falta plan', desbloqueo: 'Nivel desbloqueado', perfil: 'Perfil de entrenamiento', reembolso: 'Devolución', plazo: 'Plazo' };
  $('tv').innerHTML = pushCard(true) + `<div class="card"><h2>Alertas</h2>${alerts.length ? `<div class="tw"><table><tr><th>Fecha</th><th>Paciente</th><th>Alerta</th><th></th></tr>${alerts.map(a => `<tr><td>${fmt(a.ts)}</td><td><a href="#" data-pid="${a.patient_id}">${esc(a.patient)}</a></td><td><span class="pill ${['alarma', 'sintomas', 'plazo'].includes(a.kind) && !a.resolved_at ? 'warn' : ''}">${kind[a.kind] || esc(a.kind)}</span> ${esc(a.text)}</td><td>${a.resolved_at ? `<span class="note">Resuelta${a.resolution ? ': ' + esc(a.resolution) : ''}</span>` : `<button class="alt sm" data-res="${a.id}">Marcar resuelta</button>`}</td></tr>`).join('')}</table></div>` : empty('alertas', 'Sin alertas por ahora', 'Aquí llegan los nuevos ingresos y los síntomas que reporten los pacientes.')}</div>`;
  document.querySelectorAll('[data-res]').forEach(b => b.onclick = () => { // pide una nota corta antes de resolver
    const td = b.parentElement; td.innerHTML = `<label class="note" style="margin:0">¿Qué se hizo? (opcional)</label><textarea rows="2" placeholder="Ej. Se llamó a la paciente, sin urgencia"></textarea><div class="row"><button class="sm" data-ok>Confirmar</button><button class="alt sm" data-no>Cancelar</button></div>`;
    td.querySelector('[data-ok]').onclick = async () => { await api(`/api/alerts/${b.dataset.res}/resolve`, { note: td.querySelector('textarea').value }); teamHome(u); };
    td.querySelector('[data-no]').onclick = () => alertsView(u, alerts);
  });
  document.querySelectorAll('[data-pid]').forEach(a => a.onclick = e => { e.preventDefault(); if (u.role === 'admin') return; /* la Administrativa no abre fichas clínicas */ T.tab = 'ingresos'; T.sel = a.dataset.pid; teamHome(u); });
}
async function settingsView() {
  const r = await api('/api/settings'); if (!r.ok) return;
  const c = r.d; let ch = c.canales;
  const draw = (msg, bad) => {
    $('tv').innerHTML = `<div class="card"><h2>Ajustes</h2><label for="st">Tarifa mensual (COP)</label><input id="st" type="number" inputmode="numeric" value="${esc(c.tarifa)}"><label for="sc">Correo de atención</label><input id="sc" type="email" value="${esc(c.correo)}">
    <h3>Cuenta de recaudo</h3><p class="note">Es la cuenta que ve el paciente para hacer la transferencia.</p><label for="cb">Banco</label><input id="cb" value="${esc(c.cuenta.banco)}"><label for="ct">Tipo de cuenta</label><input id="ct" value="${esc(c.cuenta.tipo)}"><label for="cn">Número de cuenta</label><input id="cn" value="${esc(c.cuenta.numero)}" inputmode="numeric"><label for="cu">Titular</label><input id="cu" value="${esc(c.cuenta.titular)}">
    <h3>Contacto con la médica</h3><p class="note">A este WhatsApp escribe el paciente desde la pestaña Síntomas. Si lo dejas vacío se usa el primer canal.</p><label for="mn">Nombre</label><input id="mn" value="${esc(c.medico_nom || '')}"><label for="mw">WhatsApp de la médica</label><input id="mw" value="${esc(c.medico_wa || '')}" inputmode="tel">
    <h3>Canales de WhatsApp</h3>${ch.map((x, i) => `<div class="row3"><input data-i="${i}" data-f="nom" value="${esc(x.nom)}" aria-label="Nombre"><input data-i="${i}" data-f="num" value="${esc(x.num)}" aria-label="Número" inputmode="tel"><label class="chk" style="margin:0"><input type="checkbox" data-i="${i}" data-f="disp" ${x.disp ? 'checked' : ''}><span>Disponible</span></label></div>`).join('')}
    <button class="alt sm" id="add">Agregar canal</button><button id="sv">Guardar ajustes</button>${msg ? `<p class="${bad ? 'err' : 'ok-t'}">${esc(msg)}</p>` : ''}<p class="note">La tarifa y los canales se actualizan solos en los términos que ve el paciente. Los consentimientos ya aceptados conservan la versión que cada paciente vio.</p></div><div class="card" id="bkbox"></div>`;
    backupBox();
    document.querySelectorAll('[data-i]').forEach(el => el.onchange = el.oninput = () => { ch[el.dataset.i][el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; });
    $('add').onclick = () => { ch.push({ nom: '', num: '', disp: true }); draw(); };
    $('sv').onclick = async () => { const cuenta = { banco: $('cb').value, tipo: $('ct').value, numero: $('cn').value, titular: $('cu').value }; const x = await api('/api/settings', { tarifa: $('st').value, correo: $('sc').value, medico_nom: $('mn').value, medico_wa: $('mw').value, canales: ch, cuenta }); c.cuenta = cuenta; if (x.ok) { c.tarifa = x.d.tarifa; c.correo = x.d.correo; c.cuenta = x.d.cuenta; ch = x.d.canales; draw('Ajustes guardados'); } else { c.tarifa = $('st').value; c.correo = $('sc').value; draw(x.d.error || 'Error', true); } };
  };
  draw();
}
async function backupBox() {
  const r = await api('/api/backup/status'), b = $('bkbox'); if (!r.ok || !b) return;
  const d = r.d, f = t => new Date(t).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }), old = !d.last_download || Date.now() - d.last_download > 7 * 864e5;
  b.innerHTML = `<h2>Copias de seguridad</h2><p class="note">El respaldo incluye toda la información (pacientes, planes, pagos, auditoría y archivos) y va <b>cifrado</b>: solo se puede abrir con la llave APP_KEY. Guárdalo fuera de la plataforma (tu computador y un disco o nube personal).</p>
  <p class="${old ? 'err' : 'ok-t'}">${d.last_download ? 'Última descarga: ' + esc(f(d.last_download)) : 'Aún no has descargado ningún respaldo.'}${old ? ' Se recomienda descargar uno cada semana.' : ''}</p>
  <a href="/api/backup/download"><button type="button">Descargar respaldo ahora</button></a>
  <p class="note" style="margin-top:12px">Copia automática diaria dentro del servidor (últimas 7, solo base de datos): ${d.auto.length ? d.auto.map(x => esc(f(x.ts))).join(' · ') : 'aún no hay.'}</p>`;
}
async function accountsView(msg, bad, temp) {
  const r = await api('/api/users'); if (!r.ok) return;
  const RN = { equipo: 'Doctora', asesor: 'Entrenador', admin: 'Administrativa' };
  $('tv').innerHTML = `<div class="card"><h2>Cuentas del equipo</h2><div class="tw"><table class="stack"><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th></tr>${r.d.users.map(x => `<tr><td>${esc(x.name || '—')}</td><td>${esc(x.email)}</td><td>${RN[x.role]}</td><td>${x.must_change ? 'Debe cambiar su clave' : 'Activa'}</td></tr>`).join('')}</table></div></div>
  <div class="card" style="margin-top:14px"><h3 style="margin-top:0">Agregar una persona</h3><label for="ua-n">Nombre</label><input id="ua-n" autocomplete="off"><label for="ua-e">Correo</label><input id="ua-e" type="email" inputmode="email" autocapitalize="none" autocomplete="off"><label for="ua-r">Rol</label><select id="ua-r"><option value="asesor">Entrenador</option><option value="equipo">Doctora</option><option value="admin">Administrativa</option></select><button id="ua-b">Crear cuenta</button>${msg ? `<p class="${bad ? 'err' : 'ok-t'}" role="status">${esc(msg)}</p>` : ''}${temp ? `<p class="note">Clave temporal (se muestra una sola vez; deberá cambiarla al entrar): <b>${esc(temp)}</b></p>` : ''}</div>`;
  $('ua-b').onclick = async () => {
    const x = await api('/api/users', { name: $('ua-n').value.trim(), email: $('ua-e').value.trim(), role: $('ua-r').value });
    if (!x.ok) return accountsView(x.d?.error || 'No se pudo crear', true);
    accountsView('Cuenta creada.', false, x.d.tempPassword);
  };
}
async function activityView() {
  const a = await api('/api/audit'); if (!a.ok) return;
  $('tv').innerHTML = `<div class="card"><h2>Actividad reciente</h2><div class="tw"><table><tr><th>Fecha</th><th>Acción</th><th>Detalle</th></tr>${a.d.events.slice(0, 60).map(x => `<tr><td>${fmt(x.ts)}</td><td>${esc(x.action)}</td><td>${esc(x.target || '')}</td></tr>`).join('')}</table></div></div>`;
}
/* ===== App instalable (PWA) ===== */
let instEv = null;
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installInner() {
  if (instEv) return `<p><b>Instala Metavyx en tu celular</b></p><p class="note">Ábrela como una app, desde un ícono en tu pantalla de inicio, sin entrar al navegador.</p><button id="instbtn">Instalar la app</button><button class="alt" id="instno">Ahora no</button>`;
  if (isIOS()) return `<p><b>Instala Metavyx en tu iPhone</b></p><ol class="note"><li>Abre esta página en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (el cuadro con la flecha hacia arriba).</li><li>Elige <b>Agregar a pantalla de inicio</b> y toca <b>Agregar</b>.</li></ol><button class="alt" id="instno">Listo, ya la agregué</button>`;
  return `<p><b>Instala Metavyx en tu celular</b></p><p class="note">En Chrome, toca el menú <b>⋮</b> (arriba a la derecha) y elige <b>Instalar app</b> o <b>Agregar a la pantalla de inicio</b>.</p><button class="alt" id="instno">Ahora no</button>`;
}
function installCard() { return isStandalone() || lsGet('mvx_inst') ? '' : `<div class="card" id="instbox" style="margin-bottom:14px">${installInner()}</div>`; }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); instEv = e; const b = document.getElementById('instbox'); if (b) b.innerHTML = installInner(); });
window.addEventListener('appinstalled', () => { lsSet('mvx_inst', '1'); const b = document.getElementById('instbox'); if (b) b.remove(); });
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('#instbtn, #instno'); if (!t) return;
  if (t.id === 'instbtn' && instEv) { instEv.prompt(); await instEv.userChoice.catch(() => {}); instEv = null; }
  lsSet('mvx_inst', '1'); const b = document.getElementById('instbox'); if (b) b.remove();
});
/* ===== Avisos en el celular (push) ===== */
const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64ToU8 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
const pushCard = team => `<div class="card" id="pushbox" ${team ? 'data-team="1" ' : ''}style="margin-bottom:14px"></div>`;
async function pushRefresh() {
  const box = document.getElementById('pushbox'); if (!box) return;
  if (isIOS() && !isStandalone()) { box.innerHTML = '<p><b>Avisos en tu celular</b></p><p class="note">En iPhone, primero instala la app en tu pantalla de inicio (pasos de arriba) y ábrela desde allí. Después podrás activar los avisos.</p>'; return; }
  if (!pushOk()) { box.remove(); return; }
  let sub = null; try { sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); } catch { /* sin soporte */ }
  if (Notification.permission === 'denied') box.innerHTML = '<p><b>Avisos bloqueados</b></p><p class="note">Bloqueaste las notificaciones de este sitio. Para activarlas, toca el candado junto a la dirección, entra a Permisos y permite Notificaciones.</p>';
  else if (sub && Notification.permission === 'granted') box.innerHTML = '<p><b>Avisos activados en este dispositivo</b></p><p class="note">Te avisaremos al celular sin mostrar datos de salud en la pantalla bloqueada.</p><button class="alt" id="pushoff">Desactivar avisos</button>';
  else box.innerHTML = '<p><b>Activa los avisos en tu celular</b></p><p class="note">' + (box.dataset.team ? 'Te avisamos cuando un paciente reporte síntomas, complete su ingreso o haya una transferencia por aprobar.' : 'Te avisamos cuando se apruebe tu pago, tu plan esté activo o esté por vencer.') + ' Los mensajes no incluyen datos de salud.</p><button id="pushon">Activar avisos</button><p class="err" id="pushmsg" hidden></p>';
}
new MutationObserver(() => { const b = document.getElementById('pushbox'); if (b && !b.firstChild && !b.dataset.busy) { b.dataset.busy = '1'; pushRefresh().finally(() => delete b.dataset.busy); } }).observe(document.body, { childList: true, subtree: true });
async function pushUnsub() { try { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) { await api('/api/push/unsubscribe', { endpoint: s.endpoint }); await s.unsubscribe(); } } catch { /* sin suscripción */ } }
document.addEventListener('click', async e => {
  const t = e.target.closest && e.target.closest('#pushon, #pushoff'); if (!t) return;
  if (t.id === 'pushoff') { await pushUnsub(); document.getElementById('pushbox').innerHTML = ''; return; }
  const say = m => { const x = document.getElementById('pushmsg'); if (x) { x.hidden = false; x.textContent = m; } };
  try {
    if (await Notification.requestPermission() !== 'granted') return say('No se activaron los avisos. Puedes intentarlo de nuevo cuando quieras.');
    const k = await api('/api/push/key'); if (!k.ok) return say('No se pudo activar. Intenta de nuevo.');
    const reg = await navigator.serviceWorker.ready; const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(k.d.key) });
    const r = await api('/api/push/subscribe', sub.toJSON()); if (!r.ok) return say('No se pudo activar. Intenta de nuevo.');
    document.getElementById('pushbox').innerHTML = '';
  } catch { say('Este navegador no permite avisos. Prueba desde la app instalada.'); }
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
/* ---- Movimiento con datos reales: los números cuentan, los anillos y las líneas se dibujan, las barras crecen y las tarjetas entran en cascada.
   Pasa una sola vez por sesión y vista (data-fx es la clave); con movimiento reducido solo queda el fundido. Solo transform, opacity y trazos SVG. ---- */
const RM = matchMedia('(prefers-reduced-motion: reduce)'), FXD = new Set();
const fxN = (v, dec = 0) => Number(v).toLocaleString('es-CO', { minimumFractionDigits: dec, maximumFractionDigits: dec });
function fxCount(n) {
  const to = Number(n.dataset.count), dec = Number(n.dataset.dec || 0), t0 = performance.now(), D = 800;
  if (!isFinite(to)) return;
  const f = t => { const k = Math.min(1, (t - t0) / D); n.textContent = fxN(to * (1 - Math.pow(1 - k, 3)), dec); if (k < 1) requestAnimationFrame(f); };
  n.textContent = fxN(0, dec); requestAnimationFrame(f);
}
function fxArm(el) {
  const key = el.dataset.fx; if (key) { if (FXD.has(key)) return; FXD.add(key); }
  const rv = el.hasAttribute('data-reveal'); if (RM.matches && !rv) return;
  if (rv) [...el.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 8)));
  el.classList.add('fx-pre'); void el.offsetWidth;
  requestAnimationFrame(() => { el.classList.remove('fx-pre'); if (rv) setTimeout(() => el.classList.remove('rv'), 1300); });
  if (!RM.matches) el.querySelectorAll('[data-count]').forEach(fxCount);
}
new MutationObserver(() => document.querySelectorAll('[data-fx]:not([data-fxd])').forEach(e => { e.dataset.fxd = '1'; fxArm(e); })).observe($app, { childList: true, subtree: true });
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const iniciales = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

home();

// Tablas anchas: en pantallas angostas cada fila se muestra como una tarjeta con su etiqueta (CSS: table.stack)
(() => {
  const mark = () => document.querySelectorAll('table:not([data-st])').forEach(t => {
    t.dataset.st = '1'; const rows = t.rows; if (rows.length < 2) return;
    const head = [...rows[0].cells]; if (head.length < 4 || !head.every(c => c.tagName === 'TH')) return;
    for (let i = 1; i < rows.length; i++) [...rows[i].cells].forEach((c, j) => { if (head[j]) c.dataset.l = head[j].textContent.trim(); });
    t.classList.add('stack');
  });
  let q = 0; new MutationObserver(() => { cancelAnimationFrame(q); q = requestAnimationFrame(mark); }).observe(document.getElementById('app'), { childList: true, subtree: true }); mark();
})();
