// Genera la llave secreta de la aplicación (APP_KEY). Guárdala en el servicio de hosting, nunca en el código.
console.log(require('node:crypto').randomBytes(32).toString('hex'));
