import { formatOfferDraft } from './offer-draft.ts';

Deno.test('el tiempo corresponde a la llegada del taller al cliente', () => {
  const message = formatOfferDraft('Revisión de frenos por $1,000.', 30);
  if (message !== 'Revisión de frenos por $1,000.\n\nTiempo estimado para que el taller llegue al cliente: 30 minutos.') throw new Error(message);
});

Deno.test('rechaza mensajes vacíos o demasiado largos', () => {
  for (const draft of ['', 'x'.repeat(500)]) {
    let rejected = false;
    try { formatOfferDraft(draft, 30); } catch { rejected = true; }
    if (!rejected) throw new Error('Se esperaba rechazar el borrador');
  }
});
