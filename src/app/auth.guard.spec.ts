import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tallerGuard } from './auth.guard';
import { SupabaseService } from './services/supabase.service';

describe('tallerGuard', () => {
  const obtenerUsuarioActual = vi.fn();

  beforeEach(() => {
    obtenerUsuarioActual.mockReset();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SupabaseService, useValue: { obtenerUsuarioActual } }],
    });
  });

  async function activar() {
    return TestBed.runInInjectionContext(() => tallerGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
  }

  it('permite el acceso a usuarios autenticados', async () => {
    obtenerUsuarioActual.mockResolvedValue({ id: 'usuario' });
    expect(await activar()).toBe(true);
  });

  it.each([null, new Error('No disponible')])('redirige a acceso si no hay sesión o falla la consulta', async (resultado) => {
    if (resultado instanceof Error) obtenerUsuarioActual.mockRejectedValue(resultado);
    else obtenerUsuarioActual.mockResolvedValue(resultado);
    expect(TestBed.inject(Router).serializeUrl(await activar() as ReturnType<Router['createUrlTree']>)).toBe('/acceso');
  });
});
