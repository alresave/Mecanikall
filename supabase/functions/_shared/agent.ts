export const DISCLAIMER = "Este es un pre-diagnóstico basado en IA. Requiere inspección física con escáner por un técnico certificado.";
export const FIELDS = ["vehicle", "powertrain", "symptom", "mobility"] as const;
export type Field = typeof FIELDS[number];
export type ConversationState = Record<Field, string | null>;
export type ChatMessage = { role: "user" | "assistant"; content: string };
export type AgentResponse = { reply: string; phase: "collecting" | "diagnosis"; missingFields: Field[]; urgency: "low" | "medium" | "high" | null; shouldOfferWorkshop: boolean; state: ConversationState };
export const EMPTY_STATE: ConversationState = { vehicle: null, powertrain: null, symptom: null, mobility: null };

export function validateState(value: unknown): ConversationState {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Estado inválido.");
  const obj = value as Record<string, unknown>;
  const result = { ...EMPTY_STATE };
  for (const field of FIELDS) {
    const item = obj[field];
    if (item !== null && (typeof item !== "string" || !item.trim() || item.length > 500)) throw new Error(`Estado ${field} inválido.`);
    result[field] = typeof item === "string" ? item.trim() : null;
  }
  return result;
}

export function validateAgentResponse(value: unknown): AgentResponse {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Respuesta del modelo inválida.");
  const data = value as Record<string, unknown>;
  const state = validateState(data.state);
  const missing = FIELDS.filter((field) => !state[field]);
  if (typeof data.reply !== "string" || !data.reply.trim() || !Array.isArray(data.missingFields) ||
      data.missingFields.some((field) => !FIELDS.includes(field as Field)) ||
      new Set(data.missingFields).size !== data.missingFields.length ||
      missing.filter((field) => field !== "powertrain").some((field) => !(data.missingFields as unknown[]).includes(field)) ||
      data.missingFields.some((field) => !missing.includes(field as Field)) ||
      (data.phase !== "collecting" && data.phase !== "diagnosis") ||
      (data.urgency !== null && data.urgency !== "low" && data.urgency !== "medium" && data.urgency !== "high") ||
      typeof data.shouldOfferWorkshop !== "boolean") throw new Error("Estructura o estado del modelo inconsistente.");
  if (data.phase === "diagnosis" && (!state.vehicle || !state.symptom || !state.mobility)) throw new Error("Diagnóstico sin datos esenciales.");
  let reply = data.reply.trim();
  if (data.phase === "diagnosis" && !reply.includes(DISCLAIMER)) reply += `\n\n${DISCLAIMER}`;
  if (reply.length > 2000) throw new Error("Respuesta del modelo demasiado larga.");
  return { reply, phase: data.phase, missingFields: missing, urgency: data.urgency as AgentResponse["urgency"], shouldOfferWorkshop: data.shouldOfferWorkshop, state };
}
