# Próximos pasos · Mecanikall

Prioridades: **P0** atención inmediata; **P1** alta; **P2** media; **P3** futura o condicionada.

## Validación prioritaria

- [ ] **P1** Probar visualmente el estado de error del chat web en producción o en un entorno aislado.
  - Avance 2026-12-15: inicio, dos turnos, estado de carga y reinicio validados visualmente en sesión limpia; se corrigió y desplegó la recarga inesperada de los formularios de chat. El servicio también respondió a dos turnos con sesión anónima.
- [ ] **P1** Investigar la actualización de la PWA: durante la validación, un perfil de Chrome con una versión anterior siguió mostrando la interfaz antigua mientras una sesión limpia cargó la versión publicada. Verificar activación y aviso de actualización sin borrar datos del usuario.
  - Avance 2026-12-17: aviso desplegado cuando una versión está lista, con actualización voluntaria y sin recargar automáticamente. En Chrome aislado se probaron dos pestañas y dos versiones con el aviso: ambas conservaron sus borradores hasta la recarga; al actualizar una pestaña cargó la nueva versión y la otra conservó su borrador. También se probó la versión anterior sin aviso: tras comprobar la actualización y recargar, cargó la versión nueva sin afectar el borrador de la otra pestaña. Falta confirmar el caso observado en producción; la versión antigua no puede mostrar el aviso hasta que se recargue.
- [ ] **P1** Identificar o preparar un entorno aislado con usuarios de cliente y taller antes de probar el flujo completo de tickets y adjuntos. Si se usa producción, evitar generar solicitudes u ofertas reales sin coordinación.
- [ ] **P1** Validar con una cuenta de taller y un ticket asignado los nuevos borradores de avance de reparación y explicación de cotización: generación, edición, errores y apertura del mensaje correcto en WhatsApp. Confirmar que no se envía automáticamente ni se sobrescriben ediciones durante la generación.
- [ ] **P1** Comprobar con datos de prueba que las explicaciones de cotización no inventen importes o condiciones y señalen cuando faltan garantía o vigencia; comprobar que el avance refleje fielmente las notas del taller.
- [ ] **P2** Crear desde un teléfono un ticket de prueba con respuestas detalladas, una foto y un audio.
- [ ] **P2** Confirmar que el taller asignado puede ver la foto y reproducir el audio.
- [ ] **P1** Confirmar que un cliente o taller no relacionado no puede abrir los adjuntos.
- [ ] **P2** Verificar que Firebase, Supabase y Stripe tengan la configuración de producción necesaria en Vercel y en sus servicios correspondientes, sin registrar ni exponer secretos.

## Calidad y seguridad

- [x] Agregar pruebas unitarias del chat web para continuidad, error y reintento, carga y reinicio.
- [ ] **P1** Ampliar en Mecanikall-AI los casos del asistente para preguntas y señales de peligro.
- [ ] **P1** Agregar pruebas HTTP de integración de la función de Supabase para los nuevos borradores y su autorización.
  - Avance: pruebas unitarias de ambas acciones para entradas inválidas, errores del proveedor, salidas inválidas y respuesta válida; están incluidas en CI desde la integración de repositorios.
- [ ] **P1** Revisar los controles de abuso y límites del chat, y definir la retención y eliminación de los datos de conversación según el aviso de privacidad.
- [ ] **P1** Revisar la autorización y los límites de uso de las acciones de generación de borradores para talleres en `mecanikall-ai`.
  - Avance 2026-12-15: control desplegado para exigir sesión no anónima y taller activo en las cuatro acciones; una sesión anónima recibió 403 en las cuatro. Falta verificar con cuentas reales de cliente y taller. El chat conserva su autorización actual.
  - Pendiente: definir e implementar un límite persistente del lado del servidor; el límite de longitud del mensaje no limita la frecuencia ni el gasto. Agregar pruebas HTTP de integración de autorización.
- [ ] **P2** Ejecutar periódicamente `npm audit` y revisar sus hallazgos; la última revisión registrada fue el 2026-08-03.
- [x] CI de GitHub Actions con pruebas unitarias y build de producción.
- [x] Pruebas del flujo básico de solicitud y aceptación de oferta, ubicación denegada, error de IA y carga fallida de adjuntos.

## Mejoras de producto

- [ ] **P1** Validar con talleres la disponibilidad y claridad de los folletos PDF desde la página de acceso y el panel.
  - Avance 2026-12-15: los tres enlaces aparecen en el acceso de talleres y sus archivos responden correctamente; queda pendiente validarlos con talleres y desde el panel autenticado.
- [x] Poner el folleto promocional, la guía de incorporación y las preguntas frecuentes a disposición de los talleres en la aplicación.
- [ ] **P1** Validar con un taller la cola de atención: asignaciones, ofertas pendientes, edición de ofertas y nuevas solicitudes, incluidos cambios en tiempo real y recarga manual.
- [ ] **P1** Validar el alta con una invitación real de prueba: creación de contraseña, activación administrativa, ubicación, cobertura y notificaciones.
- [x] Mostrar al taller el estado de su perfil y los pasos de preparación; distinguir perfiles pendientes o suspendidos de perfiles activos.
- [x] Organizar el panel del taller en una cola con servicios asignados, ofertas pendientes visibles y solicitudes sin oferta; mantener la edición de ofertas pendientes.
- [x] Implementar y desplegar borradores editables de avance de reparación y explicación de cotización para compartir manualmente por WhatsApp; los borradores no se guardan en el historial de la app.
- [ ] **P2** Recoger comentarios de talleres y clientes sobre la claridad y utilidad de los nuevos borradores de avance y cotización.
- [ ] **P2** Evaluar si los talleres necesitan guardar el historial de avances y cotizaciones en la app, definiendo acceso, retención y eliminación antes de implementarlo.
- [x] Reducir el paquete inicial mediante carga diferida de Supabase: build de 274,47 kB, dentro del presupuesto de 500 kB.
- [x] Corregir y publicar el tiempo de llegada del taller al cliente en los borradores de oferta; pasó una prueba del servicio en producción y se agregaron dos pruebas unitarias.
- [ ] **P1** Validar en la interfaz las ofertas comparadas y los borradores editables de oferta y explicación; comprobar que el taller los revise y comparta de forma manual.
- [x] Implementar y desplegar la comparación de ofertas y los borradores editables para el taller el 2026-12-13.

- [ ] **P3** Recopilar retroalimentación de los talleres y ajustar las preguntas del ticket con base en los resultados.
- [x] Incorporar un resumen orientativo para el taller al crear una solicitud, con opción para incluir los mensajes del chat y conservando los datos originales.
- [ ] **P1** Validar en un ticket completo la visualización y fidelidad del resumen, y que la solicitud pueda crearse si la IA falla.
- [ ] **P2** Evaluar las preguntas adaptadas al síntoma y la clasificación orientativa de fallas por especialidad con retroalimentación de talleres.
- [ ] **P2** Recoger comentarios sobre la comparación de ofertas y confirmar que la información faltante sea clara sin elegir por el cliente.
- [ ] **P2** Recoger comentarios de talleres sobre la utilidad y precisión de los borradores de oferta y las explicaciones de diagnóstico.
- [ ] **P3** Evaluar análisis de fotos y audio, con validación de límites y privacidad antes de integrarlo.
- [ ] **P3** Evaluar recomendaciones o recordatorios de mantenimiento, definiendo consentimiento y canal de contacto.
- [ ] **P3** Evaluar análisis agregado de solicitudes, abandonos y tiempos de respuesta con protección de datos.
- [x] Permitir que el taller adjunte fotos del diagnóstico o de la cotización al cliente.
- [x] Mostrar al cliente el prediagnóstico y el estado de su solicitud en un historial.
- [x] Medir conversión: solicitud → oferta → aceptación → servicio concluido → suscripción.

## Estado de publicación y configuración

- [x] Integrar en `main` y desplegar en Vercel la reducción del paquete inicial y los nuevos borradores; desplegar `mecanikall-ai` en Supabase el 2026-12-14. La validación funcional con cuenta de taller sigue pendiente.
- [x] Aplicar en Supabase la migración `20260829120000_reporte_conversion.sql` para el reporte de conversión, según el registro previo.
- [x] Publicar el chat web en Vercel y desplegar `mecanikall-ai` en Supabase el 2026-12-12; se validó el servicio de IA con dos turnos.
- [x] Enviar a GitHub el commit `fff85bd` y desplegar la versión que lo contenía el 2026-08-29.
- Ya no se requiere configurar Gemini para el prediagnóstico: la función web utiliza OpenAI. Supabase sigue siendo necesario para autenticación y otros servicios de la aplicación.
- [ ] **P1** Validar en un entorno aislado la función web sin el secreto del webhook ni la creación de tickets del bot; comprobar la creación de solicitudes desde la aplicación.
  - Avance 2026-12-15: en producción, la sesión anónima y dos turnos de chat respondieron correctamente y `ticketRequest` fue rechazado con HTTP 400. Falta probar el secreto antiguo y el flujo completo de solicitud de forma aislada.
- [ ] **P1** Ampliar las pruebas del asistente sobre preguntas, continuidad, datos incompletos y señales de peligro.
- [ ] **P2** Inventariar funciones, cron, secretos y datos históricos del bot de WhatsApp en Supabase y Meta; definir retención y un plan de retirada antes de modificar recursos remotos.
