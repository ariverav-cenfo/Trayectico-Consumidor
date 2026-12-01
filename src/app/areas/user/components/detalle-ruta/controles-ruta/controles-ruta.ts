import { Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { ValorControlesRuta } from '../../../../../interfaces/valor-controles-ruta';
import type { SentidoRecorrido } from '../../../../../interfaces/recorrido';
import type { Ruta, RutaConRamales } from '../../../../../interfaces/ruta';

@Component({
  selector: 'app-controles-ruta',
  imports: [FormsModule],
  templateUrl: './controles-ruta.html',
  styles: ':host { display: block; }',
})
export class ControlesRuta {
  readonly route = input<Ruta | RutaConRamales>();

  readonly controls = input<ValorControlesRuta>({
    ramal: '',
    sentidoRecorrido: '1-2',
  });

  readonly controlsChange = output<ValorControlesRuta>();

  protected readonly ramales = computed(
    () => (this.route() as RutaConRamales | undefined)?.ramales ?? [],
  );

  protected readonly ramal = signal('');
  protected readonly sentidoRecorrido = signal<SentidoRecorrido>('1-2');

  constructor() {
    effect(() => {
      const ctrl = this.controls();
      const rawPrimerRamal = this.ramales()[0]?.codigo_ramal;
      const primerRamal = rawPrimerRamal != null ? String(rawPrimerRamal) : '';
      const ramalActivo = ctrl.ramal ? String(ctrl.ramal) : primerRamal;

      this.ramal.set(ramalActivo);
      this.sentidoRecorrido.set(ctrl.sentidoRecorrido);
    });
  }

  protected onRamalChange(valor: string): void {
    this.ramal.set(valor);
    this.emit();
  }

  protected onSentidoChange(valor: SentidoRecorrido): void {
    this.sentidoRecorrido.set(valor);
    this.emit();
  }

  protected emit(): void {
    this.controlsChange.emit({
      ramal: this.ramal(),
      sentidoRecorrido: this.sentidoRecorrido(),
    });
  }
}