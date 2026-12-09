import type {
  MensajeAsistente,
  OpcionLugarMensaje,
} from '../../../../../interfaces/mensaje-asistente';

import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIcon } from '../../../../../shared/ui/ui-icon/ui-icon';
@Component({
  selector: 'app-conversacion-asistente',
  imports: [RouterLink, UiIcon],
  template: `
    <div class="bubble">
      Hola. Puedo ayudarle a planificar viajes en autobús.
      ¿De dónde desea salir y hacia dónde quiere ir?
    </div>

    <div class="suggestions" aria-label="Mensajes sugeridos">
      <button
        type="button"
        (click)="suggestion.emit('Quiero viajar desde San José hasta Cartago')"
      >
        San José a Cartago
      </button>
    </div>

    <div
      class="messages"
      role="log"
      aria-label="Conversación con el asistente"
      aria-live="polite"
      aria-relevant="additions"
    >
      @for (message of messages(); track message.id) {
        <div class="bubble" [class.outgoing]="message.role === 'user'">
          <p>{{ message.text }}</p>

          @if (message.opcionesOrigen?.length) {
            <div class="options">
              <strong>Seleccione el origen:</strong>

              @for (option of message.opcionesOrigen; track option.lat + ',' + option.lon) {
                <button
                  type="button"
                  [class.selected]="seleccionOrigen()?.lat === option.lat && seleccionOrigen()?.lon === option.lon"
                  (click)="selectOrigin.emit(option)"
                >
                  {{ option.nombre }}
                  @if (option.detalle) {
                    <span>{{ option.detalle }}</span>
                  }
                </button>
              }
            </div>
          }

          @if (message.opcionesDestino?.length) {
            <div class="options">
              <strong>Seleccione el destino:</strong>

              @for (option of message.opcionesDestino; track option.lat + ',' + option.lon) {
                <button
                  type="button"
                  [class.selected]="seleccionDestino()?.lat === option.lat && seleccionDestino()?.lon === option.lon"
                  (click)="selectDestination.emit(option)"
                >
                  {{ option.nombre }}
                  @if (option.detalle) {
                    <span>{{ option.detalle }}</span>
                  }
                </button>
              }
            </div>
          }

          @if (message.action) {
            <div class="action">
              <strong><app-ui-icon name="check" /> Acción realizada</strong>
              <p>{{ message.action }}</p>
              <a
                [routerLink]="message.link"
                [queryParams]="message.queryParams"
              >
                Ver resultado
              </a>
            </div>
          }
        </div>
      }
    </div>`,
  styleUrl: './conversacion-asistente.css',
})
export class ConversacionAsistente {
  readonly messages = input.required<MensajeAsistente[]>();
  readonly suggestion = output<string>();
  
  readonly selectOrigin = output<OpcionLugarMensaje>();
  readonly selectDestination = output<OpcionLugarMensaje>();

  readonly seleccionOrigen = input<OpcionLugarMensaje | null>(null);
  readonly seleccionDestino = input<OpcionLugarMensaje | null>(null);
}
