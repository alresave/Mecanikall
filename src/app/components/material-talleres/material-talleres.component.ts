import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-material-talleres',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="material-talleres" class="mt-6 rounded-2xl border border-slate-700 bg-slate-800 p-5">
      <h2 id="material-talleres" class="text-lg font-bold text-slate-100">Conoce Mecanikall para talleres</h2>
      <p class="mt-2 text-sm text-slate-400">Consulta y comparte estos materiales para conocer el servicio y sus pasos de incorporación.</p>
      <ul class="mt-4 space-y-3 text-sm">
        <li><a class="text-cyan-200 underline hover:text-cyan-100" href="/assets/material-talleres/01-Folleto-promocional-talleres.pdf" target="_blank" rel="noopener noreferrer">Folleto para talleres (PDF)</a></li>
        <li><a class="text-cyan-200 underline hover:text-cyan-100" href="/assets/material-talleres/02-Guia-incorporacion-y-uso.pdf" target="_blank" rel="noopener noreferrer">Guía de incorporación y uso (PDF)</a></li>
        <li><a class="text-cyan-200 underline hover:text-cyan-100" href="/assets/material-talleres/03-Preguntas-frecuentes-talleres.pdf" target="_blank" rel="noopener noreferrer">Preguntas frecuentes (PDF)</a></li>
      </ul>
    </section>
  `,
})
export class MaterialTalleresComponent {}
