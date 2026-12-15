import { workshopDraft } from "./workshop-draft.ts";

function assert(condition: unknown, message = "assertion failed"): asserts condition {
  if (!condition) throw new Error(message);
}

for (const action of ["draftProgress", "explainQuote"] as const) {
  Deno.test(`${action}: valida la entrada antes de consultar al proveedor`, async () => {
    let calls = 0;
    const ask = async () => { calls++; return { draft: "correcto" }; };
    for (const details of [undefined, null, 42, "", "  ", "x".repeat(1001)]) {
      const result = await workshopDraft(action, details, ask);
      assert(result.status === 400);
    }
    assert(calls === 0);
  });

  Deno.test(`${action}: entrega la respuesta válida y conserva los datos como contenido`, async () => {
    let received = "";
    const result = await workshopDraft(action, '  costo: $500 "piezas"  ', async (_prompt, messages) => {
      received = messages[0].content;
      return { draft: "  Mensaje para revisar.  " };
    });
    assert(result.status === 200 && result.body.draft === "Mensaje para revisar.");
    assert(JSON.parse(received).details === 'costo: $500 "piezas"');
  });

  Deno.test(`${action}: devuelve error controlado ante fallo o salida inválida`, async () => {
    for (const value of [null, {}, { draft: "" }, { draft: "  " }, { draft: 9 }, { draft: "x".repeat(1001) }]) {
      const result = await workshopDraft(action, "notas", async () => value);
      assert(result.status === 502 && !result.body.draft);
    }
    const error = await workshopDraft(action, "notas", async () => { throw new Error("secreto del proveedor"); });
    assert(error.status === 502 && !JSON.stringify(error).includes("secreto"));
  });
}
