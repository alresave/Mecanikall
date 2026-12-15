import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseService } from '../../services/supabase.service';
import { NotificationService } from '../../services/notification.service';
import { PanelTallerComponent } from './panel-taller.component';
import { TicketConCliente, TicketStatus } from '../../models';

describe('Borrador de oferta', () => {
  let component: PanelTallerComponent;
  let service: { obtenerTallerActual: ReturnType<typeof vi.fn>; cancelarSuscripcion: ReturnType<typeof vi.fn>; redactarOferta: ReturnType<typeof vi.fn>; explicarDiagnostico: ReturnType<typeof vi.fn>; redactarMensajeTaller: ReturnType<typeof vi.fn>; enviarOferta: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    service = { obtenerTallerActual: vi.fn().mockRejectedValue(new Error('sin sesión')), cancelarSuscripcion: vi.fn(), redactarOferta: vi.fn().mockResolvedValue('Revisión sujeta a inspección.'), explicarDiagnostico: vi.fn().mockResolvedValue('Las balatas presentan desgaste.'), redactarMensajeTaller: vi.fn().mockResolvedValue('Mensaje para revisar'), enviarOferta: vi.fn() };
    TestBed.configureTestingModule({ imports: [PanelTallerComponent], providers: [provideRouter([]), { provide: SupabaseService, useValue: service }, { provide: NotificationService, useValue: {} }] });
    component = TestBed.createComponent(PanelTallerComponent).componentInstance;
  });
  it('requiere datos antes de solicitar un borrador', async () => {
    await component.prepararBorrador(1);
    expect(service.redactarOferta).not.toHaveBeenCalled();
  });
  it('prepara un mensaje editable sin enviar la oferta', async () => {
    component.actualizarBorrador(1, 'mensaje', 'Revisión de frenos');
    component.actualizarBorrador(1, 'precio', '1200');
    component.actualizarBorrador(1, 'minutos', '30');
    await component.prepararBorrador(1);
    expect(service.redactarOferta).toHaveBeenCalledWith('Revisión de frenos', 1200, 30);
    expect(component.borradorOferta(1).mensaje).toBe('Revisión sujeta a inspección.');
    expect(service.enviarOferta).not.toHaveBeenCalled();
  });
  it('prepara una explicación revisable del diagnóstico escrito por el taller', async () => {
    component.actualizarTextoDiagnostico(1, 'Balatas desgastadas');
    await component.explicarDiagnostico(1);
    expect(service.explicarDiagnostico).toHaveBeenCalledWith('Balatas desgastadas');
    expect(component.explicaciones()[1]).toBe('Las balatas presentan desgaste.');
    expect(service.enviarOferta).not.toHaveBeenCalled();
  });
  it('no sobrescribe lo que el taller editó durante la consulta', async () => {
    let resolve!: (value: string) => void;
    service.redactarOferta.mockReturnValue(new Promise<string>(r => { resolve = r; }));
    component.actualizarBorrador(1, 'mensaje', 'Revisión');
    component.actualizarBorrador(1, 'precio', '100');
    component.actualizarBorrador(1, 'minutos', '10');
    const pending = component.prepararBorrador(1);
    component.actualizarBorrador(1, 'mensaje', 'Mensaje editado');
    resolve('Borrador generado');
    await pending;
    expect(component.borradorOferta(1).mensaje).toBe('Mensaje editado');
  });
  it.each(['draftProgress', 'explainQuote'] as const)('prepara %s sin compartirlo automáticamente', async (tipo) => {
    component.actualizarNotaMensaje(component.claveMensaje(1, tipo), 'Datos del taller');
    await component.prepararMensajeTaller(1, tipo);
    expect(service.redactarMensajeTaller).toHaveBeenCalledWith(tipo, 'Datos del taller');
    expect(component.mensajesTaller()[component.claveMensaje(1, tipo)]).toBe('Mensaje para revisar');
    expect(service.enviarOferta).not.toHaveBeenCalled();
  });
  it('conserva las ediciones hechas durante la generación del mensaje', async () => {
    let resolve!: (value: string) => void;
    service.redactarMensajeTaller.mockReturnValue(new Promise<string>(r => { resolve = r; }));
    const clave = component.claveMensaje(1, 'draftProgress');
    component.actualizarNotaMensaje(clave, 'Revisión terminada');
    const pending = component.prepararMensajeTaller(1, 'draftProgress');
    component.actualizarMensajeTaller(clave, 'Edición manual');
    resolve('Texto anterior');
    await pending;
    expect(component.mensajesTaller()[clave]).toBe('Edición manual');
  });
  it('separa solicitudes nuevas de ofertas pendientes que aún están abiertas y visibles', () => {
    component.tickets.set([
      { id_ticket: 1, estatus: TicketStatus.Abierto } as TicketConCliente,
      { id_ticket: 2, estatus: TicketStatus.Abierto } as TicketConCliente,
    ]);
    component.ofertasPendientes.set([
      { id_ticket: 2, precio_estimado: 500, tiempo_estimado_minutos: 20, mensaje: null },
      { id_ticket: 3, precio_estimado: 700, tiempo_estimado_minutos: 30, mensaje: null },
    ]);
    expect(component.solicitudesNuevas().map(ticket => ticket.id_ticket)).toEqual([1]);
    expect(component.ofertasVisibles().map(item => item.ticket.id_ticket)).toEqual([2]);
    component.tickets.set([{ id_ticket: 1, estatus: TicketStatus.Abierto } as TicketConCliente]);
    expect(component.ofertasVisibles()).toEqual([]);
  });
  it('permite editar una oferta pendiente con los datos guardados', () => {
    component.editarOfertaPendiente({ id_ticket: 2, precio_estimado: 500, tiempo_estimado_minutos: 20, mensaje: 'Revisión' });
    expect(component.editandoOferta()).toBe(2);
    expect(component.borradorOferta(2)).toEqual({ precio: 500, minutos: 20, mensaje: 'Revisión' });
  });
});

describe('Preparación del taller', () => {
  it.each(['Pendiente', 'Suspendido'])('muestra el estado %s sin cargar la cola', async (estado) => {
    const service = {
      obtenerTallerActual: vi.fn().mockResolvedValue({ id_mecanico: 3, nombre_taller: 'Taller Norte', estatus_suscripcion: estado }),
      obtenerTicketsAbiertos: vi.fn(),
      cancelarSuscripcion: vi.fn(),
    };
    TestBed.configureTestingModule({ imports: [PanelTallerComponent], providers: [provideRouter([]), { provide: SupabaseService, useValue: service }, { provide: NotificationService, useValue: {} }] });
    const fixture = TestBed.createComponent(PanelTallerComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.perfilTaller()?.estatus_suscripcion).toBe(estado);
    expect(fixture.componentInstance.taller()).toBeNull();
    expect(service.obtenerTicketsAbiertos).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain(estado);
    expect(fixture.nativeElement.textContent).not.toContain('Cola de atención');
  });

  it('indica que falta ubicación al iniciar un taller activo sin coordenadas', async () => {
    const service = {
      obtenerTallerActual: vi.fn().mockResolvedValue({ id_mecanico: 3, nombre_taller: 'Taller Norte', estatus_suscripcion: 'Activo', radio_cobertura_metros: 5000, ubicacion: null }),
      obtenerTicketsAbiertos: vi.fn().mockResolvedValue([]), obtenerMisTicketsAsignados: vi.fn().mockResolvedValue([]),
      obtenerOfertasRefaccionesParaTaller: vi.fn().mockResolvedValue([]), historialRefaccionesTaller: vi.fn().mockResolvedValue([]),
      obtenerOfertasPendientesTaller: vi.fn().mockResolvedValue([]), obtenerEvidenciaTickets: vi.fn().mockResolvedValue([]),
      suscribirATicketsAbiertos: vi.fn(), cancelarSuscripcion: vi.fn(),
    };
    TestBed.configureTestingModule({ imports: [PanelTallerComponent], providers: [provideRouter([]), { provide: SupabaseService, useValue: service }, { provide: NotificationService, useValue: {} }] });
    const fixture = TestBed.createComponent(PanelTallerComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Configurar ubicación');
    expect(fixture.nativeElement.textContent).toContain('Cola de atención');
    expect(service.obtenerOfertasPendientesTaller).toHaveBeenCalledWith(3);
  });
});
