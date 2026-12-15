# Integración de Mecanikall y Mecanikall-AI

Mecanikall es la fuente de la aplicación web y su función `mecanikall-ai`. El código compartido que usa la web se conserva aquí; la prueba del motor OpenAI se incorporó desde Mecanikall-AI, commit `1d3789a`. Las copias compartidas de `agent.ts`, `openai.ts`, `security.ts` y `meta.ts` coincidían al revisarlas. Se conserva la versión más reciente de la función web de Mecanikall.

La rama retira de la función web el acceso mediante el secreto del webhook y la creación de tickets por la RPC del bot. La aplicación crea solicitudes mediante su propio flujo. Las respuestas conservan el campo `ticket` con `created: false`; una petición con `ticketRequest` recibe un error explícito. Los enlaces manuales de WhatsApp entre cliente y taller continúan disponibles.

No se integran el bot, la API de WhatsApp Cloud, su trabajador ni sus migraciones desde Mecanikall-AI. Las migraciones históricas ya presentes en Mecanikall se conservan para no alterar la historia de la base de datos. El repositorio anterior mantiene su historial y los archivos no incorporados. No se copiaron credenciales, respaldos, datos locales ni archivos de `outputs/`.

## Antes de integrar o desplegar

1. Revisar los commits de esta rama y ejecutar las comprobaciones de CI.
2. En un proyecto aislado, validar chat web con sesión anónima, borradores con taller activo, creación de solicitudes y errores. Verificar que el secreto antiguo ya no otorgue acceso y que `ticketRequest` se rechace.
3. Inventariar el estado real de las funciones, cron, secretos y datos del bot en Supabase y Meta. Definir retención y un plan de retirada; no eliminar ni desactivar recursos remotos sin validar su uso y los datos conservados.
4. Comparar la historia de migraciones remota antes de cualquier cambio en la base de datos. No aplicar ni borrar migraciones históricas a ciegas.
5. Desplegar la función web y la aplicación por separado tras completar las pruebas. La limpieza de los recursos históricos del bot es una actividad posterior.

Esta preparación no ha modificado producción. El repositorio Mecanikall-AI sigue siendo necesario para consultar su historial; no se ha integrado su historial Git.
