import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { EMPTY_STATE, validateAgentResponse } from "../_shared/agent.ts";
import { requiredSecret, secretMatches } from "../_shared/security.ts";

type Inbox = { wa_message_id: string; phone_number_id: string; contact_id: string; content: string; attempts: number; claim_token: string };
const LIMIT = 10;

Deno.serve(async (request) => {
  if (request.method !== "POST") return Response.json({ error: "Método no permitido." }, { status: 405 });
  if (!secretMatches(request.headers.get("x-worker-secret"), Deno.env.get("WHATSAPP_WORKER_SECRET"))) return Response.json({ error: "No autorizado." }, { status: 401 });
  const url = requiredSecret("SUPABASE_URL");
  const serviceKey = requiredSecret("SUPABASE_SERVICE_ROLE_KEY");
  const db = createClient(url, serviceKey);
  let processed = 0;
  for (let n = 0; n < LIMIT; n++) {
    const claim = await db.rpc("claim_whatsapp_message");
    if (claim.error) { console.error("Claim failed", claim.error.message); return Response.json({ error: "No se pudo procesar la cola." }, { status: 500 }); }
    const item = claim.data?.[0] as Inbox | undefined;
    if (!item) break;
    let sending = false;
    try {
      const incoming = await db.from("whatsapp_messages").upsert({ wa_message_id: item.wa_message_id, phone_number_id: item.phone_number_id, contact_id: item.contact_id, role: "user", content: item.content }, { onConflict: "wa_message_id", ignoreDuplicates: true });
      if (incoming.error) throw incoming.error;
      const [history, stored] = await Promise.all([
        db.from("whatsapp_messages").select("role,content,created_at").eq("phone_number_id", item.phone_number_id).eq("contact_id", item.contact_id).or("role.eq.user,delivery_status.eq.sent").order("created_at", { ascending: false }).limit(12),
        db.from("whatsapp_conversation_state").select("vehicle,powertrain,symptom,mobility").eq("phone_number_id", item.phone_number_id).eq("contact_id", item.contact_id).maybeSingle(),
      ]);
      if (history.error || stored.error) throw history.error ?? stored.error;
      const messages = (history.data ?? []).reverse().map(({ role, content }: { role: string; content: string }) => ({ role, content }));
      const agentResponse = await fetch(`${url}/functions/v1/whatsapp-ai`, { method: "POST", signal: AbortSignal.timeout(100000), headers: { Authorization: `Bearer ${serviceKey}`, "x-internal-secret": requiredSecret("AI_INTERNAL_SECRET"), "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: `wa_${item.phone_number_id}_${item.contact_id}`, messages, state: stored.data ?? EMPTY_STATE }) });
      if (!agentResponse.ok) throw new Error(`AI HTTP ${agentResponse.status}`);
      const agent = validateAgentResponse(await agentResponse.json());
      const prepared = await db.rpc("prepare_whatsapp_send", { message_id: item.wa_message_id, token: item.claim_token, reply: agent.reply, state: agent.state });
      if (prepared.error || !prepared.data) throw prepared.error ?? new Error("Lease expired before sending");
      sending = true;
      const version = Deno.env.get("WHATSAPP_GRAPH_VERSION") ?? "v22.0";
      const sent = await fetch(`https://graph.facebook.com/${version}/${item.phone_number_id}/messages`, { method: "POST", signal: AbortSignal.timeout(30000), headers: { Authorization: `Bearer ${requiredSecret("WHATSAPP_ACCESS_TOKEN")}`, "Content-Type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: item.contact_id, type: "text", text: { preview_url: false, body: agent.reply } }) });
      if (!sent.ok) throw new Error(`Meta HTTP ${sent.status}`);
      const complete = await db.rpc("complete_whatsapp_send", { message_id: item.wa_message_id, token: item.claim_token });
      if (complete.error || !complete.data) throw complete.error ?? new Error("Could not finalize delivery");
      processed++;
    } catch (error) {
      const description = error instanceof Error ? error.message : "Error de procesamiento";
      console.error("Worker item failed", item.wa_message_id, description);
      const update = sending
        ? { status: "uncertain", last_error: description.slice(0, 500), lease_until: null, updated_at: new Date().toISOString() }
        : { status: item.attempts >= 5 ? "failed" : "queued", last_error: description.slice(0, 500), claim_token: null, lease_until: null, available_at: new Date(Date.now() + Math.min(300, 2 ** item.attempts * 10) * 1000).toISOString(), updated_at: new Date().toISOString() };
      const result = await db.from("whatsapp_inbox").update(update).eq("wa_message_id", item.wa_message_id).eq("claim_token", item.claim_token).eq("status", sending ? "sending" : "processing");
      if (result.error) console.error("Could not record worker failure", result.error.message);
    }
  }
  return Response.json({ processed });
});
