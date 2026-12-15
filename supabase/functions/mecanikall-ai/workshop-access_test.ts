import { isWorkshopAction, verifyWorkshopAccess } from "./workshop-access.ts";

function assert(condition: unknown): asserts condition { if (!condition) throw new Error("Fallo de autorización"); }

Deno.test("solo las acciones de taller requieren la comprobación adicional", () => {
  for (const action of ["draftOffer", "explainDiagnosis", "draftProgress", "explainQuote"]) assert(isWorkshopAction({ action }));
  for (const input of [null, {}, { action: "chat" }, { sessionId: "sesion-123", messages: [] }]) assert(!isWorkshopAction(input));
});

Deno.test("exige un token verificable y no permite accesos denegados", async () => {
  let calls = 0;
  const reject = async (_token: string) => { calls++; return false; };
  for (const header of [null, "", "Basic clave", "Bearer ", "Bearer uno dos"]) assert(await verifyWorkshopAccess(header, reject) === "forbidden");
  assert(calls === 0);
  assert(await verifyWorkshopAccess("Bearer token", reject) === "forbidden");
  assert(await verifyWorkshopAccess("Bearer token", async token => token === "token") === "allowed");
});

Deno.test("un fallo al verificar el taller no concede acceso", async () => {
  const result = await verifyWorkshopAccess("Bearer token", async () => { throw new Error("servicio no disponible"); });
  assert(result === "unavailable");
});
