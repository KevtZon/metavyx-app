'use strict';
// Pago en línea con Wompi (Colombia): checkout alojado por Wompi + evento (webhook) firmado.
// El plan solo se aprueba cuando llega un evento cuya firma se verifica con el «secreto de eventos».
// Verifica estos pasos contra la documentación vigente de Wompi antes de cobrar de verdad.
const crypto = require('node:crypto');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const safeEq = (a, b) => { const x = Buffer.from(String(a).toLowerCase()), y = Buffer.from(String(b).toLowerCase()); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function config(env) {
  const pub = env.WOMPI_PUBLIC_KEY || '', integ = env.WOMPI_INTEGRITY_SECRET || '', ev = env.WOMPI_EVENTS_SECRET || '';
  return { pub, integ, ev, ready: !!(pub && integ && ev), sim: env.PAY_SIM === '1' };
}
// Dirección del checkout de Wompi. amount en pesos; Wompi pide centavos.
function checkoutUrl(cfg, { reference, amount, redirect }) {
  const cents = String(Math.round(amount * 100)), cur = 'COP';
  const q = new URLSearchParams({ 'public-key': cfg.pub, currency: cur, 'amount-in-cents': cents, reference, 'signature:integrity': sha(reference + cents + cur + cfg.integ) });
  if (redirect) q.set('redirect-url', redirect);
  return 'https://checkout.wompi.co/p/?' + q.toString();
}
const at = (o, path) => path.split('.').reduce((v, k) => (v == null ? v : v[k]), o);
// ¿El evento viene de Wompi? checksum = SHA256(valores de signature.properties + timestamp + secreto de eventos)
function verifyEvent(cfg, ev, header) {
  if (!cfg.ev || !ev || typeof ev !== 'object' || !ev.signature || !Array.isArray(ev.signature.properties)) return false;
  const ts = ev.timestamp !== undefined ? ev.timestamp : ev.signature.timestamp; if (ts === undefined) return false;
  let s = ''; for (const p of ev.signature.properties) { const v = at(ev.data, String(p)); if (v === undefined || v === null) return false; s += String(v); }
  const want = sha(s + String(ts) + cfg.ev), got = ev.signature.checksum || header || '';
  return !!got && safeEq(want, got);
}
module.exports = { config, checkoutUrl, verifyEvent, sha };
