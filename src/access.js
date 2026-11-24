'use strict';
const S = require('./security');
// Solo cuentas del equipo. Devuelve la contraseña temporal o null si no existe.
async function resetAccess(db, email) {
  const u = db.prepare("select id from users where email=? and role in ('equipo','asesor','admin')").get(email); if (!u) return null;
  const pw = S.rnd(12);
  db.prepare('update users set pw_hash=?,must_change=1,totp_secret=null,totp_on=0,totp_last=0,failed=0,locked_until=0,active=1 where id=?').run(await S.hashPw(pw), u.id);
  for (const t of ['sessions', 'devices', 'pending']) db.prepare(`delete from ${t} where user_id=?`).run(u.id);
  db.prepare('insert into audit(ts,actor,action,target) values(?,?,?,?)').run(Date.now(), null, 'access_reset', email);
  return pw;
}
module.exports = { resetAccess };
