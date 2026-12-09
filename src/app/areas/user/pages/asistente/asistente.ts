import { Router } from '@angular/router';
import { InterpretacionViajeService } from '../../../../services/interpretacion-viaje.service';
import type {
  InterpretacionViaje,
  LugarInterpretado,
} from '../../../../interfaces/interpretacion-viaje';
import type { OpcionLugarMensaje } from '../../../../interfaces/mensaje-asistente';

import type { MensajeAsistente } from '../../../../interfaces/mensaje-asistente';
import { Component, inject, signal } from '@angular/core';
import { EncabezadoAsistente } from '../../components/asistente/encabezado-asistente/encabezado-asistente';
import { NotaAsistente } from '../../components/asistente/nota-asistente/nota-asistente';
import { ConversacionAsistente } from '../../components/asistente/conversacion-asistente/conversacion-asistente';
import { EntradaAsistente } from '../../components/asistente/entrada-asistente/entrada-asistente';
@Component({
  imports: [EncabezadoAsistente, NotaAsistente, ConversacionAsistente, EntradaAsistente],
  selector: 'app-asistente',
  host: { class: 'user-area' },
  styleUrl: './asistente.css',
  templateUrl: './asistente.html',
})
export class Asistente {
  private readonly router = inject(Router);
  private readonly interpretacionService = inject(InterpretacionViajeService);

  protected readonly messages = signal<MensajeAsistente[]>([]);

  protected readonly loading = signal(false);

  private readonly pendingOrigin = signal<LugarInterpretado | null>(null);
  private readonly pendingDestination = signal<LugarInterpretado | null>(null);

  protected send(text: string): void {
    const mensaje = text.trim();

    if (!mensaje || this.loading()) {
      return;
    }

    this.addMessage({
      role: 'user',
      text: mensaje,
    });

    this.pendingOrigin.set(null);
    this.pendingDestination.set(null);

    this.loading.set(true);

    this.interpretacionService.interpretar({ mensaje }).subscribe({
      next: (respuesta) => {
        this.loading.set(false);
        this.procesarRespuesta(respuesta);
      },
      error: () => {
        this.loading.set(false);

        this.addMessage({
          role: 'assistant',
          text: 'No pudimos interpretar su solicitud. Revise su conexión e intente nuevamente.',
        });
      },
    });
  }

  private procesarRespuesta(respuesta: InterpretacionViaje): void {
    if (respuesta.origen && respuesta.destino) {
      this.navegarResultados(respuesta.origen, respuesta.destino);
      return;
    }

    const opcionesOrigen = respuesta.opciones_origen ?? [];
    const opcionesDestino = respuesta.opciones_destino ?? [];

    const tieneOrigen = !!respuesta.origen || opcionesOrigen.length > 0;
    const tieneDestino = !!respuesta.destino || opcionesDestino.length > 0;

    if (!tieneOrigen || !tieneDestino) {
      this.pendingOrigin.set(respuesta.origen);
      this.pendingDestination.set(respuesta.destino);

      this.addMessage({
        role: 'assistant',
        text:
          respuesta.pregunta_aclaracion ??
          'Necesitamos más información para identificar el origen y el destino.',
      });

      return;
    }

    const origen =
      respuesta.origen ??
      (opcionesOrigen.length === 1 ? opcionesOrigen[0] : null);

    const destino =
      respuesta.destino ??
      (opcionesDestino.length === 1 ? opcionesDestino[0] : null);

    this.pendingOrigin.set(origen);
    this.pendingDestination.set(destino);

    const mostrarOrigen =
      !respuesta.origen && opcionesOrigen.length > 1
        ? opcionesOrigen
        : [];

    const mostrarDestino =
      !respuesta.destino && opcionesDestino.length > 1
        ? opcionesDestino
        : [];

    if (mostrarOrigen.length || mostrarDestino.length) {
      this.addMessage({
        role: 'assistant',
        text: 'Seleccione el origen y el destino entre las siguientes opciones.',
        opcionesOrigen: mostrarOrigen,
        opcionesDestino: mostrarDestino,
      });

      return;
    }

    if (origen && destino) {
      this.confirmarSeleccion(origen, destino);
    }
  }

  protected seleccionarOrigen(lugar: OpcionLugarMensaje): void {
    this.pendingOrigin.set(lugar);
    this.confirmarSiCompleto();
  }

  protected seleccionarDestino(lugar: OpcionLugarMensaje): void {
    this.pendingDestination.set(lugar);
    this.confirmarSiCompleto();
  }

  protected esOrigenSeleccionado(lugar: OpcionLugarMensaje): boolean {
    const seleccionado = this.pendingOrigin();

    return seleccionado?.lat === lugar.lat && seleccionado?.lon === lugar.lon;
  }

  protected esDestinoSeleccionado(lugar: OpcionLugarMensaje): boolean {
    const seleccionado = this.pendingDestination();

    return seleccionado?.lat === lugar.lat && seleccionado?.lon === lugar.lon;
  }

  private confirmarSiCompleto(): void {
    const origen = this.pendingOrigin();
    const destino = this.pendingDestination();

    if (origen && destino) {
      this.confirmarSeleccion(origen, destino);
    }
  }

  private confirmarSeleccion(
    origen: LugarInterpretado,
    destino: LugarInterpretado,
  ): void {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);

    this.interpretacionService
      .interpretar({
        origen_seleccionado: {
          nombre: origen.nombre,
          lat: origen.lat,
          lon: origen.lon,
        },
        destino_seleccionado: {
          nombre: destino.nombre,
          lat: destino.lat,
          lon: destino.lon,
        },
      })
      .subscribe({
        next: (respuesta) => {
          this.loading.set(false);
          this.procesarRespuesta(respuesta);
        },
        error: () => {
          this.loading.set(false);

          this.addMessage({
            role: 'assistant',
            text: 'No pudimos confirmar los lugares seleccionados. Intente nuevamente.',
          });
        },
      });
  }

  private navegarResultados(
    origen: LugarInterpretado,
    destino: LugarInterpretado,
  ): void {
    const queryParams = {
      origin: origen.nombre,
      destination: destino.nombre,
      origen_lat: origen.lat,
      origen_lon: origen.lon,
      destino_lat: destino.lat,
      destino_lon: destino.lon,
    };

    this.addMessage({
      role: 'assistant',
      text: 'Encontramos los lugares solicitados.',
      action: `Busqué la ruta de ${origen.nombre} a ${destino.nombre}.`,
      link: '/planificar/resultado',
      queryParams,
    });

    void this.router.navigate(['/planificar/resultado'], {
      queryParams,
    });
  }

  private addMessage(
    message: Omit<MensajeAsistente, 'id'>,
  ): void {
    this.messages.update((messages) => [
      ...messages,
      {
        ...message,
        id: messages.length + 1,
      },
    ]);
  }
}
