'use strict';
// Limpieza de datos de prueba antes de recibir pacientes reales. Borra los pacientes (y todo lo que dependa de ellos);
// conserva cuentas del equipo, ajustes y llaves. Hace un respaldo cifrado antes de tocar nada.
const fs = require('node:fs'), path = require('node:path'), BK = require('./backup');

function cleanup(db, dir, { except = [], wipeAudit = false, dry = true } = {}) {
  const keep = new Set(except.map(e => String(e).trim().toLowerCase()).filter(Boolean));
  const pats = db.prepare("select id,email from users where role='paciente'").all().filter(u => !keep.has(u.email));
  const ids = pats.map(u => u.id), ph = ids.map(() => '?').join(',');
  const tables = db.prepare("select name from sqlite_master where type='table' and name not like 'sqlite_%'").all().map(t => t.name)
    .filter(t => !['users', 'settings'].includes(t) && db.prepare(`pragma table_info(${t})`).all().some(c => c.name === 'user_id'));
  const counts = {}; for (const t of tables) counts[t] = ids.length ? db.prepare(`select count(*) n from ${t} where user_id in (${ph})`).get(...ids).n : 0;
  const emails = pats.map(u => u.email), eph = emails.map(() => '?').join(',');
  counts.discounts = emails.length ? db.prepare(`select count(*) n from discounts where email in (${eph})`).get(...emails).n : 0;
  counts.users = ids.length;
  const report = { patients: emails, kept: [...keep], counts, backup: null };
  if (dry || !ids.length) return report;

  const bdir = path.join(dir, 'backups'); fs.mkdirSync(bdir, { recursive: true, mode: 0o700 });
  report.backup = path.join(bdir, 'pre-limpieza-' + new Date().toISOString().replace(/[:.]/g, '-') + '.mvbak');
  BK.create(db, dir, report.backup, { files: true });

  const trig = db.prepare("select name,sql from sqlite_master where type='trigger'").all();
  db.exec('PRAGMA foreign_keys=OFF'); db.exec('BEGIN');
  try {
    for (const t of trig) db.exec(`drop trigger "${t.name}"`);
    for (const t of tables) db.prepare(`delete from ${t} where user_id in (${ph})`).run(...ids);
    db.prepare(`delete from discounts where email in (${eph})`).run(...emails);
    db.prepare(`delete from users where id in (${ph})`).run(...ids);
    db.exec('delete from codes');
    if (wipeAudit) db.exec('delete from audit');
    for (const t of trig) db.exec(t.sql);
    db.prepare("insert into audit(ts,actor,action,target,detail) values(?,?,?,?,?)").run(Date.now(), null, 'cleanup_tests', String(ids.length), JSON.stringify({ patients: ids.length, audit_wiped: wipeAudit }));
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; } finally { db.exec('PRAGMA foreign_keys=ON'); }

  const used = new Set(db.prepare('select stored from files').all().map(f => f.stored)), fd = path.join(dir, 'files');
  let removed = 0; if (fs.existsSync(fd)) for (const f of fs.readdirSync(fd)) if (!used.has(f)) { fs.rmSync(path.join(fd, f), { force: true }); removed++; }
  report.files_removed = removed; return report;
}
module.exports = { cleanup };
