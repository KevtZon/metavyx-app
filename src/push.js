// Notificaciones push (Web Push) sin dependencias: cifrado RFC 8291 (aes128gcm) y firma VAPID RFC 8292, con node:crypto.
const c = require('node:crypto');
const hkdf = (salt, ikm, info, len) => Buffer.from(c.hkdfSync('sha256', ikm, salt, info, len));

function genVapid() {
  const e = c.createECDH('prime256v1'); e.generateKeys();
  return { pub: e.getPublicKey().toString('base64url'), priv: e.getPrivateKey().toString('base64url') };
}

// Solo se aceptan los servicios de push oficiales de los navegadores (evita que alguien registre direcciones internas).
const HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
function endpointOk(ep, allowAny) {
  try { const u = new URL(ep); return allowAny ? /^https?:$/.test(u.protocol) : u.protocol === 'https:' && HOSTS.test(u.hostname) && ep.length < 1000; } catch { return false; }
}

// Cifra el mensaje para un navegador (uaPublic: 65 bytes, authSecret: 16 bytes). opts solo para pruebas con valores fijos.
function encrypt(payload, uaPublic, authSecret, opts = {}) {
  const ecdh = c.createECDH('prime256v1');
  if (opts.asPrivate) ecdh.setPrivateKey(opts.asPrivate); else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey(), secret = ecdh.computeSecret(uaPublic), salt = opts.salt || c.randomBytes(16);
  const prk = hkdf(authSecret, secret, Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]), 32);
  const cek = hkdf(salt, prk, Buffer.from('Content-Encoding: aes128gcm\0'), 16), nonce = hkdf(salt, prk, Buffer.from('Content-Encoding: nonce\0'), 12);
  const ci = c.createCipheriv('aes-128-gcm', cek, nonce);
  const data = Buffer.concat([ci.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), ci.final(), ci.getAuthTag()]);
  const hdr = Buffer.alloc(21); salt.copy(hdr, 0); hdr.writeUInt32BE(4096, 16); hdr[20] = asPublic.length;
  return Buffer.concat([hdr, asPublic, data]);
}

function vapidHeader(endpoint, vapid, subject) {
  const pub = Buffer.from(vapid.pub, 'base64url'), key = c.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url'), d: vapid.priv }, format: 'jwk' });
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const input = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject });
  const sig = c.sign('sha256', Buffer.from(input), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `vapid t=${input}.${sig}, k=${vapid.pub}`;
}

// Envía un mensaje. Devuelve el código HTTP del servicio de push (404/410 = la suscripción ya no existe).
async function send(sub, message, vapid, subject, opts = {}) {
  const body = encrypt(JSON.stringify(message), Buffer.from(sub.p256dh, 'base64url'), Buffer.from(sub.auth, 'base64url'));
  const r = await fetch(sub.endpoint, { method: 'POST', body, signal: AbortSignal.timeout(10000), headers: {
    Authorization: vapidHeader(sub.endpoint, vapid, subject), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(opts.ttl || 86400), Urgency: opts.urgency || 'normal' } });
  return r.status;
}
module.exports = { genVapid, encrypt, vapidHeader, send, endpointOk };
