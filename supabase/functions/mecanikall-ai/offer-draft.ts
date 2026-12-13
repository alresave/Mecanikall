/** Añade el tiempo con un texto inequívoco y respeta el límite del mensaje de oferta. */
export function formatOfferDraft(draft: unknown, minutes: number): string {
  if (typeof draft !== 'string' || !draft.trim()) throw new Error('Borrador inválido');
  const arrival = `Tiempo estimado para que el taller llegue al cliente: ${minutes} minutos.`;
  const available = 500 - arrival.length - 2;
  if (available < 1) throw new Error('Tiempo de llegada inválido');
  const text = draft.trim();
  if (text.length > available) throw new Error('Borrador demasiado largo');
  return `${text}\n\n${arrival}`;
}
