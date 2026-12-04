'use strict';
// Preguntas y reglas del ingreso del paciente. Lo que no esté en esta lista el servidor lo descarta.
// Medicamentos que se ofrecen hoy. La retatrutida no es un medicamento aprobado: conserva el consentimiento de limitación.
const MEDS = [['tirz', 'Tirzepatida'], ['sema', 'Semaglutida'], ['reta', 'Retatrutida']];
// Para leer fichas antiguas (ya no se ofrecen pero siguen siendo valores válidos).
// En el ingreso además se ofrece «Ningún medicamento» (aún no usa ninguno). No sirve para registrar aplicaciones.
const MEDS_ING = [...MEDS, ['ninguno', 'Ningún medicamento'], ['otros', 'Otros…']]; // «Otros…»: la persona escribe cuál medicamento usa (med_otro)
const MEDS_ALL = [...MEDS_ING, ['lira', 'Liraglutida'], ['otro', 'Otro medicamento aprobado'], ['noap', 'Research Peptides (retatrutide, GHK-Cu)']];
const NOAPROBADOS = ['reta', 'noap'];
const EXC = ['Embarazo, lactancia o planificación de embarazo', 'Antecedente personal o familiar de carcinoma medular de tiroides o NEM tipo 2', 'Pancreatitis, enfermedad biliar activa, gastroparesia o enfermedad renal avanzada', 'Diabetes tipo 1, o uso de insulina o sulfonilureas', 'Retinopatía diabética activa', 'Trastorno de la conducta alimentaria actual o previo relevante', 'Enfermedad cardiovascular inestable'];
const PQ = ['Siento dolor en el pecho al hacer actividad física', 'Me mareo o pierdo el equilibrio', 'Un médico me ha restringido el ejercicio'];
const NIVELES = [['bajo', 'Sedentario'], ['medio', 'Camino o hago algo de actividad'], ['alto', 'Entreno con regularidad']];
// [campo, pregunta, tipo]
const RANGOS = {
  edad: [['<25', 'Menos de 25 años'], ['25-34', '25 a 34 años'], ['35-44', '35 a 44 años'], ['45-54', '45 a 54 años'], ['55+', '55 años o más']],
  tiempo: [['nunca', 'Nunca he entrenado'], ['<3m', 'Menos de 3 meses'], ['3-12m', '3 a 12 meses'], ['1-3a', '1 a 3 años'], ['3a+', 'Más de 3 años']],
  veces: [['0', 'No entreno ahora'], ['1-2', '1 a 2 veces'], ['3-4', '3 a 4 veces'], ['5+', '5 o más veces']],
  dur: [['<30', 'Menos de 30 minutos'], ['30-45', '30 a 45 minutos'], ['45-60', '45 a 60 minutos'], ['60+', 'Más de 1 hora']],
  energia: [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta']],
  sueno: [['mala', 'Mala'], ['regular', 'Regular'], ['buena', 'Buena']],
  horas: [['<5', 'Menos de 5 horas'], ['5-6', '5 a 6 horas'], ['6-7', '6 a 7 horas'], ['7-8', '7 a 8 horas'], ['8+', 'Más de 8 horas']],
  lugar: [['gym', 'Gimnasio'], ['casa', 'Casa'], ['ambos', 'Ambos']],
  dias: [['2', '2 días'], ['3', '3 días'], ['4', '4 días'], ['5', '5 días']]
};
// [campo, pregunta, tipo]  (tipo «rango»: el paciente elige una opción de RANGOS, no escribe números)
const QS = [['edad', 'Edad', 'rango'], ['tiempo', '¿Cuánto tiempo llevas entrenando?', 'rango'], ['veces', '¿Cuántas veces a la semana entrenas?', 'rango'], ['dur', '¿Cuánto duras normalmente entrenando?', 'rango'], ['energia', 'Nivel de energía al entrenar', 'rango'], ['lugar', '¿Dónde quieres entrenar?', 'rango'], ['dias', '¿Cuántos días a la semana puedes entrenar?', 'rango'], ['pat', '¿Tienes patologías físicas o con alimentos? Descríbelas y, si hay diagnóstico clínico, indícalo', 'area'], ['comidas', '¿Cuántas veces al día comes y qué alimentos usas?', 'area'], ['supl', '¿Te estás suplementando?', 'yn'], ['suplq', '¿Qué suplementación estás usando?', 'text'], ['psi', '¿Tienes patologías psicológicas? (ansiedad, depresión, etc.)', 'area'], ['sueno', 'Calidad del sueño', 'rango'], ['horas', 'Horas de sueño por noche', 'rango'], ['ocup', 'Ocupación laboral y horarios', 'area'], ['objg', 'Descripción general: objetivo que quieres conseguir', 'area']];

const RANGE = { peso: [20, 400], talla: [100, 250], cint: [30, 250] };
const BOOL = new Set(['n_mail', 'n_sms', 'n_wa', ...EXC.map((_, i) => 'x' + i), ...PQ.map((_, i) => 'q' + i)]);
const TEXT = { nombre: 120, doc: 30, cel: 20, dosis: 200, med_otro: 100, obj: 1000, tiempo: 100, dur: 100, pat: 1500, comidas: 1500, suplq: 300, psi: 1500, ocup: 500, objg: 1500 };
const ENUM = { med: MEDS_ALL.map(m => m[0]), nivel: NIVELES.map(n => n[0]), supl: ['si', 'no'] };

// Pasos (empiezan en 0). fields = lo que acepta cada paso; consents = aceptaciones que pide; req = obligatorios.
const STEPS = [
  { t: 'Bienvenida y privacidad', fields: [], consents: ['datos'], need: () => ['datos'] },
  { t: 'Consentimiento informado', fields: [], consents: ['inf'], need: () => ['inf'] },
  { t: 'Tus datos', fields: ['nombre', 'doc', 'nac', 'cel', 'n_mail', 'n_sms', 'n_wa'], consents: ['notif', 'coach'], req: ['nombre', 'doc', 'cel'], need: () => ['notif', 'coach'], extra: d => (d.n_mail || d.n_sms || d.n_wa) ? null : 'Elige al menos un canal para recibir avisos' },
  { t: 'Medidas y tratamiento actual', fields: ['peso', 'talla', 'cint', 'med', 'med_otro', 'dosis'], consents: ['lim'], req: ['peso', 'talla', 'med'], need: d => NOAPROBADOS.includes(d.med) ? ['lim'] : [], extra: d => d.med === 'otros' && !String(d.med_otro || '').trim() ? 'Escribe el nombre del medicamento que usas' : '' },
  { t: 'Antecedentes', fields: EXC.map((_, i) => 'x' + i), consents: [], need: () => [] },
  { t: 'Actividad física', fields: ['nivel', 'obj', ...PQ.map((_, i) => 'q' + i)], consents: [], req: ['nivel'], need: () => [] },
  // 'coach' se pide aquí solo si la persona venía de la versión anterior y aún no lo había aceptado
  { t: 'Señales de alarma y términos', fields: [], consents: ['alerta', 'pago', 'inicio', 'coach'], need: () => ['alerta', 'pago', 'inicio', 'coach'] },
  { t: 'Pago del nivel 1', fields: [], consents: [], need: () => [] }, // el pago llega en el Paso 3
];
const LAST_INFO = 6; // el ingreso queda completo al terminar este paso
// El perfil de entrenamiento ya no es parte del ingreso: lo pide el Personal Coach y se llena después (Mi ficha)
const TRAINING_FIELDS = QS.map(q => q[0]), TRAINING_REQ = ['edad', 'objg'];

// Limpia y valida lo enviado para un paso. Devuelve { data, error }.
function clean(stepIdx, input) { return cleanFields(STEPS[stepIdx].fields, input); }
function cleanFields(fields, input) {
  const data = {};
  for (const k of fields) {
    let v = input && input[k];
    if (v === undefined || v === null || v === '') continue;
    if (BOOL.has(k)) { data[k] = v === true; continue; }
    if (RANGOS[k]) { v = String(v); if (RANGOS[k].some(o => o[0] === v)) data[k] = v; continue; } // opción fuera de la lista (p. ej. un número de la versión anterior): se ignora
    if (RANGE[k]) { v = Number(v); if (!Number.isFinite(v) || v < RANGE[k][0] || v > RANGE[k][1]) return { error: `Revisa el valor de «${k}»` }; data[k] = v; continue; }
    if (ENUM[k]) { if (!ENUM[k].includes(v)) return { error: 'Opción no válida' }; data[k] = v; continue; }
    if (k === 'nac') { if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v)) || v < '1900-01-01' || v > new Date().toISOString().slice(0, 10)) return { error: 'Fecha de nacimiento no válida' }; data[k] = v; continue; }
    if (typeof v !== 'string') return { error: 'Dato no válido' };
    data[k] = v.trim().slice(0, TEXT[k] || 200);
  }
  if (data.med === 'ninguno') delete data.dosis; // sin medicamento no hay dosis
  if (data.med && data.med !== 'otros') data.med_otro = ''; // el nombre solo aplica a «Otros…»
  return { data };
}
// Alertas para el equipo (igual que en el prototipo)
function flags(d) {
  const f = [];
  EXC.forEach((x, i) => { if (d['x' + i]) f.push(x); });
  if (PQ.some((_, i) => d['q' + i])) f.push('Aptitud para ejercicio por confirmar');
  if (d.med === 'otros' && d.med_otro) f.push('Usa otro medicamento: ' + d.med_otro + '. Metavyx no ajusta su dosis; la médica debe evaluarlo');
  if (NOAPROBADOS.includes(d.med)) f.push('Usa un producto no aprobado (retatrutida): solo seguimiento de seguridad, sin ajuste de dosis');
  return f;
}
// Planes que escribe el equipo. Cada guardado crea una versión nueva (queda el historial).
const PLAN_FIELDS = { medico: ['foco', 'prot', 'ctrl', 'obj'], coach: ['obj', 'frec', 'texto'] };
// Rutina del Personal Coach: días con ejercicios (nombre, series, repeticiones o tiempo, nota). Lo demás es texto libre.
const MAX_DIAS = 7, MAX_EJ = 25;
const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
function cleanDias(input) {
  if (!Array.isArray(input) || input.length > MAX_DIAS) return { error: 'La rutina admite hasta 7 días' };
  const dias = [];
  for (const d of input) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.e) || d.e.length > MAX_EJ) return { error: 'Cada día admite hasta 25 ejercicios' };
    const e = d.e.map(x => x && typeof x === 'object' ? { n: str(x.n, 100), s: str(x.s, 20), r: str(x.r, 30), nota: str(x.nota, 200) } : null).filter(x => x && x.n);
    const n = str(d.n, 60), nota = str(d.nota, 300);
    if (n || e.length || nota) dias.push({ n: n || 'Día ' + (dias.length + 1), nota, e });
  }
  return { dias };
}
function cleanPlan(kind, input) {
  const f = PLAN_FIELDS[kind]; if (!f) return { error: 'Tipo de plan no válido' };
  const data = {};
  for (const k of f) { const v = input && input[k]; if (v === undefined || v === null) continue; if (typeof v !== 'string') return { error: 'Dato no válido' }; data[k] = v.trim().slice(0, 3000); }
  if (kind === 'coach' && input && input.dias !== undefined && input.dias !== null) { const c = cleanDias(input.dias); if (c.error) return { error: c.error }; if (c.dias.length) data.dias = c.dias; }
  if (!f.some(k => data[k]) && !data.dias) return { error: 'Escribe al menos un campo del plan' };
  return { data };
}
const SYM = ['Dolor abdominal intenso o persistente', 'Vómito persistente o no tolera líquidos', 'Mareo intenso, desmayo o dolor torácico', 'Reacción alérgica (hinchazón, dificultad para respirar)', 'Fiebre, dolor en costado derecho o ictericia', 'Ideas de hacerse daño'];
// Registro semanal del paciente
function cleanLog(b) {
  const d = {};
  if (b.peso !== undefined && b.peso !== null && b.peso !== '') { const w = Number(b.peso); if (!Number.isFinite(w) || w < 20 || w > 400) return { error: 'Revisa el peso (entre 20 y 400 kg)' }; d.peso = Math.round(w * 10) / 10; }
  d.dosis = b.dosis === true;
  const sint = Array.isArray(b.sint) ? [...new Set(b.sint.map(Number))] : [];
  if (sint.some(i => !Number.isInteger(i) || i < 0 || i >= SYM.length)) return { error: 'Síntoma no válido' };
  d.sint = sint.sort();
  d.com = typeof b.com === 'string' ? b.com.trim().slice(0, 1000) : '';
  if (d.peso === undefined && !d.sint.length && !d.com && !d.dosis) return { error: 'Registra al menos el peso, tu dosis o un comentario' };
  return { data: d };
}
function cleanNote(b) {
  const t = typeof b.text === 'string' ? b.text.trim().slice(0, 3000) : '';
  if (!t) return { error: 'Escribe el texto de la nota' };
  return { text: t, indication: b.indication === true };
}
// Archivos permitidos: extensión + firma del contenido (no se confía en lo que diga el navegador)
const FILE_TYPES = {
  pdf: ['application/pdf', b => b.subarray(0, 4).toString() === '%PDF'],
  jpg: ['image/jpeg', b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff], jpeg: ['image/jpeg', b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  png: ['image/png', b => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))],
  webp: ['image/webp', b => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP'],
  mp4: ['video/mp4', b => b.subarray(4, 8).toString() === 'ftyp'], mov: ['video/quicktime', b => b.subarray(4, 8).toString() === 'ftyp'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', b => b.subarray(0, 2).toString() === 'PK'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', b => b.subarray(0, 2).toString() === 'PK'],
  txt: ['text/plain', b => !b.includes(0)],
};
const FILE_SECS = { team: ['clin', 'plan', 'coach'], paciente: ['paciente'] };
const MAX_FILE = 25 * 1024 * 1024;
function checkFile(name, buf) {
  const clean = String(name || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim().slice(0, 120);
  const ext = (clean.split('.').pop() || '').toLowerCase(), t = FILE_TYPES[ext];
  if (!clean || !t) return { error: 'Tipo de archivo no permitido. Usa PDF, imagen (JPG, PNG, WEBP), video (MP4, MOV), Word, Excel o texto.' };
  if (!buf.length) return { error: 'El archivo está vacío' };
  if (buf.length > MAX_FILE) return { error: 'El archivo supera los 25 MB' };
  if (!t[1](buf)) return { error: 'El contenido del archivo no corresponde a su tipo' };
  return { name: clean, mime: t[0] };
}
// ---- Aplicación del medicamento y síntomas ----
const LUGARES = [['abd_izq', 'Abdomen izquierdo'], ['abd_der', 'Abdomen derecho'], ['muslo_izq', 'Muslo izquierdo'], ['muslo_der', 'Muslo derecho'], ['brazo_izq', 'Brazo izquierdo'], ['brazo_der', 'Brazo derecho']];
const SINT_IDS = ['cabeza', 'nauseas', 'mareo', 'estrenimiento', 'diarrea', 'apetito', 'otros'];
function cleanAplicacion(b, now) {
  const med = typeof b.med === 'string' ? b.med : '';
  if (!MEDS.some(m => m[0] === med)) return { error: 'Elige el medicamento' };
  const dosis = Number(b.dosis); if (!Number.isFinite(dosis) || dosis < 0.1 || dosis > 30) return { error: 'Revisa la dosis (en mg, entre 0,1 y 30)' };
  const lugar = typeof b.lugar === 'string' ? b.lugar : ''; if (!LUGARES.some(l => l[0] === lugar)) return { error: 'Elige el lugar de la aplicación' };
  const dolor = b.dolor === undefined || b.dolor === null || b.dolor === '' ? 0 : Number(b.dolor);
  if (!Number.isInteger(dolor) || dolor < 0 || dolor > 10) return { error: 'El nivel de dolor va de 0 a 10' };
  let fecha = now; if (b.fecha !== undefined && b.fecha !== null && b.fecha !== '') { fecha = Number(b.fecha); if (!Number.isFinite(fecha) || fecha > now + 5 * 60e3 || fecha < now - 30 * 864e5) return { error: 'La fecha debe ser de los últimos 30 días' }; }
  const nota = typeof b.nota === 'string' ? b.nota.trim().slice(0, 500) : '';
  return { data: { tipo: 'aplicacion', med, dosis: Math.round(dosis * 100) / 100, lugar, dolor, nota, fecha: Math.round(fecha) } };
}
// ---- Cardio y recordatorios ----
const CARDIO = [['caminata', 'Caminata'], ['trote', 'Trote o carrera'], ['bici', 'Bicicleta'], ['eliptica', 'Elíptica'], ['natacion', 'Natación'], ['otro', 'Otro']];
const INTENS = [['suave', 'Suave: puedo conversar con calma'], ['moderada', 'Moderada: hablo con frases cortas'], ['fuerte', 'Fuerte: casi no puedo hablar']];
function cleanCardio(b, now) {
  const act = typeof b.act === 'string' ? b.act : ''; if (!CARDIO.some(c => c[0] === act)) return { error: 'Elige el tipo de cardio' };
  const min = Number(b.min); if (!Number.isInteger(min) || min < 5 || min > 300) return { error: 'Revisa los minutos (entre 5 y 300)' };
  const int = typeof b.int === 'string' ? b.int : ''; if (!INTENS.some(c => c[0] === int)) return { error: 'Elige qué tan fuerte fue' };
  const opt = (v, lo, hi, msg, dec) => { if (v === undefined || v === null || v === '') return { v: null }; const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) return { error: msg }; return { v: dec ? Math.round(n * 10) / 10 : Math.round(n) }; };
  const km = opt(b.km, 0.1, 200, 'Revisa la distancia (en km)', true); if (km.error) return km;
  const pasos = opt(b.pasos, 100, 100000, 'Revisa los pasos'); if (pasos.error) return pasos;
  const fc = opt(b.fc, 40, 220, 'Revisa la frecuencia cardíaca (entre 40 y 220)'); if (fc.error) return fc;
  let fecha = now; if (b.fecha !== undefined && b.fecha !== null && b.fecha !== '') { fecha = Number(b.fecha); if (!Number.isFinite(fecha) || fecha > now + 5 * 60e3 || fecha < now - 30 * 864e5) return { error: 'La fecha debe ser de los últimos 30 días' }; }
  const nota = typeof b.nota === 'string' ? b.nota.trim().slice(0, 300) : '';
  const d = { tipo: 'cardio', act, min, int, nota, fecha: Math.round(fecha) }; if (km.v !== null) d.km = km.v; if (pasos.v !== null) d.pasos = pasos.v; if (fc.v !== null) d.fc = fc.v;
  return { data: d };
}
// Recordatorios del paciente: hora del recordatorio diario, hora del de entrenar y días de la semana (0 = domingo)
const DIAS_DEF = { 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5] };
function cleanRecordatorios(b) {
  const hora = (v, nom) => { if (v === '' || v === null || v === undefined || v === 'no') return { v: 'no' }; const n = Number(v); if (!Number.isInteger(n) || n < 5 || n > 22) return { error: `Revisa la hora del recordatorio ${nom} (entre las 5 y las 22)` }; return { v: String(n) }; };
  const d = hora(b.dia, 'diario'); if (d.error) return d; const e = hora(b.ent, 'de entrenar'); if (e.error) return e;
  const dias = Array.isArray(b.dias) ? [...new Set(b.dias.map(Number))].sort() : null; if (!dias || dias.some(x => !Number.isInteger(x) || x < 0 || x > 6)) return { error: 'Revisa los días de entrenamiento' };
  return { data: { rec_dia: d.v, rec_ent: e.v, rec_dias: dias.join(',') } };
}
// Lo que se usa si el paciente no ha elegido nada
function recDe(d) { const dias = d.rec_dias !== undefined && d.rec_dias !== '' ? String(d.rec_dias).split(',').map(Number) : (DIAS_DEF[Number(d.dias)] || DIAS_DEF[3]); return { dia: d.rec_dia !== undefined ? d.rec_dia : '20', ent: d.rec_ent !== undefined ? d.rec_ent : '17', dias }; }
function cleanSintoma(b) {
  const tipos = Array.isArray(b.tipos) ? [...new Set(b.tipos.map(String))] : [];
  if (tipos.some(t => !SINT_IDS.includes(t))) return { error: 'Síntoma no válido' };
  const alarma = Array.isArray(b.alarma) ? [...new Set(b.alarma.map(Number))].sort() : [];
  if (alarma.some(i => !Number.isInteger(i) || i < 0 || i >= SYM.length)) return { error: 'Señal de alarma no válida' };
  const otro = typeof b.otro === 'string' ? b.otro.trim().slice(0, 500) : '';
  if (tipos.includes('otros') && !otro) return { error: 'Cuéntanos qué sientes en «Otros»' };
  if (!tipos.length && !alarma.length) return { error: 'Elige al menos un síntoma o una señal de alarma' };
  return { data: { tipo: 'sintoma', tipos, otro: tipos.includes('otros') ? otro : '', alarma } };
}
module.exports = { CARDIO, INTENS, cleanCardio, cleanRecordatorios, recDe, RANGOS, MEDS_ING, MEDS_ALL, LUGARES, cleanAplicacion, cleanSintoma, cleanFields, TRAINING_FIELDS, TRAINING_REQ, cleanNote, checkFile, FILE_SECS, MAX_FILE, SYM, cleanLog, PLAN_FIELDS, cleanPlan, MEDS, EXC, PQ, NIVELES, QS, STEPS, LAST_INFO, clean, flags };
