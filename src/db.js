'use strict';
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs'), path = require('node:path');
const S = require('./security');

// Cada elemento es una migración. Para cambiar la base de datos en el futuro, agrega una nueva al final.
const MIGRATIONS = [`
create table users(
  id integer primary key, role text not null check(role in('equipo','asesor','paciente')),
  email text not null unique, name text not null default '', phone text,
  pw_hash text, totp_secret text, totp_on integer not null default 0, totp_last integer not null default 0,
  must_change integer not null default 0, failed integer not null default 0, locked_until integer not null default 0,
  active integer not null default 1, created_at integer not null);
create table sessions(id text primary key, user_id integer not null references users(id), role text not null,
  created integer not null, last integer not null, expires integer not null, ip text);
create table pending(id text primary key, user_id integer not null references users(id), created integer not null, expires integer not null);
create table codes(email text primary key, code_hash text not null, expires integer not null, attempts integer not null default 0);
create table audit(id integer primary key autoincrement, ts integer not null, actor integer, action text not null, target text, ip text, detail text);
create trigger audit_no_update before update on audit begin select raise(abort,'El registro de auditoría no se puede modificar'); end;
create trigger audit_no_delete before delete on audit begin select raise(abort,'El registro de auditoría no se puede borrar'); end;
`,`
create table devices(token_hash text primary key, user_id integer not null references users(id), created integer not null, expires integer not null);
`,`
create table settings(key text primary key, value text not null);
insert into settings(key,value) values('tarifa','600000'),('correo','metavyxcol@gmail.com'),
  ('canales','[{"nom":"Asesor 1","num":"3166673412","disp":true},{"nom":"Asesor 2","num":"3102133179","disp":true}]');
create table profiles(user_id integer primary key references users(id), step integer not null default 0, data text not null,
  completed_at integer, created_at integer not null, updated_at integer not null);
create table consents(id integer primary key autoincrement, user_id integer not null references users(id), kind text not null,
  version text not null, title text not null, text_hash text not null, ts integer not null, ip text, unique(user_id,kind,version));
create trigger consents_no_update before update on consents begin select raise(abort,'Los consentimientos no se pueden modificar'); end;
create trigger consents_no_delete before delete on consents begin select raise(abort,'Los consentimientos no se pueden borrar'); end;
`,`
create table plans(id integer primary key autoincrement, user_id integer not null references users(id), kind text not null check(kind in('medico','coach')),
  data text not null, author integer not null references users(id), ts integer not null);
create index plans_idx on plans(user_id,kind,id);
create trigger plans_no_update before update on plans begin select raise(abort,'Las versiones del plan no se pueden modificar'); end;
create trigger plans_no_delete before delete on plans begin select raise(abort,'Las versiones del plan no se pueden borrar'); end;
`,`
create table logs(id integer primary key autoincrement, user_id integer not null references users(id), data text not null, ts integer not null);
create index logs_idx on logs(user_id,id);
create trigger logs_no_update before update on logs begin select raise(abort,'Los registros no se pueden modificar'); end;
create trigger logs_no_delete before delete on logs begin select raise(abort,'Los registros no se pueden borrar'); end;
create table alerts(id integer primary key autoincrement, user_id integer not null references users(id), kind text not null, text text not null,
  ts integer not null, resolved_by integer references users(id), resolved_at integer);
create index alerts_idx on alerts(resolved_at,id);
create trigger alerts_no_delete before delete on alerts begin select raise(abort,'Las alertas no se pueden borrar'); end;
`,`
alter table alerts add column resolution text;
create table notes(id integer primary key autoincrement, thread integer, user_id integer not null references users(id),
  author integer not null references users(id), text text not null, indication integer not null default 0, ts integer not null);
create index notes_idx on notes(user_id,thread,id);
create trigger notes_no_update before update on notes begin select raise(abort,'Las notas no se pueden modificar'); end;
create trigger notes_no_delete before delete on notes begin select raise(abort,'Las notas no se pueden borrar'); end;
create table files(id integer primary key autoincrement, user_id integer not null references users(id), sec text not null check(sec in('clin','paciente','plan','coach')),
  name text not null, mime text not null, size integer not null, sha text not null, stored text not null unique, author integer not null references users(id),
  ts integer not null, deleted_at integer, deleted_by integer references users(id));
create index files_idx on files(user_id,sec,id);
`,`
insert into settings(key,value) values('cuenta','{"banco":"Bancolombia","tipo":"Ahorros","numero":"72607328511","titular":"Alvaro Monsalve"}');
create table payments(id integer primary key autoincrement, user_id integer not null references users(id), level integer not null, amount integer not null,
  method text not null default 'transferencia', ref text not null unique,
  status text not null check(status in('pendiente','aprobado','rechazado','cancelado','reembolsado')), file_id integer references files(id), refund_at integer,
  created_at integer not null, decided_by integer references users(id), decided_at integer, reason text);
create index payments_idx on payments(user_id,id);
create trigger payments_no_delete before delete on payments begin select raise(abort,'Los pagos no se pueden borrar'); end;
create table periods(id integer primary key autoincrement, user_id integer not null references users(id), level integer not null,
  payment_id integer not null unique references payments(id), start_at integer not null, end_at integer not null, created_at integer not null);
create trigger periods_no_update before update on periods begin select raise(abort,'Los periodos no se pueden modificar'); end;
create trigger periods_no_delete before delete on periods begin select raise(abort,'Los periodos no se pueden borrar'); end;
create table notices(id integer primary key autoincrement, user_id integer references users(id), kind text not null, key text not null,
  to_addr text not null, subject text not null, ts integer not null, ok integer not null default 1);
create unique index notices_u on notices(coalesce(user_id,0),kind,key);
`,`
create unique index if not exists notices_u on notices(coalesce(user_id,0),kind,key);
`,`
create table discounts(id integer primary key autoincrement, email text not null, kind text not null check(kind in('pct','fijo')), value integer not null,
  scope text not null check(scope in('primero','siempre')), note text not null, created_by integer references users(id), created_at integer not null,
  revoked_at integer, revoked_by integer references users(id));
create index discounts_email on discounts(email);
create trigger discounts_no_delete before delete on discounts begin select raise(abort,'Los descuentos no se pueden borrar'); end;
alter table payments add column list_amount integer;
alter table payments add column discount_id integer references discounts(id);
`,`
alter table discounts add column months integer;
update discounts set months=1 where scope='primero';
`,`
create table push_subs(id integer primary key autoincrement, user_id integer not null references users(id), endpoint text not null unique,
  p256dh text not null, auth text not null, created_at integer not null, fails integer not null default 0);
create index push_subs_user on push_subs(user_id);
`,`
alter table payments add column months integer not null default 1;
create table periods2(id integer primary key autoincrement, user_id integer not null references users(id), level integer not null,
  payment_id integer not null references payments(id), start_at integer not null, end_at integer not null, created_at integer not null);
insert into periods2(id,user_id,level,payment_id,start_at,end_at,created_at) select id,user_id,level,payment_id,start_at,end_at,created_at from periods;
drop table periods;
alter table periods2 rename to periods;
create index periods_pay on periods(payment_id);
create index periods_user on periods(user_id,id);
create trigger periods_no_update before update on periods begin select raise(abort,'Los periodos no se pueden modificar'); end;
create trigger periods_no_delete before delete on periods begin select raise(abort,'Los periodos no se pueden borrar'); end;
`,`
PRAGMA foreign_keys=OFF;
create table discounts2(id integer primary key autoincrement, email text not null, kind text not null check(kind in('pct','fijo','precio')), value integer not null,
  scope text not null check(scope in('primero','siempre')), note text not null, created_by integer references users(id), created_at integer not null,
  revoked_at integer, revoked_by integer references users(id), months integer);
insert into discounts2(id,email,kind,value,scope,note,created_by,created_at,revoked_at,revoked_by,months) select id,email,kind,value,scope,note,created_by,created_at,revoked_at,revoked_by,months from discounts;
drop table discounts;
alter table discounts2 rename to discounts;
create index discounts_email on discounts(email);
create trigger discounts_no_delete before delete on discounts begin select raise(abort,'Los descuentos no se pueden borrar'); end;
PRAGMA foreign_keys=ON;
`,`
update profiles set step=step-1 where step>6;
alter table payments add column origin text not null default 'paciente';
alter table payments add column note text;
`,`
alter table payments add column tx text;
`,`
PRAGMA foreign_keys=OFF;
create table users2(
  id integer primary key, role text not null check(role in('equipo','asesor','admin','paciente')),
  email text not null unique, name text not null default '', phone text,
  pw_hash text, totp_secret text, totp_on integer not null default 0, totp_last integer not null default 0,
  must_change integer not null default 0, failed integer not null default 0, locked_until integer not null default 0,
  active integer not null default 1, created_at integer not null);
insert into users2(id,role,email,name,phone,pw_hash,totp_secret,totp_on,totp_last,must_change,failed,locked_until,active,created_at) select id,role,email,name,phone,pw_hash,totp_secret,totp_on,totp_last,must_change,failed,locked_until,active,created_at from users;
drop table users;
alter table users2 rename to users;
PRAGMA foreign_keys=ON;
`];

function open(dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path.join(dir, 'metavyx.db'));
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;');
  let v = db.prepare('PRAGMA user_version').get().user_version;
  for (; v < MIGRATIONS.length; v++) { db.exec(MIGRATIONS[v]); db.exec(`PRAGMA user_version=${v + 1}`); }
  return db;
}

async function addUser(db, { role, email, name = '', password }) {
  const pw = password || S.rnd(12); // contraseña temporal: se devuelve una sola vez y obliga a cambiarla
  db.prepare('insert into users(role,email,name,pw_hash,must_change,created_at) values(?,?,?,?,?,?)')
    .run(role, email, name, await S.hashPw(pw), password ? 0 : 1, Date.now());
  return { email, role, tempPassword: password ? undefined : pw };
}
module.exports = { open, addUser };
