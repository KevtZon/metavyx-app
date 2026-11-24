'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
process.env.APP_KEY = 'ab'.repeat(32);
const { open, addUser } = require('../src/db'), { cleanup } = require('../src/cleanup');

test('limpieza: borra pacientes de prueba, conserva equipo/ajustes y los bloqueos siguen activos', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mvx-c-')), db = open(dir);
  await addUser(db, { role: 'equipo', email: 'saray@metavyx.co', password: 'una-clave-larga-y-segura-1' });
  await addUser(db, { role: 'paciente', email: 'a@x.co', password: 'x'.repeat(14) }); await addUser(db, { role: 'paciente', email: 'real@x.co', password: 'x'.repeat(14) });
  const pid = db.prepare("select id from users where email='a@x.co'").get().id, n = Date.now();
  db.prepare("insert into alerts(user_id,kind,text,ts) values(?,?,?,?)").run(pid, 'ingreso', 't', n);
  db.prepare("insert into logs(user_id,data,ts) values(?,?,?)").run(pid, 'd', n);
  db.prepare("insert into discounts(email,kind,value,scope,note,created_at) values('a@x.co','pct',10,'siempre','t',?)").run(n);
  fs.mkdirSync(path.join(dir, 'files'), { recursive: true }); fs.writeFileSync(path.join(dir, 'files', 'huerfano'), 'x');
  const sim = cleanup(db, dir, { dry: true }); assert.equal(sim.counts.users, 2); assert.equal(sim.counts.alerts, 1);
  assert.equal(db.prepare("select count(*) n from users where role='paciente'").get().n, 2, 'el simulacro no borra');
  const r = cleanup(db, dir, { except: ['real@x.co'], dry: false });
  assert.ok(fs.existsSync(r.backup)); assert.equal(r.files_removed, 1);
  assert.deepEqual(db.prepare("select email from users order by id").all().map(u => u.email), ['saray@metavyx.co', 'real@x.co']);
  assert.equal(db.prepare('select count(*) n from alerts').get().n, 0);
  assert.equal(db.prepare('select count(*) n from discounts').get().n, 0);
  const rid = db.prepare("select id from users where email='real@x.co'").get().id; db.prepare('insert into logs(user_id,data,ts) values(?,?,?)').run(rid, 'd', n);
  assert.throws(() => db.exec('delete from logs'), /no se puede|no se pueden|registros/i, 'los triggers volvieron');
  assert.ok(db.prepare("select 1 x from audit where action='cleanup_tests'").get());
  db.close();
});
