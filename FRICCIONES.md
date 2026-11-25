# Fricciones de uso encontradas (sin corregir)

Las encontré revisando el código y usando la app de punta a punta (ingreso del paciente, pago, aprobación, plan médico, rutina y activación). **No cambié la lógica**: quedan aquí, ordenadas por impacto, para que decidas qué se corrige.

1. **Hay dos caminos distintos para reportar una señal de alarma.** «Registro» (semanal) y «Síntomas» muestran la misma lista de señales de alarma, pero responden distinto. Para un evento crítico debería haber una sola respuesta, idéntica.
2. **Hay cuatro lugares para registrar algo.** Aplicación, Síntomas, Cardio y Registro son entradas separadas, en un menú de 10 secciones.
3. **Error en Descuentos:** `discountsView` muestra `x.error`, pero `api()` devuelve el error en `x.d.error`. Por eso el mensaje siempre es «No se pudo guardar», nunca el motivo real.
4. **Las listas del equipo no tienen búsqueda, filtro ni paginación** (pacientes, pagos, alertas, actividad). Con cientos de pacientes no se puede ubicar a nadie, y cada vista tarda más en dibujarse.
5. **Hay mensajes de error genéricos.** Con `r.d.error || 'Error'`, cuando el servidor no trae texto el usuario solo ve «Error».
6. **Se usan diálogos nativos `confirm()`** para aprobar pagos, cancelarlos, pedir devoluciones y usar plantillas. No siguen el estilo de la app, y la devolución merece una pantalla que explique lo que implica.
7. **El ingreso no tiene «reenviar código».** Solo existe «Cambiar correo», y tampoco se dice cuánto dura el código.
8. **«Aceptar y continuar» hace dos cosas a la vez** en los primeros pasos del ingreso: acepta consentimientos y avanza.
9. **«Olvidar dispositivos» está junto a «Salir»** y se ejecuta sin confirmar.
10. **El tamaño del texto no muestra su estado.** Cada toque pasa al siguiente tamaño, pero solo el lector de pantalla anuncia cuál quedó.
11. **En la portada, las secciones empiezan plegadas** (solo «Cómo funciona» se abre sola, por `inicio.js`). En el computador conviene mostrar «Qué incluye» y «Tarifas» abiertas.
12. **Al recargar, el panel vuelve siempre a «Mi plan».**
13. **La cuenta de recaudo por defecto** (banco, número y titular en la pestaña Pagos) es la del código de ejemplo. Confírmala en Ajustes antes de recibir pagos reales.
