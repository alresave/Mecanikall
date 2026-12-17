import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actualizacionDisponible()) {
      <aside role="status" class="border-b border-amber-400/40 bg-slate-900 px-5 py-4 text-slate-100">
        <div class="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
          <p class="text-sm">Hay una versión nueva de Mecanikall. Guarda o termina lo que estés haciendo antes de actualizar.</p>
          <button type="button" class="rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-slate-950" (click)="actualizar()">Actualizar aplicación</button>
        </div>
      </aside>
    }
    <router-outlet />
  `,
})
export class AppComponent {
  private readonly updates = inject(SwUpdate, { optional: true });
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  readonly actualizacionDisponible = signal(false);

  constructor() {
    if (!this.updates?.isEnabled) return;
    this.updates.versionUpdates.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
      if (event.type === 'VERSION_READY') this.actualizacionDisponible.set(true);
    });
    const verificar = () => {
      if (this.document.visibilityState === 'visible') void this.updates?.checkForUpdate().catch(() => {});
    };
    this.document.addEventListener('visibilitychange', verificar);
    const intervalo = setInterval(verificar, 30 * 60 * 1000);
    this.destroyRef.onDestroy(() => {
      clearInterval(intervalo);
      this.document.removeEventListener('visibilitychange', verificar);
    });
    verificar();
  }

  actualizar(): void { this.document.defaultView?.location.reload(); }
}
