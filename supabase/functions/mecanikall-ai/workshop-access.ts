const WORKSHOP_ACTIONS = new Set(["draftOffer", "explainDiagnosis", "draftProgress", "explainQuote"]);

export function isWorkshopAction(input: unknown): boolean {
  if (!input || typeof input !== "object") return false;
  const action = (input as Record<string, unknown>)["action"];
  return typeof action === "string" && WORKSHOP_ACTIONS.has(action);
}

/** El secreto interno no reemplaza la identidad de un taller para estas acciones. */
export async function verifyWorkshopAccess(
  authorization: string | null,
  check: (token: string) => Promise<boolean>,
): Promise<"allowed" | "forbidden" | "unavailable"> {
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return "forbidden";
  try { return await check(token) ? "allowed" : "forbidden"; }
  catch { return "unavailable"; }
}
