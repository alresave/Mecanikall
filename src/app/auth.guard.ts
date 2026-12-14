import { inject, Injector } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const tallerGuard: CanActivateFn = async () => {
  const injector = inject(Injector);
  const router = inject(Router);
  try {
    const { SupabaseService } = await import('./services/supabase.service');
    const supabase = injector.get(SupabaseService);
    return (await supabase.obtenerUsuarioActual()) ? true : router.createUrlTree(['/acceso']);
  } catch {
    return router.createUrlTree(['/acceso']);
  }
};
