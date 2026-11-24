'use strict';
// Reinicia el acceso de una cuenta del equipo: nueva contraseña temporal + nueva verificación en dos pasos (cierra sus sesiones).
// Uso: node scripts/reiniciar-acceso.js correo@ejemplo.com
try { process.loadEnvFile(require('node:path').join(__dirname, '..', '.env')); } catch {}
const { open } = require('../src/db'), { resetAccess } = require('../src/access');
(async () => {
  const email = String(process.argv[2] || '').trim().toLowerCase();
  if (!email) { console.log('Uso: node scripts/reiniciar-acceso.js correo@ejemplo.com'); process.exit(1); }
  const db = open(process.env.DATA_DIR || './data');
  const r = await resetAccess(db, email);
  if (!r) { console.log('No existe una cuenta del equipo con ese correo.'); process.exit(1); }
  console.log(`Acceso reiniciado para ${email}. Contraseña temporal (se muestra una sola vez): ${r}`);
})();
