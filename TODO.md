# Próximos pasos · Mecanikall

Prioridades: **P0** atención inmediata; **P1** alta; **P2** media; **P3** futura o condicionada.

## Validación prioritaria

- [ ] **P1** Probar visualmente el chat web en producción: inicio, varios turnos, reinicio, carga y error. La sesión anónima y dos respuestas del servicio ya se probaron; no sustituye la prueba de interfaz.
- [ ] **P1** Identificar o preparar un entorno aislado con usuarios de cliente y taller antes de probar el flujo completo de tickets y adjuntos. Si se usa producción, evitar generar solicitudes u ofertas reales sin coordinación.
- [ ] **P2** Crear desde un teléfono un ticket de prueba con respuestas detalladas, una foto y un audio.
- [ ] **P2** Confirmar que el taller asignado puede ver la foto y reproducir el audio.
- [ ] **P1** Confirmar que un cliente o taller no relacionado no puede abrir los adjuntos.
- [ ] **P2** Verificar que Firebase, Supabase y Stripe tengan la configuración de producción necesaria en Vercel y en sus servicios correspondientes, sin registrar ni exponer secretos.

## Calidad y seguridad

- [ ] **P1** Agregar pruebas del chat web y sus errores, continuidad y reinicio; ampliar los casos del asistente para preguntas y señales de peligro en Mecanikall-AI.
  - Avance 2026-12-14: pruebas unitarias del chat web para continuidad, error y reintento, carga y reinicio. Quedan pendientes los casos del asistente en Mecanikall-AI y la validación visual.
- [ ] **P1** Revisar los controles de abuso y límites del chat, y definir la retención y eliminación de los datos de conversación según el aviso de privacidad.
- [ ] **P2** Ejecutar periódicamente `npm audit` y revisar sus hallazgos; la última revisión registrada fue el 2026-08-03.
- [x] CI de GitHub Actions con pruebas unitarias y build de producción.
- [x] Pruebas del flujo básico de solicitud y aceptación de oferta, ubicación denegada, error de IA y carga fallida de adjuntos.

## Mejoras de producto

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

- [x] Aplicar en Supabase la migración `20260829120000_reporte_conversion.sql` para el reporte de conversión, según el registro previo.
- [x] Publicar el chat web en Vercel y desplegar `mecanikall-ai` en Supabase el 2026-12-12; se validó el servicio de IA con dos turnos.
- [x] Enviar a GitHub el commit `fff85bd` y desplegar la versión que lo contenía el 2026-08-29.
- Ya no se requiere configurar Gemini para el prediagnóstico: la función web utiliza OpenAI. Supabase sigue siendo necesario para autenticación y otros servicios de la aplicación.
- Los pendientes y la decisión sobre la integración anterior de WhatsApp están en el `TODO.md` del repositorio Mecanikall-AI.
