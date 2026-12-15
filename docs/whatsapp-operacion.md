# Mecanikall AI para WhatsApp

Asistente de prediagnóstico automotriz para WhatsApp, con Supabase Edge Functions, OpenAI y WhatsApp Cloud API. Sus respuestas son orientativas y no sustituyen una inspección física.

## Arquitectura

Meta firma los eventos que recibe `whatsapp-webhook`. El webhook guarda cada mensaje en `whatsapp_inbox` y responde sin esperar a OpenAI. `whatsapp-worker` procesa la cola por conversación, llama a `whatsapp-ai`, guarda el estado estructurado y envía la respuesta. El historial reciente y el estado permiten conservar los datos importantes de una conversación larga.

La llamada inmediata al trabajador es de mejor esfuerzo. Es obligatorio programar invocaciones periódicas para recuperar trabajos pendientes, reintentos y procesos interrumpidos. El proyecto de producción MecaniKall tiene configurado un trabajo de Supabase Cron cada minuto, con el secreto protegido en Vault.

## Configuración

1. Usa primero un proyecto Supabase aislado. Compara la historia remota con las migraciones del repositorio y realiza un respaldo; la migración de cola no es idempotente. No ejecutes `supabase db push` en producción hasta conciliar y validar explícitamente la historia de migraciones.
2. Configura los secretos en Supabase. Genera `AI_INTERNAL_SECRET`, `WHATSAPP_WORKER_SECRET` y `WHATSAPP_VERIFY_TOKEN` como valores largos, aleatorios y distintos:

   ```bash
   supabase secrets set OPENAI_API_KEY='...' OPENAI_MODEL='gpt-4o' \
     WHATSAPP_VERIFY_TOKEN='...' WHATSAPP_APP_SECRET='...' WHATSAPP_ACCESS_TOKEN='...' \
     AI_INTERNAL_SECRET='...' WHATSAPP_WORKER_SECRET='...'
   ```

   `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` son variables de entorno proporcionadas por Supabase. No compartas claves administrativas ni secretos con clientes. `WHATSAPP_GRAPH_VERSION` es opcional y por defecto es `v22.0`; selecciona una versión vigente y compatible con tu cuenta.
3. Despliega las tres funciones:

   ```bash
   supabase functions deploy whatsapp-ai --no-verify-jwt
   supabase functions deploy whatsapp-worker --no-verify-jwt
   supabase functions deploy whatsapp-webhook --no-verify-jwt
   ```

   La verificación de JWT del gateway está desactivada para estas funciones, pero `whatsapp-ai` exige `x-internal-secret`, `whatsapp-worker` exige `x-worker-secret` y el webhook verifica la firma HMAC de Meta. Mantén los secretos internos fuera de aplicaciones cliente.
4. En Meta configura la URL `https://TU_PROJECT_REF.supabase.co/functions/v1/whatsapp-webhook`, el verify token y la suscripción `messages`.
5. Para otro entorno, configura un programador seguro para enviar un POST a `https://TU_PROJECT_REF.supabase.co/functions/v1/whatsapp-worker` al menos cada minuto, con el encabezado `x-worker-secret: VALOR_DE_WHATSAPP_WORKER_SECRET`. Protege ese valor en el programador. Cada invocación procesa hasta 10 mensajes; supervisa el atraso de la cola y ajusta la frecuencia o capacidad según el volumen.

## Operación y recuperación

- Los IDs de Meta se deduplican en la bandeja. Los trabajos de una misma conversación se procesan en orden de recepción; conversaciones distintas pueden procesarse en paralelo.
- Los fallos anteriores al envío se reintentan con demora hasta cinco intentos. Después quedan en `failed` para investigación. Supervisa también trabajos `queued` antiguos y los registros del trabajador.
- Un envío interrumpido o fallido queda en `uncertain`: Meta podría haberlo aceptado. La conversación se bloquea para evitar duplicados. Comprueba la entrega en Meta antes de actuar. Si se entregó, un operador autorizado puede cambiar el estado a `sending` y ejecutar `complete_whatsapp_send` con su `wa_message_id` y `claim_token` en una misma transacción. Si se confirma que no se entregó, puede cambiar el estado a `queued`, limpiar `claim_token` y `lease_until`, y reintentar. No hagas esto si el resultado sigue siendo desconocido.
- Configura una alerta para `uncertain`, `failed` y acumulación de `queued`. Estos estados requieren atención operativa; no existe un panel incluido.
- Define un plazo de retención con base en tu aviso de privacidad y programa con privilegios de servicio `select public.purge_whatsapp_history(N)` con el número de días elegido. La función elimina historial, estados inactivos y trabajos terminados antiguos; mantiene los trabajos pendientes o inciertos. Tras borrar IDs antiguos, ya no es posible deduplicar reintentos de esos mensajes.
- `docs/whatsapp-system-prompt-referencia.txt` es documentación de referencia; el prompt ejecutado está en `whatsapp-ai/index.ts`. Mantén ambos alineados al cambiar el comportamiento.

## Desarrollo y pruebas

### Motor compartido para web y WhatsApp

Este repositorio contiene las dos funciones que usan el motor de OpenAI de `supabase/functions/_shared/openai.ts`: `mecanikall-ai` conserva el contrato de la aplicación web y `whatsapp-ai` conserva el contrato del trabajador de WhatsApp. Las reglas generales de seguridad y la configuración del proveedor son compartidas; cada canal mantiene sus propias instrucciones de formato y manejo de sesión. La función web usa el prompt versionado en `mecanikall-ai/prompt.ts` y ya no necesita el secreto `MECANIKALL_AI_SYSTEM_PROMPT` ni las claves de Google AI.

Ambas funciones requieren `OPENAI_API_KEY` y aceptan `OPENAI_MODEL` (por defecto `gpt-4o`). La función web mantiene su verificación de sesión de Supabase y el mecanismo anterior de `MECANIKALL_AI_WEBHOOK_SECRET`; WhatsApp mantiene `AI_INTERNAL_SECRET`. Antes de desplegar, prueba las dos funciones en un proyecto Supabase aislado, incluyendo inicio y continuación del diagnóstico web, creación de tickets, mensajes de riesgo, entrega por WhatsApp y fallos de OpenAI. La aplicación web sigue llamando a `mecanikall-ai`, sin cambios en el cliente.

La fuente de la función web y del motor compartido es este repositorio. El código de WhatsApp se conserva para evaluación: no se ha decidido si se retira o se mantiene. Despliega cada función de forma independiente solo después de validar el entorno, la autorización y la decisión sobre el canal. La copia histórica del otro repositorio no debe utilizarse para desplegar la función web.

```bash
deno check --no-config supabase/functions/mecanikall-ai/index.ts supabase/functions/whatsapp-ai/index.ts supabase/functions/whatsapp-webhook/index.ts supabase/functions/whatsapp-worker/index.ts
deno test --no-config --allow-env=OPENAI_API_KEY,OPENAI_MODEL supabase/functions/_shared/agent_test.ts supabase/functions/_shared/openai_test.ts
supabase functions serve --env-file .env.local
```

Prueba en un entorno aislado la migración, el programador, firmas válidas e inválidas, reintentos concurrentes y fallos antes y después del envío. No guardes credenciales en Git ni en registros.

Al migrar una instalación existente, los mensajes históricos con respuesta confirmada se marcan como entregados. Los que no tienen respuesta confirmada se marcan como `uncertain` y deben revisarse: pueden no tener `claim_token` ni estado estructurado, por lo que requieren conciliación manual específica antes de desbloquear esa conversación.
