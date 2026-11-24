// Crea la primera cuenta del equipo. Uso: node scripts/create-user.js equipo correo@ejemplo.com "Nombre"
try { process.loadEnvFile(require('node:path').join(__dirname, '..', '.env')); } catch {}
const { open, addUser } = require('../src/db');
(async () => {
  const [role, email, name] = process.argv.slice(2);
  if (!['equipo', 'asesor', 'admin'].includes(role) || !email) { console.log('Uso: node scripts/create-user.js <equipo|asesor|admin>  (equipo = Doctora, asesor = Entrenador, admin = Administrativa) <correo> "<nombre>"'); process.exit(1); }
  const db = open(process.env.DATA_DIR || './data');
  const r = await addUser(db, { role, email: email.toLowerCase(), name: name || '' });
  console.log(`Cuenta creada para ${r.email}. Contraseña temporal (se muestra una sola vez): ${r.tempPassword}`);
})();
