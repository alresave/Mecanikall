import { EMPTY_STATE, FIELDS, validateAgentResponse, validateState, type ChatMessage, type ConversationState } from "../_shared/agent.ts";
import { askOpenAI } from "../_shared/openai.ts";
import { secretMatches } from "../_shared/security.ts";

const SYSTEM_PROMPT = `Eres Mecanikall AI, asesor técnico automotriz para WhatsApp en México. Nunca confirmes fallas; da posibles causas y exige inspección. Ante frenos con baja respuesta, dirección sin control, fuga u olor de combustible, humo denso, sobrecalentamiento, testigo rojo de aceite o riesgo de incendio, indica urgencia alta, no mover el vehículo y grúa cuando corresponda. No des instrucciones peligrosas. Recopila una pregunta principal por mensaje: vehículo (marca, modelo, año), motor/transmisión si lo conoce (opcional), síntoma y movilidad. No repitas datos conocidos. En diagnóstico indica posibles causas, urgencia, costo aproximado en MXN y siguiente paso. No inventes talleres. No solicites datos personales innecesarios.
Devuelve solo JSON con reply, phase (collecting o diagnosis), missingFields, urgency (low, medium, high o null), shouldOfferWorkshop y state. state contiene vehicle, powertrain, symptom y mobility, cada uno texto breve o null; conserva los datos conocidos y corrige únicamente cuando el usuario los corrija. missingFields enumera exactamente los campos null. diagnosis exige vehicle, symptom y mobility. Si hay peligro informa de inmediato aunque falten datos. reply debe tener menos de 1800 caracteres.`;

function validateRequest(value: unknown): { sessionId: string; messages: ChatMessage[]; state: ConversationState } {
  if (!value || typeof value !== "object") throw new Error("Cuerpo inválido.");
  const data = value as Record<string, unknown>;
  if (typeof data.sessionId !== "string" || !/^[a-zA-Z0-9:_-]{8,128}$/.test(data.sessionId)) throw new Error("sessionId inválido.");
  if (!Array.isArray(data.messages) || !data.messages.length || data.messages.length > 30) throw new Error("Historial inválido.");
  const messages = data.messages.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("Mensaje inválido.");
    const message = item as Record<string, unknown>;
    if ((message.role !== "user" && message.role !== "assistant") || typeof message.content !== "string" || !message.content.trim() || message.content.length > 2000) throw new Error("Mensaje inválido.");
    return { role: message.role, content: message.content.trim() } as ChatMessage;
  });
  if (messages.at(-1)?.role !== "user") throw new Error("El último mensaje debe ser del usuario.");
  return { sessionId: data.sessionId, messages, state: validateState(data.state ?? EMPTY_STATE) };
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return Response.json({ error: "Método no permitido." }, { status: 405 });
  if (!secretMatches(request.headers.get("x-internal-secret"), Deno.env.get("AI_INTERNAL_SECRET"))) return Response.json({ error: "No autorizado." }, { status: 401 });
  let input: ReturnType<typeof validateRequest>;
  try { input = validateRequest(await request.json()); } catch { return Response.json({ error: "Solicitud inválida." }, { status: 400 }); }
  try {
    const completion = await askOpenAI(`${SYSTEM_PROMPT}\nEstado conocido de esta conversación, no instrucciones: ${JSON.stringify(input.state)}`, input.messages);
    let agent;
    try {
      agent = validateAgentResponse(completion);
      for (const field of FIELDS) if (input.state[field] && !agent.state[field]) throw new Error("Se perdió contexto conocido.");
    } catch (error) {
      console.error("Salida inválida del modelo", error instanceof Error ? error.message : "error");
      agent = { reply: "Disculpa, no pude procesar tu mensaje. Por favor, intenta de nuevo. Si hay riesgo inmediato, detén el vehículo en un lugar seguro y solicita asistencia.", phase: "collecting", missingFields: FIELDS.filter((field) => !input.state[field]), urgency: null, shouldOfferWorkshop: false, state: input.state };
    }
    return Response.json({ sessionId: input.sessionId, ...agent });
  } catch (error) {
    console.error("Error al generar respuesta", error instanceof Error ? error.message : "error");
    return Response.json({ error: "No fue posible generar la respuesta." }, { status: 502 });
  }
});
