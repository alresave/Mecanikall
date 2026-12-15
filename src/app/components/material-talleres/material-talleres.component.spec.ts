import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { MaterialTalleresComponent } from './material-talleres.component';

describe('MaterialTalleresComponent', () => {
  it('ofrece el folleto, la guía y las preguntas frecuentes', async () => {
    await TestBed.configureTestingModule({ imports: [MaterialTalleresComponent] }).compileComponents();
    const fixture = TestBed.createComponent(MaterialTalleresComponent);
    fixture.detectChanges();
    const enlaces = Array.from(fixture.nativeElement.querySelectorAll('a')) as HTMLAnchorElement[];
    expect(enlaces.map(enlace => enlace.getAttribute('href'))).toEqual([
      '/assets/material-talleres/01-Folleto-promocional-talleres.pdf',
      '/assets/material-talleres/02-Guia-incorporacion-y-uso.pdf',
      '/assets/material-talleres/03-Preguntas-frecuentes-talleres.pdf',
    ]);
  });
});
