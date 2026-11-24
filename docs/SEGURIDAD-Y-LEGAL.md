# Seguridad y cumplimiento (Ley 1581 de 2012)
> Revisión técnica del código y borradores de apoyo. **No es asesoría legal**: un abogado debe revisar los textos antes de publicarlos. Los datos de salud son datos sensibles.

## Estado técnico (verificado en el código)
| Tema | Estado |
|---|---|
| Datos clínicos cifrados en la base (AES con `APP_KEY`) | Sí |
| Sesión: cookie `HttpOnly`, `SameSite=Strict`, `Secure` con HTTPS | Sí |
| Cabeceras: CSP, HSTS, `nosniff`, `no-referrer`, `X-Frame-Options: DENY` | Sí |
| Equipo con doble factor (TOTP) | Sí |
| Límite de intentos (acceso, webhook, etc.) | Sí |
| Roles separados (médica / coach / lectura) y datos mínimos al coach | Sí, con pruebas |
| Bitácora de auditoría de accesos y cambios | Sí |
| Webhook de pago firmado, monto y moneda verificados | Sí |
| Copias diarias cifradas + restauración | Sí (guardar `APP_KEY` aparte) |
| Descarga de archivos en sandbox con CSP | Sí |

## Pendiente (acciones tuyas)
1. Activar HTTPS en el dominio y `COOKIE_SECURE=1`, `TRUST_PROXY=1` detrás del proxy del hosting.
2. Guardar `APP_KEY` en un gestor de contraseñas (si se pierde, los datos son irrecuperables).
3. Probar una restauración de respaldo antes de abrir a pacientes.
4. **Registro de bases de datos ante la SIC (RNBD):** verifica con tu abogado si estás obligado según el tamaño de tu empresa.
5. Nombrar responsable del tratamiento y canal para consultas/reclamos (correo).
6. Contratos con encargados que tocan datos (hosting, correo, Wompi): que acepten tratamiento de datos y estén en países con nivel adecuado o con cláusulas.
7. Revisión legal de los textos de `src/legal.js` (política de privacidad, términos, consentimiento) y de la guía de síntomas por la médica.

## Qué debe cubrir la autorización de datos (para el abogado)
Responsable e identificación; finalidades (seguimiento médico y de entrenamiento, pagos, avisos); que se tratan datos sensibles y que **es facultativo** responderlos; derechos del titular (conocer, actualizar, rectificar, suprimir, revocar); canal de consultas; tiempo de conservación; transferencia a encargados (hosting, correo, pasarela); y consentimiento previo, expreso e informado y verificable (la app ya guarda los consentimientos con fecha).
