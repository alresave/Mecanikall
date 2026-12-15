import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requiredSecret } from "../_shared/security.ts";
import { isValidMetaSignature } from "../_shared/meta.ts";

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;


Deno.serve(async (request) => {
  try {
    if (request.method === "GET") {
      const params = new URL(request.url).searchParams;
      if (params.get("hub.mode") !== "subscribe" || params.get("hub.verify_token") !== requiredSecret("WHATSAPP_VERIFY_TOKEN")) return new Response("Forbidden", { status: 403 });
      return new Response(params.get("hub.challenge") ?? "");
    }
    if (request.method !== "POST") return Response.json({ error: "Método no permitido." }, { status: 405 });
    const raw = new Uint8Array(await request.arrayBuffer());
    if (raw.length > 1_000_000) return Response.json({ error: "Solicitud demasiado grande." }, { status: 413 });
    const signature = request.headers.get("x-hub-signature-256");
    if (!signature || !await isValidMetaSignature(raw, signature, requiredSecret("WHATSAPP_APP_SECRET"))) return Response.json({ error: "Firma inválida." }, { status: 401 });
    const payload = JSON.parse(new TextDecoder().decode(raw));
    const messages = [];
    for (const entry of payload?.entry ?? []) for (const change of entry?.changes ?? []) {
      const value = change?.value;
      const phoneNumberId = value?.metadata?.phone_number_id;
      if (typeof phoneNumberId !== "string") continue;
      for (const message of value?.messages ?? []) {
        if (typeof message?.id !== "string" || typeof message?.from !== "string" || message.type !== "text" || typeof message.text?.body !== "string") continue;
        const content = message.text.body.trim().slice(0, 2000);
        if (content) messages.push({ wa_message_id: message.id, phone_number_id: phoneNumberId, contact_id: message.from, content });
      }
    }
    if (messages.length) {
      const db = createClient(requiredSecret("SUPABASE_URL"), requiredSecret("SUPABASE_SERVICE_ROLE_KEY"));
      const { error } = await db.from("whatsapp_inbox").upsert(messages, { onConflict: "wa_message_id", ignoreDuplicates: true });
      if (error) throw error;
      // Best-effort wakeup; the mandatory scheduled worker also drains the durable inbox.
      const wake = fetch(`${requiredSecret("SUPABASE_URL")}/functions/v1/whatsapp-worker`, { method: "POST", headers: { "x-worker-secret": requiredSecret("WHATSAPP_WORKER_SECRET"), Authorization: `Bearer ${requiredSecret("SUPABASE_SERVICE_ROLE_KEY")}` }, signal: AbortSignal.timeout(120000) }).catch((error) => console.error("Worker wakeup failed", error.message));
      if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(wake); else void wake;
    }
    return Response.json({ received: true });
  } catch (error) {
    console.error("Webhook error", error instanceof Error ? error.message : "error");
    return Response.json({ error: "Error al guardar el evento." }, { status: 500 });
  }
});
