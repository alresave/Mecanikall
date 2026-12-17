import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AppComponent } from './app.component';

describe('actualización de la aplicación', () => {
  it('avisa cuando la nueva versión está lista sin recargar automáticamente', () => {
    const eventos = new Subject<VersionEvent>();
    const checkForUpdate = vi.fn().mockResolvedValue(false);
    TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([]), { provide: SwUpdate, useValue: { isEnabled: true, versionUpdates: eventos, checkForUpdate } }],
    });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Hay una versión nueva');
    eventos.next({ type: 'VERSION_READY', currentVersion: { hash: 'anterior' }, latestVersion: { hash: 'nueva' } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Guarda o termina lo que estés haciendo');
    expect(fixture.nativeElement.querySelector('button')?.textContent).toContain('Actualizar aplicación');
    fixture.destroy();
  });

  it('funciona sin service worker activo', () => {
    TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideRouter([]), { provide: SwUpdate, useValue: { isEnabled: false } }] });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
