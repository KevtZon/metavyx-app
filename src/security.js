'use strict';
const c = require('node:crypto');
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && c.timingSafeEqual(x, y); };
const sha = t => c.createHash('sha256').update(t).digest('hex');
const rnd = (n = 32) => c.randomBytes(n).toString('base64url');
const otp = () => String(c.randomInt(0, 1000000)).padStart(6, '0');

// --- contraseñas (scrypt) ---
const scrypt = (pw, salt) => new Promise((res, rej) => c.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => e ? rej(e) : res(k)));
async function hashPw(pw) { const s = c.randomBytes(16); return `s1$${s.toString('hex')}$${(await scrypt(pw, s)).toString('hex')}`; }
async function verifyPw(pw, stored) {
  const [v, s, k] = String(stored).split('$');
  if (v !== 's1' || !s || !k) return false;
  return eq((await scrypt(String(pw), Buffer.from(s, 'hex'))).toString('hex'), k);
}
const DUMMY = 's1$' + '00'.repeat(16) + '$' + '00'.repeat(64); // para igualar tiempos cuando el usuario no existe

// --- cifrado de secretos en reposo (AES-256-GCM, llave APP_KEY) ---
const key = () => Buffer.from(process.env.APP_KEY, 'hex');
function seal(t) {
  const iv = c.randomBytes(12), ci = c.createCipheriv('aes-256-gcm', key(), iv);
  const e = Buffer.concat([ci.update(t, 'utf8'), ci.final()]);
  return [iv, ci.getAuthTag(), e].map(x => x.toString('base64')).join('.');
}
function open(s) {
  const [iv, tag, e] = s.split('.').map(x => Buffer.from(x, 'base64'));
  const d = c.createDecipheriv('aes-256-gcm', key(), iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(e), d.final()]).toString('utf8');
}

function sealBuf(buf) { // archivos: iv(12) + etiqueta(16) + datos cifrados
  const iv = c.randomBytes(12), ci = c.createCipheriv('aes-256-gcm', key(), iv);
  const e = Buffer.concat([ci.update(buf), ci.final()]);
  return Buffer.concat([iv, ci.getAuthTag(), e]);
}
function openBuf(b) {
  const d = c.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}

// --- verificación en dos pasos (TOTP, RFC 6238) ---
function b32enc(buf) { let bits = 0, v = 0, o = ''; for (const x of buf) { v = (v << 8) | x; bits += 8; while (bits >= 5) { o += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } } if (bits > 0) o += B32[(v << (5 - bits)) & 31]; return o; }
function b32dec(s) { let bits = 0, v = 0; const o = []; for (const ch of s.toUpperCase()) { const i = B32.indexOf(ch); if (i < 0) continue; v = (v << 5) | i; bits += 5; if (bits >= 8) { o.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(o); }
function hotp(secret, counter) {
  const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(counter));
  const h = c.createHmac('sha1', b32dec(secret)).update(b).digest(), o = h[19] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
}
const newSecret = () => b32enc(c.randomBytes(20));
const totp = (secret, t = Date.now()) => hotp(secret, Math.floor(t / 30000));
// devuelve el paso (contador) que coincide, o -1; tolera ±1 paso de desfase del reloj
function totpStep(secret, code, t = Date.now()) {
  const base = Math.floor(t / 30000);
  for (const d of [0, -1, 1]) if (eq(hotp(secret, base + d), String(code).trim())) return base + d;
  return -1;
}
module.exports = { eq, sha, rnd, otp, hashPw, verifyPw, DUMMY, seal, open, sealBuf, openBuf, newSecret, totp, totpStep };
