'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
process.env.APP_KEY = 'ab'.repeat(32);
const { open, addUser } = require('../src/db'), { resetAccess } = require('../src/access'), S = require('../src/security');
test('reiniciar acceso: nueva clave temporal, 2FA limpia, sesiones cerradas; no toca pacientes', async () => {
  const db = open(fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-a-')));
  await addUser(db, { role: 'asesor', email: 'alvaro@metavyx.co', password: 'una-clave-larga-y-segura-1' });
  await addUser(db, { role: 'paciente', email: 'p@x.co', password: 'x'.repeat(14) });
  const id = db.prepare("select id from users where email='alvaro@metavyx.co'").get().id;
  db.prepare("update users set totp_secret='x',totp_on=1,failed=3 where id=?").run(id);
  db.prepare("insert into sessions(id,user_id,role,created,last,expires) values('s',?,'asesor',1,1,9e15)").run(id);
  const pw = await resetAccess(db, 'alvaro@metavyx.co'); assert.ok(pw);
  const u = db.prepare('select * from users where id=?').get(id);
  assert.equal(u.totp_on, 0); assert.equal(u.totp_secret, null); assert.equal(u.must_change, 1); assert.equal(u.failed, 0);
  assert.ok(await S.verifyPw(pw, u.pw_hash)); assert.equal(db.prepare('select count(*) n from sessions').get().n, 0);
  assert.equal(await resetAccess(db, 'p@x.co'), null, 'no aplica a pacientes'); db.close();
});
