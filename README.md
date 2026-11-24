# Metavyx · plataforma web (paso 1)

Incluye: base de datos con migraciones, cuentas con roles (`equipo`, `asesor`, `paciente`), acceso de pacientes por código de un solo uso enviado al correo, acceso del equipo con contraseña + verificación en dos pasos (app autenticadora), cambio obligatorio de contraseña temporal, sesiones seguras (el equipo se cierra solo tras 2 horas sin actividad), opción de confiar en un dispositivo por 30 días, bloqueo por intentos, límites de solicitudes, cabeceras de seguridad y un **registro de auditoría que nadie puede editar ni borrar**. No necesita instalar paquetes: solo Node 22.13 o superior.

## Probarlo en tu computador
1. Instala Node.js (versión LTS) desde https://nodejs.org. Debe ser 22.13 o más reciente.
2. Abre una terminal dentro de esta carpeta y ejecuta, en orden:
   - `node scripts/setup.js` (crea tu llave secreta en el archivo `.env`)
   - `node scripts/create-user.js equipo tucorreo@ejemplo.com "Tu nombre"` (muestra una contraseña temporal, una sola vez)
   - `node src/server.js` (deja esa ventana abierta) y abre http://localhost:3000
   - Paciente: el código de 6 dígitos aparece en la ventana donde corre el servidor (modo desarrollo).
   - Equipo: inicia con la contraseña temporal; la primera vez te muestra una clave para agregar en Google Authenticator, Authy o similar.
3. Para detener el servidor: `Ctrl + C`.
4. `npm test` ejecuta todas las pruebas automáticas.
5. Direcciones: `/` página de inicio, `/app` pacientes, `/equipo` equipo (acceso aparte: el acceso de pacientes no menciona al equipo).

## Publicarlo (Render, Railway o Fly: pasos de Render)
1. Sube esta carpeta a un repositorio privado de GitHub (el archivo `.gitignore` ya excluye datos y claves).
2. En Render: New → Web Service → conecta el repositorio. Build command: *(vacío)*. Start command: `npm start`.
3. Agrega un **Disk** (disco persistente) montado en `/data`.
4. En Environment, pega las variables de `.env.example` con sus valores reales.
5. Abre la consola (Shell) del servicio y crea tu cuenta: `node scripts/create-user.js equipo tucorreo@ejemplo.com "Tu nombre"`.
6. Configura el servicio de correo (Resend u otro) y verifica tu dominio para que los códigos lleguen a la bandeja de entrada.
7. **Respaldos:** activa las copias diarias del disco en el servicio y guarda la `APP_KEY` en un gestor de contraseñas.

## Lo que falta antes de usarlo con pacientes reales
- Los pasos 2 a 4 del plan: ingreso y consentimientos, plan y registros, pagos y avisos.
- Revisión de seguridad por una persona técnica y revisión jurídica de los textos legales.
- Elegir la región del servidor y confirmar con el abogado lo relativo a datos de salud.

## Paso 3 (pagos y activación)
- Pago por transferencia: el paciente ve la cuenta de recaudo (editable en Ajustes), sube el comprobante y registra la transferencia; el equipo la aprueba o rechaza en la pestaña Pagos.
- Activación automática: pago aprobado + plan de la médica + plan del Personal Coach => el plan se activa solo por 30 días. Renovaciones: el nuevo mes empieza cuando termina el anterior.
- Retracto: antes de activarse, el paciente puede pedir la devolución del 100 % y el plan no se activa.
- Avisos por correo (en desarrollo salen en la ventana negra). Para correos reales: MAIL_PROVIDER=resend en .env.
- Plazo de entrega: 2 a 3 días hábiles desde que se aprueba el pago (lunes a viernes, sin festivos; lista de festivos en src/dates.js, actualizar cada año). Si no se activa a tiempo: alerta y correo al equipo, y aviso al paciente. Los avisos se revisan cada hora mientras el servidor esté encendido.

## Copias de seguridad
- Panel del equipo → Ajustes → "Copias de seguridad": descarga un archivo `.mvbak` cifrado (base de datos + archivos).
- Copia automática diaria de la base de datos en `DATA_DIR/backups` (últimas 7).
- Restaurar: `APP_KEY=<llave> node scripts/restore.js respaldo.mvbak <carpeta_vacía>`. Sin la APP_KEY original no se puede abrir: guárdala aparte.

## Pago de varios meses juntos

El paciente elige 1, 2, 3 o 6 meses al pagar (sigue siendo una transferencia manual que el equipo aprueba). El plan **no cambia**: cada nivel dura 30 días y el primero se activa igual que siempre. Los meses restantes quedan como "prepagados": cuando faltan 10 días o menos para que venza el plan (o ya venció), al paciente le aparece el botón **Desbloquear siguiente nivel** en Mi plan, sin pagar de nuevo. Al desbloquear, el nuevo mes empieza al terminar el actual, el equipo recibe una alerta ("Nivel desbloqueado") para subir las indicaciones, y se registra en la auditoría (`level_unlocked`).

## Tarifas privadas
La tarifa **no** aparece en la página de inicio ni en los textos públicos (`/api/legal`). Solo la ve el paciente en su pestaña de pago. En la pestaña **Descuentos** del equipo, además de descuentos (% o valor fijo), se puede pactar un **precio especial por mes** para un cliente (mayor o menor que la tarifa base), por ejemplo si su plan incluye servicios adicionales.

## Diseño decidido (no cambiar sin confirmarlo)
Paleta **Equilibrada**: grises grafito/plata del logo + verde azulado como acento, con un toque ámbar. Vive en las variables de `:root` de `public/style.css`. La zona del equipo (`/equipo`) va en azul marino. `npm test` incluye `test/diseno.test.js`, que falla si estos colores cambian.

## Aplicación y síntomas (pestañas del paciente)
- **Medicamentos:** solo tirzepatida, semaglutida y retatrutida (`src/forms.js`). La retatrutida no es un medicamento aprobado: conserva su aviso y el consentimiento de limitación. Las fichas antiguas con otros valores se siguen leyendo.
- **Aplicación:** fecha, medicamento, dosis (mg), lugar con sugerencia de rotación, nivel de dolor y notas. En Mi plan aparece la cuenta regresiva a la próxima aplicación (cada 7 días).
- **Síntomas:** dolor de cabeza, náuseas, mareo, estreñimiento, diarrea, poco apetito y «Otros» (texto libre). Cada uno muestra una explicación, qué hacer y cuándo consultar. El paciente cuenta después si mejoró; si sigue igual se avisa al equipo y se le ofrece escribir a la médica por WhatsApp. «Otros» siempre avisa al equipo.
- **Señales de alarma:** si el paciente marca una, ve de inmediato la indicación de acudir a urgencias, el botón para escribir a la médica y el equipo recibe una alerta prioritaria.
- **Los textos de la guía** están en `src/sintomas.js` y son un **BORRADOR pendiente de aprobación médica**: la médica puede editarlos. Mientras `APROBADA` sea `false`, el servidor muestra un aviso al arrancar.
- **WhatsApp de la médica:** se configura en Ajustes (equipo) y no es público. Si está vacío se usa el primer canal.
- Los registros no se pueden modificar (protección de integridad), así que el seguimiento de un síntoma se guarda como un registro nuevo que apunta al original.

## Ningún medicamento y rutina del Personal Coach
- En el ingreso (paso «Medidas y tratamiento actual») hay una opción **Ningún medicamento**: no pide dosis, no exige consentimiento de limitación y no genera alertas. En la pestaña Aplicación el paciente ve un aviso y puede registrar su primera aplicación si empieza uno.
- El equipo arma la rutina en un editor por **días y ejercicios** (series, repeticiones o tiempo, nota por día), con plantillas, duplicar día, vista previa de lo que verá el paciente e historial de versiones. Los planes anteriores en texto libre se siguen mostrando.

## Pago en línea, rutinas por rangos, cardio y recordatorios (v11)
- **Pago en línea (Wompi):** tarjeta, PSE o Nequi. El plan se aprueba solo cuando llega el evento firmado de Wompi (`/api/webhooks/wompi`, firma con el secreto de eventos y valor verificado). Si ya están los planes de la médica y del coach (renovaciones), el plan se activa de una vez; la primera vez sigue esperando los dos planes. La transferencia sigue existiendo y se aprueba a mano. Variables en `.env.example` (`WOMPI_*`, `PUBLIC_URL`). Sin ellas el pago en línea no se ofrece. **Antes de cobrar de verdad:** crea la cuenta de Wompi, configura la URL de eventos y prueba con llaves `pub_test_`; verifica la firma contra la documentación vigente de Wompi.
- **Rutinas por rangos:** el perfil de entrenamiento se elige de listas (edad, tiempo entrenando, veces, duración, energía, lugar, días disponibles). El coach ve peso, talla y cintura en rangos de 10 y recibe plantillas sugeridas (`src/rutinas.js`, 10 plantillas) con ajustes automáticos (bajo impacto, edad, sueño). La médica sigue viendo las medidas exactas.
- **Cardio:** pestaña Cardio del paciente (tipo, minutos, intensidad, distancia, pasos, FC) con meta semanal de 150 min; el equipo lo ve en la ficha.
- **Recordatorios:** diario y de entrenar, con hora y días a elección. Salen como push (sin datos de salud) y también se ve la tarjeta «Hoy» en Mi plan con la sesión del día.
- **Accesibilidad:** enlace «Saltar al contenido», foco al cambiar de sección, avisos para lectores de pantalla, botones táctiles de 44 px, texto ampliable (100/115/130 %), menos movimiento y alto contraste forzado.

## Rutinas por grupo muscular (v12)

`src/rutinas.js` arma las rutinas como un gimnasio de verdad: **Lunes · Pecho y tríceps, Martes · Espalda y bíceps, Jueves · Pierna y glúteo, Viernes · Hombro y abdomen** (divisiones de 2, 3, 4 y 5 días, en gimnasio o en casa).
Los ejercicios salen de un banco (`BANCO`) y se eligen según lo que el paciente describió: nivel (máquinas al empezar, peso libre al avanzar), lugar (en casa solo mancuernas, banda y peso corporal), objetivo (bajar grasa: más repeticiones y cardio; ganar músculo: compuestos pesados; glúteo: un ejercicio extra), molestias (rodilla, espalda, hombro, muñeca, cuello, codo: se evitan los ejercicios que más las cargan), edad y peso (bajo impacto). Quien empieza de cero con molestias o mucho peso recibe además «Caminata y movilidad».
El coach siempre revisa y edita antes de guardar. El contenido debe validarlo el equipo.

## Espacios del equipo y permisos (v13)

La zona /equipo se separa en tres espacios:

- **Doctora** (cuenta `equipo`): pacientes y ficha clínica, plan médico, notas e indicaciones, alertas, y la administración (pagos, descuentos, ajustes, cuentas, respaldos, actividad).
- **Entrenador** (cuenta `asesor`): pacientes con ficha reducida (perfil de entrenamiento, medidas, cardio y un resumen de alertas, sin datos clínicos ni pagos), rutina del Personal Coach, plantillas, material del coach.
- **Vista general** (ambos): solo lectura. Lado a lado el plan médico y la rutina de cada paciente. No tiene rutas de escritura.

Cada profesional guarda únicamente lo suyo; el servidor responde 403 si el otro lo intenta (`test/roles.test.js`). Para crear cuentas: `node scripts/create-user.js equipo|asesor correo "Nombre"`.
La ficha del paciente ahora va en pestañas (Resumen, Clínico, Entrenamiento, Registros, Pagos).

## Rediseño visual (v14)
Sistema de diseño nuevo en `public/style.css` (ver `DESIGN.md`): tokens, escala tipográfica, componentes unificados, estados hover/active/focus/disabled/loading, barra de carga y botones ocupados ligados a cada petición, fundido de 150 ms al cambiar de sección, tablas que pasan a tarjetas en el celular, y deslizar para cerrar el menú móvil. La página de inicio recibe una capa de refinamiento al final de `inicio.css` (menos degradados y sombras). Service worker: `mvx-v7`.

## Identidad y movimiento (v15)
- **«Hoy» del paciente** (Mi plan, con plan activo): lo que toca ahora (aplicación, sesión de la rutina o descanso), la semana con sus marcas, peso, cardio y próxima dosis, y el vínculo médica–entrenador. Todo sale de registros reales; no se inventa ningún indicador.
- **Movimiento con datos** (`fxArm` en `app.js`, CSS sección 9): números que cuentan, anillos y líneas que se dibujan, barras que crecen y tarjetas en cascada. Ocurre una vez por sesión y vista; con `prefers-reduced-motion` queda solo el fundido.
- **Editor de rutina en 3 pasos** (Plantilla, Ajustar, Revisar) con barra de acciones fija.
- **Espacios por rol:** la doctora en azul marino (seguimiento médico, estado de los planes), el entrenador en verde azulado (rendimiento y cardio semanal por paciente) y una vista general que junta ambos por paciente. `/api/team/overview` ahora incluye el cardio de cada paciente (solo datos deportivos).
- Service worker `mvx-v8`.

## v16 — Lanzamiento
- `docs/ACTIVAR-WOMPI.md` + `scripts/probar-wompi.js` (evento firmado de prueba), `docs/DESPLIEGUE-DOMINIO.md` + `Dockerfile`, `docs/PRUEBA-EN-CELULAR.md`, `docs/SEGURIDAD-Y-LEGAL.md`.
- WhatsApp: los números se normalizan al guardar (10 dígitos que empiezan por 3 → prefijo 57) y se exigen 10 dígitos o más.
- Plantillas de rutina por promedios: cintura/talla ≥ 0,5 o IMC ≥ 27 sin objetivo declarado prioriza bajar grasa (con aviso para confirmar); cardio de 15/20/25 min según nivel; tope de ejercicios por sesión según nivel y días; el nivel alto suma un ejercicio en el primer grupo.

### Segundo paso del equipo (`TEAM_2FA`)
Por defecto el equipo entra con contraseña + código de la app autenticadora (con la casilla «confiar en este dispositivo 30 días»). Con `TEAM_2FA=0` entra solo con correo y contraseña (las contraseñas siguen con mínimo 12 caracteres, bloqueo tras 5 intentos y cambio obligatorio de la temporal). Decisión del titular; para datos reales se recomienda dejarlo activo.

## Tres cuentas del equipo (v17)
- **Doctora** (`equipo`): vista general, seguimiento clínico, notas y alertas.
- **Entrenador** (`asesor`): vista general y su espacio de entrenamiento.
- **Administrativa** (`admin`): pagos, descuentos, ajustes, actividad, respaldos y cuentas del equipo; solo ve alertas de pagos y plazos.
Cuenta de prueba en Render: variable `BOOTSTRAP_ADMIN` (junto a `BOOTSTRAP_PASSWORD`). Crear en producción: `node scripts/create-user.js admin correo@dominio`.
