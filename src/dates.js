'use strict';
// Días hábiles en Colombia (hora de Bogotá, UTC-5 todo el año). Lunes a viernes, sin festivos.
// IMPORTANTE: la lista de festivos se debe actualizar cada año. Sin lista para un año, solo se descuentan sábados y domingos.
const OFF = 5 * 3600e3, DAY = 864e5;
const FESTIVOS = new Set([
  '2026-01-01', '2026-01-12', '2026-03-23', '2026-04-02', '2026-04-03', '2026-05-01', '2026-05-18', '2026-06-08', '2026-06-15', '2026-06-29',
  '2026-07-20', '2026-08-07', '2026-08-17', '2026-10-12', '2026-11-02', '2026-11-16', '2026-12-08', '2026-12-25',
  // 2027 (Ley Emiliani: los festivos móviles pasan al lunes)
  '2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-01', '2027-05-10', '2027-05-31', '2027-06-07', '2027-07-05',
  '2027-07-20', '2027-08-07', '2027-08-16', '2027-10-18', '2027-11-01', '2027-11-15', '2027-12-08', '2027-12-25',
]);
const dayStart = ts => Math.floor((ts - OFF) / DAY) * DAY + OFF; // medianoche de Bogotá, en UTC
const isBiz = d => { const u = new Date(d - OFF), w = u.getUTCDay(); return w !== 0 && w !== 6 && !FESTIVOS.has(u.toISOString().slice(0, 10)); };
// Fin (23:59:59.999, hora de Bogotá) del n-ésimo día hábil posterior a ts
function endOfBusinessDay(ts, n) { let d = dayStart(ts), c = 0; while (c < n) { d += DAY; if (isBiz(d)) c++; } return d + DAY - 1; }
// Plazo de preparación del plan: 2 a 3 días hábiles tras aprobar el pago.
// 'ok' (dentro del plazo) · 'por_vencer' (ya pasó el primer día hábil: hay que activar) · 'vencido' (superó el tercer día hábil)
function slaState(decidedAt, now) {
  const warn = endOfBusinessDay(decidedAt, 1), due = endOfBusinessDay(decidedAt, 3);
  return { deadline: due, state: now > due ? 'vencido' : now > warn ? 'por_vencer' : 'ok' };
}
module.exports = { endOfBusinessDay, slaState, isBiz };
