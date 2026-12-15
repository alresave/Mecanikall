# Integración de Mecanikall y Mecanikall-AI

Esta rama prepara una única fuente de código. No activa WhatsApp, no aplica migraciones y no cambia la configuración ni los recursos de producción.

## Contenido y procedencia

- Mecanikall aporta la aplicación, sus migraciones y la versión más reciente de `mecanikall-ai`, incluida la cola del taller y el control de acceso a las acciones de IA.
- Mecanikall-AI, commit `1d3789a`, aporta las funciones `whatsapp-ai`, `whatsapp-webhook` y `whatsapp-worker`, sus dos migraciones, la prueba del motor OpenAI y la guía operativa. El prompt de referencia está en `docs/whatsapp-system-prompt-referencia.txt`.
- Las copias compartidas de `agent.ts`, `openai.ts`, `security.ts` y `meta.ts` coincidían al preparar la integración. Se conserva una sola copia de cada archivo. La función web del otro repositorio estaba desactualizada y no se sustituyó la versión de Mecanikall.
- Esta importación conserva la procedencia del código, pero no incorpora el historial Git de Mecanikall-AI. Mantener el repositorio original accesible para consultar ese historial.
- No se incorporaron `.env.local`, credenciales, copias de seguridad, estado local de Supabase, `.DS_Store` ni los archivos locales de `outputs/`.

## Antes de integrar y publicar

1. Revisar los tres commits locales anteriores de Mecanikall y los cambios de esta rama. Ejecutar las pruebas web y de Edge Functions en CI.
2. Determinar si el canal de WhatsApp se conservará o retirará. Inventariar en producción funciones, programación, secretos y datos existentes sin exponerlos. El README anterior menciona un cron, pero su estado actual no se ha verificado.
3. Comparar la historia de migraciones del proyecto remoto con todos los archivos locales. En particular, verificar si las migraciones `20260727000100` y `20261210000100` ya están registradas. La segunda crea tablas y funciones sin `IF NOT EXISTS`: no debe aplicarse nuevamente a ciegas. Preparar una conciliación específica si existe divergencia.
4. Probar las migraciones y los flujos de ambos canales en un proyecto aislado con usuarios y secretos de prueba: autenticación, límites y errores del chat web; HMAC, deduplicación, orden, reintentos y entregas inciertas de WhatsApp. Revisar las políticas de retención y eliminación.
5. Si se aprueba publicar la web, desplegar Vercel y `mecanikall-ai` por separado. Desplegar las funciones de WhatsApp solo si se decide conservar el canal y después de validar su configuración, secretos y programador. No usar despliegues masivos de funciones ni `supabase db push` en producción sin revisar la historia.

## Comprobaciones locales

```sh
make test
make check
deno check --no-config supabase/functions/mecanikall-ai/index.ts supabase/functions/whatsapp-ai/index.ts supabase/functions/whatsapp-webhook/index.ts supabase/functions/whatsapp-worker/index.ts
deno test --no-config --allow-env=OPENAI_API_KEY,OPENAI_MODEL supabase/functions/_shared/agent_test.ts supabase/functions/_shared/openai_test.ts supabase/functions/mecanikall-ai/offer-draft_test.ts supabase/functions/mecanikall-ai/workshop-draft_test.ts supabase/functions/mecanikall-ai/workshop-access_test.ts
```

La configuración local de las funciones de WhatsApp desactiva la verificación JWT del gateway para conservar su protocolo: el webhook valida HMAC de Meta y las funciones internas exigen sus secretos. Revisar estos controles y el estado remoto antes de cualquier despliegue.
