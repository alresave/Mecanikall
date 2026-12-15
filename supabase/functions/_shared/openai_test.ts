import { askOpenAI, SAFETY_PROMPT } from "./openai.ts";

Deno.test("shared OpenAI engine sends both policies and preserves the response", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = Deno.env.get("OPENAI_API_KEY");
  const originalModel = Deno.env.get("OPENAI_MODEL");
  Deno.env.set("OPENAI_API_KEY", "test-key");
  Deno.env.set("OPENAI_MODEL", "test-model");
  globalThis.fetch = ((_input: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    if (body.model !== "test-model" || body.messages[0].content !== SAFETY_PROMPT ||
      body.messages[1].content !== "channel policy" || body.messages[2].content !== "symptom") {
      throw new Error("OpenAI request did not preserve the shared policy or messages");
    }
    return Promise.resolve(Response.json({ choices: [{ message: { content: '{"reply":"ok"}' } }] }));
  }) as typeof fetch;
  try {
    const result = await askOpenAI("channel policy", [{ role: "user", content: "symptom" }]);
    if ((result as { reply?: string }).reply !== "ok") throw new Error("Unexpected result");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) Deno.env.delete("OPENAI_API_KEY"); else Deno.env.set("OPENAI_API_KEY", originalKey);
    if (originalModel === undefined) Deno.env.delete("OPENAI_MODEL"); else Deno.env.set("OPENAI_MODEL", originalModel);
  }
});
