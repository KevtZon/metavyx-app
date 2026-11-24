# Publicar Metavyx con tu dominio

Metavyx no tiene dependencias npm: solo necesita Node 22 y un **disco persistente** (la base de datos vive en `DATA_DIR`).

## 1. Repositorio
1. Crea un repositorio **privado** en GitHub (ej. `metavyx-app`) y sube esta carpeta. `.gitignore` ya excluye `.env`, datos y respaldos.
2. Nunca subas `.env` ni la `APP_KEY`.

## 2. Hosting (cualquiera con disco persistente)
Render, Railway o Fly.io funcionan; también un VPS con el `Dockerfile` incluido.
- Comando de inicio: `npm start` (o el Dockerfile).
- Disco persistente montado en `/data` y `DATA_DIR=/data`.
- Variables: `APP_KEY` (64 hex: `npm run key`), `DATA_DIR`, `COOKIE_SECURE=1`, `TRUST_PROXY=1`, `PUBLIC_URL=https://TU-DOMINIO`, las `WOMPI_*` y las del correo (`.env.example`).
- Primer usuario: `node scripts/create-user.js equipo correo "Nombre"` desde la consola del servicio.

## 3. Dominio y HTTPS
1. En el hosting: **Custom Domain** → agrega `tudominio.com` y `www.tudominio.com`.
2. En el proveedor del dominio crea los registros DNS que el hosting indique (normalmente `CNAME www → …` y `A`/`ALIAS` para la raíz). Puede tardar hasta unas horas.
3. El hosting emite el certificado HTTPS solo. Con `COOKIE_SECURE=1` el sitio exige HTTPS.
4. Correo: verifica el dominio en tu servicio de correo (SPF/DKIM) para que los códigos no caigan en spam.

## 4. Después de publicar
- Wompi: URL de eventos `https://TU-DOMINIO/api/webhooks/wompi` (ver `docs/ACTIVAR-WOMPI.md`).
- Activa copias diarias del disco y guarda la `APP_KEY` aparte: sin ella no se abre ningún respaldo.
- Cambia el enlace de WhatsApp y el correo en Ajustes (equipo).
- Pasa `docs/PRUEBA-EN-CELULAR.md` en teléfonos reales.
