import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { ValorControlesRuta } from '../../../../../interfaces/valor-controles-ruta';
import type { SentidoRecorrido } from '../../../../../interfaces/recorrido';
import type { Ruta } from '../../../../../interfaces/ruta';

@Component({
  selector: 'app-controles-ruta',
  imports: [FormsModule],
  templateUrl: './controles-ruta.html',
  styles: ':host { display: block; }',
})
export class ControlesRuta {
  readonly route = input<Ruta>();

  readonly controlsChange = output<ValorControlesRuta>();

  protected ramal = '';
  protected sentidoRecorrido: SentidoRecorrido = '1-2';

  protected emit() {
    this.controlsChange.emit({
      ramal: this.ramal,
      sentidoRecorrido: this.sentidoRecorrido,
    });
  }
}