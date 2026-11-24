'use strict';
// Proveedores: "console" (desarrollo y pruebas: guarda el mensaje en memoria) y "resend" (producción, API HTTPS).
function makeMailer(env) {
  const outbox = [];
  async function send(to, subject, text) {
    if (env.MAIL_PROVIDER === 'resend') {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }),
      });
      if (!r.ok) throw new Error('No se pudo enviar el correo: ' + r.status);
      return;
    }
    outbox.push({ to, subject, text }); // solo desarrollo
    if ((env.NODE_ENV !== 'production' || env.MAIL_LOG === '1') && !env.QUIET) console.log(`[correo de desarrollo] para ${to}: ${text}`);
  }
  return { send, outbox };
}
module.exports = { makeMailer };
