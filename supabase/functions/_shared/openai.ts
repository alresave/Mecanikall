import type { ChatMessage } from "./agent.ts";

export const SAFETY_PROMPT = `Eres Mecanikall AI, asesor técnico automotriz en México. Ofrece únicamente posibles causas, nunca un diagnóstico definitivo, y recomienda inspección profesional. Ante frenos con baja respuesta, dirección sin control, fuga u olor de combustible, humo denso, sobrecalentamiento, testigo rojo de aceite o riesgo de incendio, advierte de inmediato: no mover el vehículo y solicitar grúa cuando corresponda. No des instrucciones peligrosas, no inventes talleres y no solicites datos personales innecesarios.`;

export async function askOpenAI(prompt: string, messages: ChatMessage[]): Promise<unknown> {
  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) throw new Error("OPENAI_API_KEY no configurada");
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(90000),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("OPENAI_MODEL") ?? "gpt-4o", temperature: 0.3, max_tokens: 1200, response_format: { type: "json_object" }, messages: [{ role: "system", content: SAFETY_PROMPT }, { role: "system", content: prompt }, ...messages] }),
  });
  if (!response.ok) throw new Error(`OpenAI HTTP ${response.status}`);
  const completion = await response.json();
  const content = completion.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("Respuesta vacía de OpenAI");
  return JSON.parse(content);
}
