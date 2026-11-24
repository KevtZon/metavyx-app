// Prepara el proyecto la primera vez: crea el archivo .env con una llave secreta nueva.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const f = path.join(__dirname, '..', '.env');
if (fs.existsSync(f)) {
  console.log('Ya existe el archivo .env. No se cambió nada.');
} else {
  fs.writeFileSync(f, `APP_KEY=${crypto.randomBytes(32).toString('hex')}\nDATA_DIR=./data\n`, { mode: 0o600 });
  console.log('Listo: se creó el archivo .env con tu llave secreta.');
  console.log('IMPORTANTE: guarda una copia de ese archivo en un lugar seguro. Sin esa llave no se pueden leer los códigos de verificación del equipo.');
}
