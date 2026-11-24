'use strict';
// Copias de seguridad cifradas: base de datos (instantánea consistente) + archivos adjuntos, en un solo archivo .mvbak.
// Formato: "MVBAK1\n" | iv(12) | datos cifrados AES-256-GCM | etiqueta(16). Contenido: entradas [nombre][tamaño][bytes].
const c = require('node:crypto'), fs = require('node:fs'), path = require('node:path');
const MAGIC = Buffer.from('MVBAK1\n');
const bkKey = () => Buffer.from(c.hkdfSync('sha256', Buffer.from(process.env.APP_KEY, 'hex'), Buffer.alloc(0), 'metavyx-backup-v1', 32));

function create(db, dataDir, out, { files = true } = {}) {
  const tmpDir = path.join(dataDir, 'tmp'); fs.mkdirSync(tmpDir, { recursive: true, mode: 0o700 });
  const snap = path.join(tmpDir, 'snap-' + c.randomBytes(6).toString('hex') + '.db');
  db.exec(`VACUUM INTO '${snap.replace(/'/g, "''")}'`);
  const iv = c.randomBytes(12), ci = c.createCipheriv('aes-256-gcm', bkKey(), iv);
  const fd = fs.openSync(out, 'w', 0o600);
  try {
    fs.writeSync(fd, MAGIC); fs.writeSync(fd, iv);
    const put = b => { const e = ci.update(b); if (e.length) fs.writeSync(fd, e); };
    const entry = (name, file) => {
      const nb = Buffer.from(name), size = fs.statSync(file).size, h = Buffer.alloc(2 + nb.length + 8);
      h.writeUInt16BE(nb.length, 0); nb.copy(h, 2); h.writeBigUInt64BE(BigInt(size), 2 + nb.length); put(h);
      const rd = fs.openSync(file, 'r'), buf = Buffer.alloc(1 << 20);
      try { let n; while ((n = fs.readSync(rd, buf, 0, buf.length, null)) > 0) put(buf.subarray(0, n)); } finally { fs.closeSync(rd); }
    };
    entry('metavyx.db', snap);
    let n = 0;
    if (files) { const fd2 = path.join(dataDir, 'files'); if (fs.existsSync(fd2)) for (const f of fs.readdirSync(fd2)) { entry('files/' + f, path.join(fd2, f)); n++; } }
    const last = ci.final(); if (last.length) fs.writeSync(fd, last);
    fs.writeSync(fd, ci.getAuthTag());
    return { files: n };
  } catch (e) { try { fs.closeSync(fd); } catch {} fs.rmSync(out, { force: true }); throw e; }
  finally { try { fs.closeSync(fd); } catch {} fs.rmSync(snap, { force: true }); }
}

// Restaura en una carpeta de datos (debe estar vacía). Verifica la integridad antes de escribir nada.
function restore(file, destDir) {
  const b = fs.readFileSync(file);
  if (b.length < MAGIC.length + 28 || !b.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('El archivo no es un respaldo de Metavyx');
  const d = c.createDecipheriv('aes-256-gcm', bkKey(), b.subarray(MAGIC.length, MAGIC.length + 12));
  d.setAuthTag(b.subarray(b.length - 16));
  let p; try { p = Buffer.concat([d.update(b.subarray(MAGIC.length + 12, b.length - 16)), d.final()]); }
  catch { throw new Error('No se pudo descifrar: la APP_KEY no coincide o el archivo está dañado'); }
  if (fs.existsSync(path.join(destDir, 'metavyx.db'))) throw new Error('La carpeta de destino ya tiene una base de datos. Usa una carpeta vacía.');
  fs.mkdirSync(path.join(destDir, 'files'), { recursive: true, mode: 0o700 });
  let o = 0, nf = 0;
  while (o < p.length) {
    const nl = p.readUInt16BE(o); o += 2; const name = p.subarray(o, o + nl).toString(); o += nl;
    const size = Number(p.readBigUInt64BE(o)); o += 8;
    if (name !== 'metavyx.db' && !/^files\/[A-Za-z0-9_-]+$/.test(name)) throw new Error('Respaldo con contenido no válido');
    fs.writeFileSync(path.join(destDir, name), p.subarray(o, o + size), { mode: 0o600 }); o += size; if (name !== 'metavyx.db') nf++;
  }
  return { files: nf };
}

const AUTO = /^auto-\d{4}-\d{2}-\d{2}\.mvbak$/;
function list(dataDir) {
  const d = path.join(dataDir, 'backups'); if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter(f => AUTO.test(f)).sort().reverse().map(f => { const st = fs.statSync(path.join(d, f)); return { name: f, size: st.size, ts: st.mtimeMs }; });
}
// Copia automática diaria de la base de datos (los archivos adjuntos no cambian una vez subidos). Conserva las últimas 7.
function auto(db, dataDir, keep = 7, today = new Date().toISOString().slice(0, 10)) {
  const d = path.join(dataDir, 'backups'); fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  const name = `auto-${today}.mvbak`; if (fs.existsSync(path.join(d, name))) return null;
  create(db, dataDir, path.join(d, name), { files: false });
  for (const old of list(dataDir).slice(keep)) fs.rmSync(path.join(d, old.name), { force: true });
  return name;
}
module.exports = { create, restore, list, auto };
