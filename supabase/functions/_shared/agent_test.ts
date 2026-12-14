import { DISCLAIMER, EMPTY_STATE, validateAgentResponse, validateState } from "./agent.ts";
import { secretMatches } from "./security.ts";

function assert(condition: unknown, message = "assertion failed"): asserts condition { if (!condition) throw new Error(message); }
function rejects(fn: () => unknown) { try { fn(); } catch { return; } throw new Error("Expected rejection"); }
const collecting = { reply: "¿Qué vehículo tienes?", phase: "collecting", missingFields: ["vehicle", "powertrain", "symptom", "mobility"], urgency: null, shouldOfferWorkshop: false, state: EMPTY_STATE };
Deno.test("internal secrets must be present and equal", () => {
  assert(secretMatches("secret", "secret"));
  assert(!secretMatches("secret2", "secret"));
  assert(!secretMatches(null, "secret"));
  assert(!secretMatches("", ""));
});
Deno.test("validates and normalizes conversation state", () => {
  assert(validateState({ ...EMPTY_STATE, vehicle: " Versa 2018 " }).vehicle === "Versa 2018");
  rejects(() => validateState({ ...EMPTY_STATE, vehicle: "x".repeat(501) }));
  rejects(() => validateState({}));
});
Deno.test("rejects inconsistent missing fields and premature diagnoses", () => {
  validateAgentResponse(collecting);
  const optionalOmitted = validateAgentResponse({ ...collecting, missingFields: ["vehicle", "symptom", "mobility"] });
  assert(optionalOmitted.missingFields.includes("powertrain"));
  rejects(() => validateAgentResponse({ ...collecting, missingFields: [] }));
  rejects(() => validateAgentResponse({ ...collecting, phase: "diagnosis" }));
  rejects(() => validateAgentResponse({ ...collecting, reply: "x".repeat(2001) }));
});
Deno.test("diagnosis requires core state and appends disclaimer within limit", () => {
  const diagnosis = { ...collecting, phase: "diagnosis", state: { vehicle: "Versa 2018", powertrain: null, symptom: "ruido", mobility: "rueda" }, missingFields: ["powertrain"] };
  assert(validateAgentResponse(diagnosis).reply.endsWith(DISCLAIMER));
  rejects(() => validateAgentResponse({ ...diagnosis, reply: "x".repeat(1950) }));
});

Deno.test("Meta signature verifies exact body and rejects tampering", async () => {
  const { isValidMetaSignature } = await import("./meta.ts");
  const body = new TextEncoder().encode('{"entry":[]}');
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("secret"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, body));
  const signature = `sha256=${Array.from(mac, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  assert(await isValidMetaSignature(body, signature, "secret"));
  assert(!await isValidMetaSignature(new TextEncoder().encode("{}"), signature, "secret"));
  assert(!await isValidMetaSignature(body, signature, "other"));
  assert(!await isValidMetaSignature(body, "sha256=bad", "secret"));
});
