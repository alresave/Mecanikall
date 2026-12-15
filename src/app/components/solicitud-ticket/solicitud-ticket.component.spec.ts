import { TestBed } from '@angular/core/testing';
import { RealtimeChannel } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OfertaTicket, Ticket, TicketStatus } from '../../models';
import { SupabaseService } from '../../services/supabase.service';
import { SolicitudTicketComponent } from './solicitud-ticket.component';

describe('SolicitudTicketComponent', () => {
  let component: SolicitudTicketComponent;
  let service: Record<string, ReturnType<typeof vi.fn>>;

  const ticketAbierto = { id_ticket: 31, estatus: TicketStatus.Abierto, id_mecanico_asignado: null } as Ticket;
  const ticketAsignado = { id_ticket: 31, estatus: TicketStatus.Asignado, id_mecanico_asignado: 9 } as Ticket;

  beforeEach(() => {
    service = {
      aceptarOferta: vi.fn().mockResolvedValue(ticketAsignado),
      cancelarSuscripcion: vi.fn().mockResolvedValue(undefined),
      continuarDiagnostico: vi.fn().mockResolvedValue({ sessionId: 'sesion-ia-123', reply: 'No lo conduzcas hasta revisarlo.', readyForDiagnosis: true, diagnostic: { urgency: 'high', possibleCauses: ['Frenos'], estimatedCostMxn: '$2,000', nextStep: 'Solicita grúa' } }),
      generarPrediagnostico: vi.fn().mockResolvedValue({
        readyForDiagnosis: true,
        reply: 'Prediagnóstico listo.',
        workshopSummary: 'Nissan Versa: vibra al frenar; requiere revisión.',
        diagnostic: { urgency: 'medium', possibleCauses: ['Balatas'], estimatedCostMxn: '$1,000', nextStep: 'Revisión' },
      }),
      obtenerOfertasParaCliente: vi.fn().mockResolvedValue([]),
      obtenerTicket: vi.fn().mockResolvedValue({ ...ticketAsignado, mecanico: { nombre_taller: 'Taller Norte', whatsapp_destino: '5512345678' } }),
      solicitarAyuda: vi.fn().mockResolvedValue(ticketAbierto),
      subirEvidenciaTicket: vi.fn().mockResolvedValue(undefined),
      suscribirAOfertas: vi.fn().mockReturnValue({} as RealtimeChannel),
      suscribirATicket: vi.fn().mockReturnValue({} as RealtimeChannel),
    };
    TestBed.configureTestingModule({
      imports: [SolicitudTicketComponent],
      providers: [{ provide: SupabaseService, useValue: service }],
    });
    component = TestBed.createComponent(SolicitudTicketComponent).componentInstance;
  });

  it('no envía una solicitud si el formulario es inválido', async () => {
    await component.enviar();

    expect(service['solicitarAyuda']).not.toHaveBeenCalled();
    expect(component.formulario.controls.nombre_completo.touched).toBe(true);
    expect(component.vista()).toBe('formulario');
  });

  it('crea una solicitud válida y muestra la espera de ofertas', async () => {
    establecerUbicacionExitosa();
    completarFormulario(component);

    await component.enviar();

    expect(service['solicitarAyuda']).toHaveBeenCalledWith(expect.objectContaining({
      nombre_completo: 'Ana Pérez',
      latitud: 19.4326,
      longitud: -99.1332,
      prediagnostico: expect.objectContaining({ urgency: 'medium' }),
    }));
    expect(service['generarPrediagnostico']).toHaveBeenCalledWith(expect.objectContaining({
      observaciones: expect.stringContaining('Al frenar'),
    }));
    expect(component.idTicket()).toBe(31);
    expect(component.vista()).toBe('buscando');
    expect(service['suscribirATicket']).toHaveBeenCalledWith(31, expect.any(Function), expect.any(Function));
  });

  it('comparte el resumen y solo incluye el chat con autorización', async () => {
    establecerUbicacionExitosa();
    completarFormulario(component);
    component.chatWeb.set([{ role: 'user', content: 'La vibración comenzó ayer.' }]);
    component.incluirChatEnSolicitud.set(true);
    await component.enviar();
    expect(service['generarPrediagnostico']).toHaveBeenCalledWith(expect.objectContaining({ conversacionCliente: 'La vibración comenzó ayer.' }));
    expect(service['solicitarAyuda']).toHaveBeenCalledWith(expect.objectContaining({ descripcion_falla: expect.stringContaining('Nissan Versa: vibra al frenar') }));
    expect(service['solicitarAyuda']).toHaveBeenCalledWith(expect.objectContaining({ descripcion_falla: expect.stringContaining('DATOS ORIGINALES DE LA SOLICITUD') }));
  });

  it('no comparte la conversación si no se autoriza', async () => {
    establecerUbicacionExitosa();
    completarFormulario(component);
    component.chatWeb.set([{ role: 'user', content: 'Mensaje privado.' }]);
    await component.enviar();
    expect(service['generarPrediagnostico']).toHaveBeenCalledWith(expect.objectContaining({ conversacionCliente: undefined }));
  });

  it('asigna el taller y habilita el contacto al aceptar una oferta', async () => {
    const oferta = { id_oferta: 7, id_ticket: 31 } as OfertaTicket;

    await component.aceptarOferta(oferta);

    expect(service['aceptarOferta']).toHaveBeenCalledWith(7);
    expect(component.vista()).toBe('asignado');
    expect(component.mecanico()?.nombre_taller).toBe('Taller Norte');
    expect(component.whatsappUrl()).toContain('5512345678');
  });

  it('permanece en el formulario y no llama a IA si se deniega la ubicación', async () => {
    establecerUbicacionDenegada();
    completarFormulario(component);

    await component.enviar();

    expect(service['generarPrediagnostico']).not.toHaveBeenCalled();
    expect(service['solicitarAyuda']).not.toHaveBeenCalled();
    expect(component.vista()).toBe('formulario');
    expect(component.error()).toContain('ubicación');
  });

  it('envía la solicitud aunque falle el pre-diagnóstico de IA', async () => {
    establecerUbicacionExitosa();
    completarFormulario(component);
    service['generarPrediagnostico'].mockRejectedValueOnce(new Error('IA no disponible'));

    await component.enviar();

    expect(service['solicitarAyuda']).toHaveBeenCalledWith(expect.objectContaining({ prediagnostico: null }));
    expect(component.vista()).toBe('buscando');
    expect(component.aviso()).toContain('pre-diagnóstico');
  });

  it('conserva la solicitud si falla la carga de adjuntos', async () => {
    establecerUbicacionExitosa();
    completarFormulario(component);
    service['subirEvidenciaTicket'].mockRejectedValueOnce(new Error('storage no disponible'));
    const archivo = new File(['foto'], 'tablero.jpg', { type: 'image/jpeg' });
    component.evidencia.set([{ archivo, nombre: archivo.name, url: 'blob:foto', esImagen: true }]);

    await component.enviar();

    expect(service['subirEvidenciaTicket']).toHaveBeenCalledWith(31, [archivo]);
    expect(component.vista()).toBe('buscando');
    expect(component.aviso()).toContain('adjuntar');
  });

  it('continúa el diagnóstico con el contexto y la nueva pregunta del cliente', async () => {
    component.sesionIa.set('sesion-ia-123');
    component.conversacionIa.set([{ role: 'assistant', content: '¿Puedes describir el ruido?' }]);
    component.preguntaIa.set('También se enciende el testigo de frenos.');

    await component.continuarDiagnostico();

    expect(service['continuarDiagnostico']).toHaveBeenCalledWith('sesion-ia-123', [
      { role: 'assistant', content: '¿Puedes describir el ruido?' },
      { role: 'user', content: 'También se enciende el testigo de frenos.' },
    ]);
    expect(component.conversacionIa().at(-1)?.content).toContain('No lo conduzcas');
  });

  it('mantiene el historial y la sesión entre turnos del chat web', async () => {
    component.textoChatWeb.set('  El auto vibra  ');
    await component.enviarChatWeb();
    const [sesion, primerTurno] = service['continuarDiagnostico'].mock.calls[0];
    expect(primerTurno).toEqual([{ role: 'user', content: 'El auto vibra' }]);
    expect(component.textoChatWeb()).toBe('');

    component.textoChatWeb.set('Al frenar');
    await component.enviarChatWeb();
    expect(service['continuarDiagnostico']).toHaveBeenLastCalledWith(sesion, [
      { role: 'user', content: 'El auto vibra' },
      { role: 'assistant', content: 'No lo conduzcas hasta revisarlo.' },
      { role: 'user', content: 'Al frenar' },
    ]);
    expect(component.chatWeb()).toHaveLength(4);
  });

  it('envía el formulario del chat sin navegar ni recargar la página', async () => {
    const fixture = TestBed.createComponent(SolicitudTicketComponent);
    fixture.componentInstance.textoChatWeb.set('Ruido al frenar');
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('#mensaje-chat-web') as HTMLInputElement;
    const form = input.closest('form')!;
    const evento = new Event('submit', { bubbles: true, cancelable: true });
    form.dispatchEvent(evento);
    await fixture.whenStable();
    expect(evento.defaultPrevented).toBe(true);
    expect(service['continuarDiagnostico']).toHaveBeenCalledWith(expect.any(String), [{ role: 'user', content: 'Ruido al frenar' }]);
    expect(fixture.componentInstance.chatWeb()).toHaveLength(2);
  });

  it('envía el formulario de seguimiento sin recargar la página', async () => {
    const fixture = TestBed.createComponent(SolicitudTicketComponent);
    fixture.componentInstance.vista.set('buscando');
    fixture.componentInstance.sesionIa.set('sesion-ia-123');
    fixture.componentInstance.conversacionIa.set([{ role: 'assistant', content: '¿Qué sucede?' }]);
    fixture.componentInstance.preguntaIa.set('Vibra al frenar');
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector('input[placeholder="Agrega un síntoma o pregunta…"]').closest('form') as HTMLFormElement;
    const evento = new Event('submit', { bubbles: true, cancelable: true });
    form.dispatchEvent(evento);
    await fixture.whenStable();
    expect(evento.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.conversacionIa().at(-1)?.content).toContain('No lo conduzcas');
  });

  it('conserva el mensaje ante un error y permite reintentarlo', async () => {
    service['continuarDiagnostico'].mockRejectedValueOnce(new Error('Servicio no disponible'));
    component.textoChatWeb.set('Se encendió una luz');
    await component.enviarChatWeb();
    expect(component.errorChat()).toContain('Intenta de nuevo');
    expect(component.textoChatWeb()).toBe('Se encendió una luz');
    expect(component.chatWeb()).toEqual([]);
    expect(component.enviandoChat()).toBe(false);

    await component.enviarChatWeb();
    expect(component.errorChat()).toBeNull();
    expect(component.chatWeb()).toHaveLength(2);
  });

  it('bloquea envíos y reinicio durante la carga y comienza una sesión nueva al reiniciar', async () => {
    let resolver!: (respuesta: { reply: string }) => void;
    service['continuarDiagnostico'].mockReturnValueOnce(new Promise((resolve) => { resolver = resolve; }));
    component.textoChatWeb.set('Primer mensaje');
    const pendiente = component.enviarChatWeb();
    const sesionAnterior = service['continuarDiagnostico'].mock.calls[0][0];
    expect(component.enviandoChat()).toBe(true);
    await component.enviarChatWeb();
    component.reiniciarChatWeb();
    expect(service['continuarDiagnostico']).toHaveBeenCalledTimes(1);
    resolver({ reply: 'Primera respuesta' });
    await pendiente;

    component.incluirChatEnSolicitud.set(true);
    component.reiniciarChatWeb();
    expect(component.chatWeb()).toEqual([]);
    expect(component.incluirChatEnSolicitud()).toBe(false);
    component.textoChatWeb.set('Nueva conversación');
    await component.enviarChatWeb();
    expect(service['continuarDiagnostico'].mock.calls[1][0]).not.toBe(sesionAnterior);
    expect(service['continuarDiagnostico'].mock.calls[1][1]).toEqual([{ role: 'user', content: 'Nueva conversación' }]);
  });
});

function completarFormulario(component: SolicitudTicketComponent): void {
  component.formulario.patchValue({
    nombre_completo: 'Ana Pérez',
    telefono_whatsapp: '5512345678',
    ubicacion_auto: 'Roma Norte',
    descripcion_falla: 'El auto vibra al frenar.',
    marca: 'Nissan',
  });
  component.alCambiarMarca();
  component.formulario.patchValue({
    modelo: 'Versa', anio: '2020', puede_circular: 'yes',
    momento_falla: 'Al frenar', senales_observadas: 'Vibración y rechinido metálico.', testigo_tablero: 'No',
    antecedentes_falla: 'Comenzó después de pasar un bache.',
  });
}

function establecerUbicacionExitosa(): void {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: (success: PositionCallback) => success({ coords: { latitude: 19.4326, longitude: -99.1332 } } as GeolocationPosition) },
  });
}

function establecerUbicacionDenegada(): void {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: (_success: PositionCallback, error: PositionErrorCallback) => error({ code: 1, message: 'Permission denied' } as GeolocationPositionError) },
  });
}
