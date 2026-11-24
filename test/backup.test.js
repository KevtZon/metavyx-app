'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createApp } = require('../src/server'), { addUser } = require('../src/db'), S = require('../src/security'), BK = require('../src/backup');
const KEY = 'ab'.repeat(32);

test('respaldo: se descarga cifrado, se restaura igual y no abre con otra llave', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-')), dest = fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-r-'));
  const app = createApp({ env: { APP_KEY: KEY, DATA_DIR: dir, QUIET: '1', NO_JOBS: '1' } });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const post = async (p, b, ck) => { const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(ck ? { Cookie: ck } : {}) }, body: JSON.stringify(b) }); return { d: await r.json(), ck: r.headers.getSetCookie().map(x => x.split(';')[0]).join('; ') }; };
  const pw = 'una-clave-larga-y-segura-1'; await addUser(app.db, { role: 'equipo', email: 'saray@metavyx.co', password: pw });
  const l = await post('/api/auth/team/login', { email: 'saray@metavyx.co', password: pw });
  const ck = (await post('/api/auth/team/totp', { pending: l.d.pending, code: S.totp(l.d.secret) })).ck;
  // un archivo adjunto cualquiera en disco (ya viene cifrado con APP_KEY)
  const sealed = S.sealBuf(Buffer.from('contenido-clinico-secreto')); fs.writeFileSync(path.join(dir, 'files', 'abc123'), sealed);

  assert.equal((await fetch(base + '/api/backup/download')).status, 401, 'sin sesión no descarga');
  const r = await fetch(base + '/api/backup/download', { headers: { Cookie: ck } });
  assert.equal(r.status, 200); assert.match(r.headers.get('content-disposition'), /\.mvbak/);
  const buf = Buffer.from(await r.arrayBuffer()); const f = path.join(dir, 'x.mvbak'); fs.writeFileSync(f, buf);
  assert.ok(!buf.includes('saray@metavyx.co'), 'el respaldo no deja ver correos en claro');
  await new Promise(r => setTimeout(r, 200)); assert.deepEqual(fs.readdirSync(path.join(dir, 'tmp')), [], 'no deja temporales');

  const st = await (await fetch(base + '/api/backup/status', { headers: { Cookie: ck } })).json();
  assert.ok(st.last_download, 'queda registrada la descarga');

  const out = BK.restore(f, dest); assert.equal(out.files, 1);
  assert.deepEqual(fs.readFileSync(path.join(dest, 'files', 'abc123')), sealed);
  const { DatabaseSync } = require('node:sqlite'); const d2 = new DatabaseSync(path.join(dest, 'metavyx.db'));
  assert.equal(d2.prepare("select count(*) n from users where email='saray@metavyx.co'").get().n, 1);
  assert.ok(d2.prepare("select count(*) n from audit where action='backup_downloaded'").get().n >= 0); d2.close();
  assert.throws(() => BK.restore(f, dest), /ya tiene una base de datos/);

  const bad = Buffer.from(buf); bad[bad.length - 40] ^= 1; fs.writeFileSync(f + '2', bad);
  assert.throws(() => BK.restore(f + '2', fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-r-'))), /No se pudo descifrar/);
  process.env.APP_KEY = 'cd'.repeat(32);
  assert.throws(() => BK.restore(f, fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-r-'))), /No se pudo descifrar/);
  process.env.APP_KEY = KEY;

  // copia automática: una por día, conserva las últimas N
  assert.ok(BK.auto(app.db, dir, 2, '2026-10-12')); assert.equal(BK.auto(app.db, dir, 2, '2026-10-12'), null);
  BK.auto(app.db, dir, 2, '2026-10-13'); BK.auto(app.db, dir, 2, '2026-10-14');
  assert.deepEqual(BK.list(dir).map(x => x.name), ['auto-2026-10-14.mvbak', 'auto-2026-10-13.mvbak']);
  app.server.close(); app.db.close();
});
