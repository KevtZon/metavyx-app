'use strict';
// Envía a TU servidor un evento «transaction.updated» firmado como lo haría Wompi.
// Sirve para comprobar que el webhook y el secreto de eventos están bien configurados, sin cobrar nada.
// Uso:  WOMPI_EVENTS_SECRET=... node scripts/probar-wompi.js <URL_BASE> <REFERENCIA> <MONTO_PESOS> [APPROVED|DECLINED]
// Ej.:  WOMPI_EVENTS_SECRET=test_events_xxx node scripts/probar-wompi.js https://metavyx.co MVX-123 150000 APPROVED
// La REFERENCIA es la de un pago «en línea» pendiente (aparece al pulsar «Pagar» en la app del paciente).
const crypto = require('node:crypto');
const [base, ref, monto, estado = 'APPROVED'] = process.argv.slice(2);
const secret = process.env.WOMPI_EVENTS_SECRET;
if (!base || !ref || !monto || !secret) { console.error('Uso: WOMPI_EVENTS_SECRET=... node scripts/probar-wompi.js <URL_BASE> <REFERENCIA> <MONTO_PESOS> [APPROVED|DECLINED]'); process.exit(1); }
const ts = Math.floor(Date.now() / 1000);
const tx = { id: 'prueba-' + ts, status: estado, reference: ref, amount_in_cents: Math.round(Number(monto) * 100), currency: 'COP' };
const props = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];
const checksum = crypto.createHash('sha256').update(tx.id + tx.status + tx.amount_in_cents + ts + secret).digest('hex');
const ev = { event: 'transaction.updated', data: { transaction: tx }, environment: 'test', signature: { properties: props, checksum }, timestamp: ts, sent_at: new Date().toISOString() };
fetch(base.replace(/\/$/, '') + '/api/webhooks/wompi', { method: 'POST', headers: { 'content-type': 'application/json', 'x-event-checksum': checksum }, body: JSON.stringify(ev) })
  .then(async r => { console.log(r.status, await r.text()); console.log(r.status === 200 ? 'OK: el servidor aceptó la firma.' : 'FALLÓ: revisa el secreto de eventos y la URL.'); })
  .catch(e => { console.error('No se pudo conectar:', e.message); process.exit(1); });
