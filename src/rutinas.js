'use strict';
// Rutinas del Personal Coach: divisiones por grupo muscular (lunes pecho, martes espalda…) armadas a partir de un banco de
// ejercicios. Los ejercicios se eligen según lo que el paciente describe: nivel, lugar, días, objetivo y molestias o lesiones.
// Son un punto de partida: el coach las revisa y ajusta antes de guardarlas.

// ---- Banco de ejercicios (en cada grupo, de mejor a peor opción) ----
// l: lugares  · nv: nivel mínimo (0 empezando, 1 intermedio, 2 avanzado) · c: compuesto · ev: zonas con molestia que lo desaconsejan
// imp: con impacto · t: se mide en segundos
const G = 'gym', C = 'casa', GC = ['gym', 'casa'];
const x = (g, n, l, nv, o = {}) => ({ g, n, l: Array.isArray(l) ? l : [l], nv, c: !!o.c, ev: o.ev || [], imp: !!o.imp, t: !!o.t, nota: o.nota || '' });
const BANCO = [
  // pecho
  x('pecho', 'Press de pecho en máquina', G, 0, { c: 1, ev: ['hombro'] }), x('pecho', 'Press de banca con barra', G, 1, { c: 1, ev: ['hombro'] }),
  x('pecho', 'Press inclinado con mancuernas', G, 1, { c: 1, ev: ['hombro'] }), x('pecho', 'Press plano con mancuernas', G, 0, { c: 1, ev: ['hombro'] }),
  x('pecho', 'Flexiones', GC, 1, { c: 1, ev: ['muneca', 'hombro'] }), x('pecho', 'Flexiones inclinadas (manos en un banco o mesa)', GC, 0, { c: 1, ev: ['muneca'] }),
  x('pecho', 'Press con mancuernas en el suelo', C, 0, { c: 1, ev: ['hombro'] }), x('pecho', 'Aperturas en máquina (peck deck)', G, 0), x('pecho', 'Cruce de poleas', G, 1), x('pecho', 'Aperturas con mancuernas', GC, 1, { ev: ['hombro'] }),
  // tríceps
  x('triceps', 'Extensión de tríceps en polea', G, 0), x('triceps', 'Fondos en paralelas', G, 2, { c: 1, ev: ['hombro', 'muneca'] }), x('triceps', 'Fondos en banco', GC, 1, { ev: ['hombro', 'muneca'] }),
  x('triceps', 'Press francés con mancuerna', GC, 1, { ev: ['codo'] }), x('triceps', 'Patada de tríceps con mancuerna', GC, 0), x('triceps', 'Extensión de tríceps con banda', C, 0),
  // espalda
  x('espalda', 'Jalón al pecho', G, 0, { c: 1 }), x('espalda', 'Remo en máquina', G, 0, { c: 1 }), x('espalda', 'Remo con barra', G, 2, { c: 1, ev: ['espalda'] }), x('espalda', 'Remo en polea baja', G, 0, { c: 1 }),
  x('espalda', 'Dominadas', G, 2, { c: 1, ev: ['hombro'] }), x('espalda', 'Dominadas asistidas', G, 1, { c: 1 }), x('espalda', 'Remo con mancuerna a una mano', GC, 0, { c: 1 }),
  x('espalda', 'Remo con banda', C, 0, { c: 1 }), x('espalda', 'Jalón con banda', C, 0, { c: 1 }), x('espalda', 'Superman', GC, 0, { ev: ['espalda'] }), x('espalda', 'Pullover en polea', G, 1),
  // bíceps
  x('biceps', 'Curl con mancuernas', GC, 0), x('biceps', 'Curl con barra Z', G, 1), x('biceps', 'Curl martillo', GC, 0), x('biceps', 'Curl en polea', G, 0), x('biceps', 'Curl con banda', C, 0), x('biceps', 'Curl concentrado', GC, 1),
  // pierna
  x('pierna', 'Prensa de piernas', G, 0, { c: 1, ev: ['rodilla'] }), x('pierna', 'Sentadilla con barra', G, 2, { c: 1, ev: ['rodilla', 'espalda'] }), x('pierna', 'Sentadilla goblet', GC, 0, { c: 1, ev: ['rodilla'] }),
  x('pierna', 'Sentadilla a una silla o caja', GC, 0, { c: 1 }), x('pierna', 'Peso muerto rumano con mancuernas', GC, 1, { c: 1, ev: ['espalda'] }), x('pierna', 'Curl femoral en máquina', G, 0),
  x('pierna', 'Extensión de cuádriceps en máquina', G, 0, { ev: ['rodilla'] }), x('pierna', 'Zancadas en el sitio', GC, 0, { c: 1, ev: ['rodilla'] }), x('pierna', 'Zancadas caminando', GC, 1, { c: 1, ev: ['rodilla'], imp: 1 }),
  x('pierna', 'Sentadilla búlgara', GC, 2, { c: 1, ev: ['rodilla'] }), x('pierna', 'Elevación de talones', GC, 0), x('pierna', 'Abductores en máquina', G, 0),
  // glúteo
  x('gluteo', 'Hip thrust', GC, 1, { c: 1, nota: 'En casa, con una mochila con peso sobre la cadera.' }), x('gluteo', 'Puente de glúteo', GC, 0, { c: 1 }), x('gluteo', 'Patada de glúteo en polea', G, 0),
  x('gluteo', 'Abducción de cadera con banda', GC, 0), x('gluteo', 'Puente de glúteo a una pierna', GC, 2, { c: 1 }), x('gluteo', 'Peso muerto con una pierna', GC, 2, { ev: ['espalda'] }),
  // hombro
  x('hombro', 'Press de hombro en máquina', G, 0, { c: 1, ev: ['hombro'] }), x('hombro', 'Press de hombro con mancuernas', GC, 1, { c: 1, ev: ['hombro'] }), x('hombro', 'Press militar con barra', G, 2, { c: 1, ev: ['hombro', 'espalda'] }),
  x('hombro', 'Elevaciones laterales', GC, 0), x('hombro', 'Vuelos posteriores (pájaros)', GC, 0), x('hombro', 'Face pull', G, 0), x('hombro', 'Press de hombro con banda', C, 0, { c: 1, ev: ['hombro'] }),
  // abdomen
  x('abdomen', 'Plancha', GC, 0, { t: 1, ev: ['muneca'] }), x('abdomen', 'Abdominales con control', GC, 0, { ev: ['cuello'] }), x('abdomen', 'Dead bug', GC, 0), x('abdomen', 'Bird-dog', GC, 0),
  x('abdomen', 'Plancha lateral', GC, 1, { t: 1, ev: ['hombro'] }), x('abdomen', 'Elevación de piernas', GC, 1, { ev: ['espalda'] }), x('abdomen', 'Abdominal en polea', G, 1)
];
const GRUPOS = { pecho: 'Pecho', triceps: 'Tríceps', espalda: 'Espalda', biceps: 'Bíceps', pierna: 'Pierna', gluteo: 'Glúteo', hombro: 'Hombro', abdomen: 'Abdomen' };

// ---- Divisiones por días a la semana: [día, nombre del día, [[grupo, cuántos ejercicios], …]] ----
const SPLITS = {
  2: [['Lunes', 'Torso', [['pecho', 2], ['espalda', 2], ['hombro', 1], ['biceps', 1], ['triceps', 1]]], ['Jueves', 'Pierna y glúteo', [['pierna', 3], ['gluteo', 2], ['abdomen', 1]]]],
  3: [['Lunes', 'Pecho y tríceps', [['pecho', 3], ['triceps', 2]]], ['Miércoles', 'Espalda y bíceps', [['espalda', 3], ['biceps', 2]]], ['Viernes', 'Pierna, glúteo y hombro', [['pierna', 3], ['gluteo', 1], ['hombro', 1], ['abdomen', 1]]]],
  4: [['Lunes', 'Pecho y tríceps', [['pecho', 3], ['triceps', 2]]], ['Martes', 'Espalda y bíceps', [['espalda', 3], ['biceps', 2]]], ['Jueves', 'Pierna y glúteo', [['pierna', 3], ['gluteo', 2]]], ['Viernes', 'Hombro y abdomen', [['hombro', 3], ['abdomen', 2]]]],
  5: [['Lunes', 'Pecho y tríceps', [['pecho', 3], ['triceps', 2]]], ['Martes', 'Espalda y bíceps', [['espalda', 3], ['biceps', 2]]], ['Miércoles', 'Pierna', [['pierna', 4], ['abdomen', 1]]], ['Jueves', 'Hombro y abdomen', [['hombro', 3], ['abdomen', 2]]], ['Viernes', 'Glúteo y pierna', [['gluteo', 3], ['pierna', 2]]]]
};
const DESC = { 2: 'Torso un día y pierna otro. Para quien tiene poco tiempo.', 3: 'Pecho, espalda y pierna en tres días, con descanso entre ellos.', 4: 'Una división clásica de cuatro días: pecho, espalda, pierna y hombro.', 5: 'Un grupo muscular por día, de lunes a viernes. Para quien ya tiene base.' };
const RESUMEN = { 2: 'Torso y pierna', 3: 'Pecho, espalda y pierna', 4: 'Pecho, espalda, pierna y hombro', 5: 'Un grupo por día' };
const CAL = 'Calienta 5 minutos (movilidad y una serie ligera) antes de empezar.';
const DIAS_SEM = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// ---- Lectura del perfil del paciente ----
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const tiene = (txt, re) => re.test(norm(txt));
const imc = d => { const p = Number(d.peso), t = Number(d.talla) / 100; return p > 0 && t > 0 ? p / (t * t) : null; };
const banda = (v, lo, hi, paso, u) => { v = Number(v); if (!Number.isFinite(v) || v <= 0) return null; if (v < lo) return { lo: null, hi: lo, label: `Menos de ${lo} ${u}` }; if (v >= hi) return { lo: hi, hi: null, label: `${hi} ${u} o más` }; const a = Math.floor(v / paso) * paso; return { lo: a, hi: a + paso, label: `${a} a ${a + paso} ${u}` }; };
function bandas(d) { return { peso: banda(d.peso, 40, 120, 10, 'kg'), talla: banda(d.talla, 140, 190, 10, 'cm'), cint: banda(d.cint, 60, 130, 10, 'cm') }; }
function perfil(d) {
  const nivel = ['nunca', '<3m'].includes(d.tiempo) || d.veces === '0' ? 'bajo' : (['1-3a', '3a+'].includes(d.tiempo) && ['3-4', '5+'].includes(d.veces)) ? 'alto' : d.tiempo || d.veces ? 'medio' : (['bajo', 'medio', 'alto'].includes(d.nivel) ? d.nivel : 'bajo');
  return { nivel, lugar: ['gym', 'casa', 'ambos'].includes(d.lugar) ? d.lugar : 'ambos', dias: [2, 3, 4, 5].includes(Number(d.dias)) ? Number(d.dias) : 3 };
}
// Objetivo en palabras del paciente (campo «objg») → perder grasa, ganar músculo, glúteo o salud general
// Riesgo por promedio: cintura/altura de 0,5 o más, o IMC desde 27, suele pedir bajar grasa aunque el paciente no lo diga
const ict = d => { const c = Number(d.cint), t = Number(d.talla); return c > 0 && t > 0 ? c / t : null; };
const riesgo = d => { const r = ict(d), i = imc(d); return (r !== null && r >= 0.5) || (i !== null && i >= 27); };
function objetivo(d) {
  const t = d.objg || '', dicho = tiene(t, /baj|perd|grasa|adelgaz|defin|quemar|peso|abdomen|barriga|cintura/), mus = tiene(t, /musc|masa|volumen|hipertrof|fuerza|ganar|aument|tonific/);
  return { perder: dicho || (!mus && riesgo(d)), implicito: !dicho && !mus && riesgo(d), musculo: tiene(t, /musc|masa|volumen|hipertrof|fuerza|ganar|aument|tonific/), gluteo: tiene(t, /gluteo|cola|pompis|trasero/) };
}
// Molestias o lesiones que cuenta el paciente («pat»): se evitan los ejercicios que las empeoran
const ZONAS = [['rodilla', /rodilla|menisco|ligament|tendinitis rotul/, 'Rodilla'], ['espalda', /espalda|lumbar|hernia|columna|ciatic|escoliosis|disco/, 'Espalda baja'], ['hombro', /hombro|manguito|clavicula/, 'Hombro'],
  ['muneca', /muneca|tunel carpiano/, 'Muñeca'], ['cuello', /cuello|cervical/, 'Cuello'], ['codo', /codo|epicondil/, 'Codo']];
function limitaciones(d) { const t = d.pat || ''; return ZONAS.filter(z => tiene(t, z[1])).map(z => ({ id: z[0], label: z[2] })); }

// ---- Armado de la rutina ----
function esquema(nivel, obj, c, t) {
  if (t) return { s: nivel === 'bajo' ? '2' : '3', r: nivel === 'alto' ? '45 s' : nivel === 'medio' ? '40 s' : '20-30 s' };
  if (obj.musculo && !obj.perder) return nivel === 'bajo' ? { s: '3', r: c ? '10-12' : '12' } : { s: nivel === 'alto' && c ? '4' : '3', r: c ? '6-10' : '10-12' };
  if (obj.perder) return { s: nivel === 'bajo' ? '2-3' : '3', r: c ? '12' : '12-15' };
  return { s: nivel === 'bajo' ? '2-3' : '3', r: c ? '10-12' : '12' };
}
function elegir(grupo, n, ctx) {
  const pool = BANCO.filter(b => b.g === grupo && b.nv <= ctx.nv && b.l.includes(ctx.lugar) && !b.ev.some(z => ctx.evitar.has(z)) && !(ctx.sinImpacto && b.imp));
  // mejores primero: el más exigente que su nivel permite, compuestos antes que aislados; sin repetir ejercicios en la semana
  pool.sort((a, b) => (ctx.usados.has(a.n) - ctx.usados.has(b.n)) || (b.c - a.c) || (b.nv - a.nv));
  const sel = pool.slice(0, n); sel.forEach(b => ctx.usados.add(b.n));
  if (ctx.glut && grupo === 'gluteo') sel.sort((a, b) => b.c - a.c);
  return sel;
}
function armar(dias, lugar, d, p) {
  const obj = objetivo(d), lim = limitaciones(d), i = imc(d), nv = ['bajo', 'medio', 'alto'].indexOf(p.nivel);
  const sinImpacto = (i && i >= 35) || Number(d.peso) >= 110, evitar = new Set(lim.map(z => z.id)), usados = new Set(), aj = [], ctx = { nv, lugar, evitar, usados, sinImpacto, glut: obj.gluteo };
  const cardio = { n: sinImpacto ? 'Cardio sin impacto (bicicleta, elíptica o caminata inclinada)' : 'Cardio suave (bicicleta, elíptica o caminata inclinada)', s: '1', r: (obj.perder ? { bajo: '15 min', medio: '20 min', alto: '25 min' }[p.nivel] : '15 min') };
  const split = SPLITS[dias].map(([dia, nom, gr]) => [dia, nom, gr.map(([g, n], gi) => [g, (obj.gluteo && g === 'gluteo' ? n + 1 : n) + (p.nivel === 'alto' && gi === 0 && dias <= 4 ? 1 : 0)])]);
  const out = split.map(([dia, nom, gr], k) => {
    const ej = [];
    gr.forEach(([g, n]) => elegir(g, n, ctx).forEach(b => { const e = esquema(p.nivel, obj, b.c, b.t); ej.push({ n: b.n, s: e.s, r: e.r, nota: b.nota }); }));
    const tope = { bajo: 5, medio: 7, alto: 9 }[p.nivel] + (dias <= 3 ? 1 : 0); if (ej.length > tope) ej.length = tope;
    if (obj.perder || k === split.length - 1) ej.push({ ...cardio });
    return { n: `${dia} · ${nom}`, nota: CAL, e: ej };
  });
  if (lim.length) aj.push(`Molestias que describió (${lim.map(z => z.label.toLowerCase()).join(', ')}): se evitaron los ejercicios que más las cargan. Revisa con el paciente.`);
  if (sinImpacto) aj.push('Bajo impacto: sin saltos, trote ni zancadas con salto; el cardio es de bajo impacto.');
  if (obj.implicito) aj.push(`Por sus medidas${ict(d) !== null ? ' (cintura/altura ' + ict(d).toFixed(2).replace('.', ',') + ')' : ''} se priorizó bajar grasa y mejorar la salud metabólica: confírmalo con el paciente.`);
  if (obj.perder) aj.push('Objetivo de bajar grasa: series de más repeticiones, descansos cortos (45 a 60 s) y cardio al final de cada sesión.');
  else if (obj.musculo) aj.push('Objetivo de ganar músculo: compuestos pesados primero, 6 a 10 repeticiones; sube la carga cuando completes todas las series.');
  if (obj.gluteo) aj.push('Pidió trabajar el glúteo: se agregó un ejercicio de glúteo extra.');
  return { dias: out, aj, obj };
}
function notasGenerales(d, aj) {
  const m = [];
  if (d.edad === '55+') m.push('Más tiempo de calentamiento y descansos más largos entre series (90 s a 2 min).');
  if (['nunca', '<3m'].includes(d.tiempo) || d.veces === '0') m.push('Empieza con 2 series por ejercicio las dos primeras semanas.');
  if (d.sueno === 'mala' || d.horas === '<5') m.push('Si durmió mal, reduce una serie por ejercicio ese día.');
  if (d.energia === 'baja') m.push('Energía baja: sesiones de máximo 40 minutos.');
  m.push('Para y avisa a tu médica o a tu coach si sientes mareo, dolor en el pecho, falta de aire inusual o dolor fuerte. Toma agua durante la sesión.');
  return m;
}
function plantilla(id, nombre, desc, lugar, dias, data) { return { id, nombre, desc, lugar: [lugar], dias, data }; }
function generar(d, p) {
  const out = [];
  for (const dias of [2, 3, 4, 5]) for (const lugar of ['gym', 'casa']) {
    const a = armar(dias, lugar, d, p), ex = notasGenerales(d, a.aj);
    out.push({ ...plantilla(`${lugar}-${dias}`, `${lugar === 'gym' ? 'Gimnasio' : 'Casa'} · ${dias} días · ${RESUMEN[dias]}`, DESC[dias] + (lugar === 'casa' ? ' Con mancuernas, banda y peso corporal.' : ''), lugar, dias, {
      obj: a.obj.perder ? 'Bajar grasa conservando la masa muscular' : a.obj.musculo ? 'Ganar fuerza y masa muscular' : 'Mejorar la fuerza y la condición física', frec: `${dias} días por semana: ${SPLITS[dias].map(x => x[0]).join(', ')}`, dias: a.dias, texto: ex.join('\n') }), ajustes: [...a.aj, ...ex.slice(0, -1)] });
  }
  // Sin carga ni impacto: para quien empieza de cero, tiene molestias fuertes o mucho peso que mover
  const i = imc(d), dolor = limitaciones(d).length >= 2;
  out.push({ ...plantilla('caminata-5', 'Caminata y movilidad · 5 días', 'Sin carga ni impacto. Para empezar desde cero, con molestias o mucho peso que mover.', 'ambos', 5, {
    obj: 'Crear el hábito de moverse todos los días con poco impacto', frec: '5 días por semana: lunes a viernes', dias: [
      { n: 'Lunes · Caminata', nota: 'Ritmo en el que puedas hablar sin ahogarte.', e: [{ n: 'Caminata a paso ligero', s: '1', r: '30 min', nota: '' }] },
      { n: 'Martes · Movilidad', nota: '', e: [{ n: 'Movilidad de cadera', s: '2', r: '10', nota: '' }, { n: 'Estiramiento de espalda', s: '2', r: '30 s', nota: '' }, { n: 'Rotación de hombros', s: '2', r: '10', nota: '' }] },
      { n: 'Miércoles · Caminata', nota: '', e: [{ n: 'Caminata a paso ligero', s: '1', r: '30 min', nota: '' }] },
      { n: 'Jueves · Fuerza suave', nota: '', e: [{ n: 'Sentadilla a una silla o caja', s: '2', r: '10', nota: '' }, { n: 'Remo con banda', s: '2', r: '12', nota: '' }, { n: 'Puente de glúteo', s: '2', r: '12', nota: '' }] },
      { n: 'Viernes · Caminata', nota: '', e: [{ n: 'Caminata a paso ligero', s: '1', r: '30 min', nota: '' }] }], texto: notasGenerales(d).join('\n') }), ajustes: [], _bajo: dolor || (p.nivel === 'bajo' && ((i && i >= 35) || d.veces === '0')) });
  return out;
}

// Devuelve las plantillas ordenadas por qué tan bien encajan con el perfil (o con lo que el coach elija).
function sugerir(d, over = {}) {
  const base = perfil(d), p = { nivel: over.nivel || base.nivel, lugar: over.lugar || base.lugar, dias: Number(over.dias) || base.dias };
  const obj = objetivo(d), lim = limitaciones(d);
  const lista = generar(d, p).map(t => {
    const r = []; let s = 0;
    if (t.lugar.includes(p.lugar) || p.lugar === 'ambos' || t.lugar[0] === 'ambos') { s += 3; r.push(p.lugar === 'ambos' ? 'cualquier lugar' : p.lugar === 'gym' ? 'gimnasio' : 'casa'); }
    if (t.dias === p.dias) { s += 5; r.push(p.dias + ' días'); } else if (Math.abs(t.dias - p.dias) === 1) s += 1;
    if (t.id === 'caminata-5') { s = t._bajo ? s + 4 : Math.min(s, 2); if (t._bajo) r.push('sin impacto'); }
    else { r.push('nivel ' + p.nivel); if (obj.perder) r.push('objetivo: bajar grasa'); else if (obj.musculo) r.push('objetivo: ganar músculo'); if (lim.length) r.push('adaptada a sus molestias'); }
    return { id: t.id, nombre: t.nombre, desc: t.desc, nivel: [p.nivel], lugar: t.lugar, dias: t.dias, score: s, razones: r, ajustes: t.ajustes, data: t.data };
  });
  return { perfil: p, bandas: bandas(d), plantillas: lista.sort((a, b) => b.score - a.score || a.dias - b.dias) };
}
// Compatibilidad: devuelve la plantilla ya adaptada (los ajustes ahora se aplican al armarla)
function adaptar(t, d) { return { data: t.data, ajustes: t.ajustes || [] }; }
const PLANTILLAS = generar({}, { nivel: 'medio', lugar: 'ambos', dias: 3 });
module.exports = { ict, riesgo, PLANTILLAS, BANCO, SPLITS, DIAS_SEM, bandas, perfil, adaptar, sugerir };
