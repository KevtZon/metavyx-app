# Activar pagos en línea con Wompi

Metavyx cobra con el checkout alojado de Wompi. **El plan solo se aprueba cuando llega el evento firmado** (webhook); volver del checkout no aprueba nada.

## 1. Cuenta (lo hace el titular del negocio)
1. Crea la cuenta en https://comercios.wompi.co y completa el registro del comercio (documentos, cuenta bancaria). Hasta que Wompi lo apruebe solo funciona el ambiente de pruebas.
2. En **Desarrolladores** (ambiente de pruebas) copia: llave pública `pub_test_…`, **secreto de integridad** `test_integrity_…` y **secreto de eventos** `test_events_…`.

## 2. Variables de entorno del servidor
```
WOMPI_PUBLIC_KEY=pub_test_xxx
WOMPI_INTEGRITY_SECRET=test_integrity_xxx
WOMPI_EVENTS_SECRET=test_events_xxx
PUBLIC_URL=https://TU-DOMINIO
```
Sin las tres claves Wompi el pago en línea queda desactivado y solo funciona la transferencia con comprobante.

## 3. URL de eventos
En Wompi → Desarrolladores → **URL de eventos** (pruebas): `https://TU-DOMINIO/api/webhooks/wompi`
Debe ser HTTPS y pública (no sirve `localhost`).

## 4. Probar
1. **Firma del webhook sin cobrar:** crea un pago en línea desde la app de un paciente de prueba y ejecuta
   `WOMPI_EVENTS_SECRET=test_events_xxx node scripts/probar-wompi.js https://TU-DOMINIO <REFERENCIA> <MONTO> APPROVED`
   Debe responder `200`. Con un secreto equivocado responde `401` (así debe ser).
2. **Pago real de prueba:** paga con las tarjetas/cuentas de prueba de https://docs.wompi.co/docs/colombia/datos-de-prueba-en-sandbox/ y confirma que el plan queda pendiente de activar por el equipo.
3. Repite un evento APPROVED: no debe duplicar nada (es idempotente).

## 5. Pasar a producción
Cuando Wompi apruebe el comercio: cambia las tres claves por las de producción (`pub_prod_…`, `prod_integrity_…`, `prod_events_…`), registra la URL de eventos también en producción y haz un pago real pequeño y su reembolso.

## Qué verifica el código
- Firma de integridad del checkout: `SHA256(referencia + centavos + "COP" + secreto_integridad)`.
- Checksum del evento: `SHA256(valores de signature.properties en orden + timestamp + secreto_eventos)`, comparado en tiempo constante.
- Monto y moneda del evento contra el pago registrado; si no coinciden no se aprueba y se avisa al equipo.
- Límite de 120 solicitudes por minuto por IP al webhook.
