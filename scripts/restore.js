'use strict';
// Uso: APP_KEY=<la misma llave> node scripts/restore.js <respaldo.mvbak> <carpeta_vacía_destino>
const { restore } = require('../src/backup');
const [file, dest] = process.argv.slice(2);
if (!file || !dest || !/^[0-9a-f]{64}$/i.test(process.env.APP_KEY || '')) { console.error('Uso: APP_KEY=<llave> node scripts/restore.js <respaldo.mvbak> <carpeta_vacía>'); process.exit(1); }
try { const r = restore(file, dest); console.log(`Listo: base de datos y ${r.files} archivo(s) restaurados en ${dest}`); } catch (e) { console.error('Error: ' + e.message); process.exit(1); }
