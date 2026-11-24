'use strict';
// Borra los pacientes de prueba. Sin --si solo MUESTRA lo que borraría.
// Uso: node scripts/limpiar-pruebas.js [--excepto correo1,correo2] [--auditoria] [--si]
try { process.loadEnvFile(require('node:path').join(__dirname, '..', '.env')); } catch {}
if (!/^[0-9a-f]{64}$/i.test(process.env.APP_KEY || '')) { console.error('Falta APP_KEY en el entorno.'); process.exit(1); }
const { open } = require('../src/db'), { cleanup } = require('../src/cleanup');
const a = process.argv.slice(2), val = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] || '' : ''; };
const dir = process.env.DATA_DIR || './data', db = open(dir), dry = !a.includes('--si');
const r = cleanup(db, dir, { except: val('--excepto').split(','), wipeAudit: a.includes('--auditoria'), dry });
console.log(dry ? '--- SIMULACRO (no se borró nada) ---' : '--- LIMPIEZA HECHA ---');
console.log('Pacientes:', r.patients.length ? r.patients.join(', ') : '(ninguno)');
if (r.kept.length) console.log('Se conservan:', r.kept.join(', '));
console.log('Registros afectados:', JSON.stringify(r.counts));
if (r.backup) console.log('Respaldo previo guardado en:', r.backup, '| archivos eliminados del disco:', r.files_removed);
if (dry) console.log('Para borrar de verdad, repite el comando agregando: --si');
