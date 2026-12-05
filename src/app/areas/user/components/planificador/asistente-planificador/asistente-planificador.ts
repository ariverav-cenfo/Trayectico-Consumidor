import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { BusquedaReciente } from '../../../../../interfaces/busqueda-reciente';
import type { InterpretacionViaje, LugarInterpretado } from '../../../../../interfaces/interpretacion-viaje';
import { InterpretacionViajeService } from '../../../../../services/interpretacion-viaje.service';

@Component({
  selector: 'app-asistente-planificador',
  imports: [FormsModule],
  templateUrl: './asistente-planificador.html',
  styleUrl: './asistente-planificador.css',
})
export class AsistentePlanificador {
  private readonly interpretacionService = inject(InterpretacionViajeService);

  readonly search = output<BusquedaReciente>();

  protected readonly mensaje = signal('');
  protected readonly cargando = signal(false);
  protected readonly pregunta = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly opcionesOrigen = signal<LugarInterpretado[]>([]);
  protected readonly opcionesDestino = signal<LugarInterpretado[]>([]);

  protected readonly origenSeleccionado = signal<LugarInterpretado | null>(null);
  protected readonly destinoSeleccionado = signal<LugarInterpretado | null>(null);

  /** Envía el mensaje inicial del usuario al backend. */
  protected interpretar(): void {
    const texto = this.mensaje().trim();

    if (!texto || this.cargando()) {
      return;
    }

    this.limpiarEstado();
    this.cargando.set(true);

    this.interpretacionService.interpretar({ mensaje: texto }).subscribe({
      next: (respuesta) => {
        this.cargando.set(false);
        this.procesarRespuesta(respuesta);
      },
      error: () => {
        this.cargando.set(false);
        this.error.set(
          'No pudimos interpretar su solicitud. Revise su conexión e intente de nuevo.',
        );
      },
    });
  }

  /** Guarda la opción de origen elegida y comprueba si ya puede confirmar el viaje. */
  protected seleccionarOrigen(lugar: LugarInterpretado): void {
    this.origenSeleccionado.set(lugar);
    this.enviarSeleccionSiCompleta();
  }

  /** Guarda la opción de destino elegida y comprueba si ya puede confirmar el viaje. */
  protected seleccionarDestino(lugar: LugarInterpretado): void {
    this.destinoSeleccionado.set(lugar);
    this.enviarSeleccionSiCompleta();
  }

  /**
   * Procesa la respuesta del backend.
   * Si ambos lugares vienen resueltos, continúa directamente.
   * Si hay opciones, selecciona automáticamente las coincidencias únicas.
   */
  
private procesarRespuesta(respuesta: InterpretacionViaje): void {
  // Escenario 1: ambos lugares fueron identificados directamente.
  if (respuesta.origen && respuesta.destino) {
    this.emitirBusqueda(respuesta.origen, respuesta.destino);
    return;
  }

  const opcionesOrigen = respuesta.opciones_origen ?? [];
  const opcionesDestino = respuesta.opciones_destino ?? [];

  // Cada lugar debe tener al menos una coincidencia o estar resuelto.
  const tieneOrigen = !!respuesta.origen || opcionesOrigen.length > 0;
  const tieneDestino = !!respuesta.destino || opcionesDestino.length > 0;

  // Si falta alguno, mostramos únicamente la aclaración del backend.
  if (!tieneOrigen || !tieneDestino) {
    this.opcionesOrigen.set([]);
    this.opcionesDestino.set([]);
    this.origenSeleccionado.set(null);
    this.destinoSeleccionado.set(null);
    this.pregunta.set(
      respuesta.pregunta_aclaracion ??
        'Necesitamos más información para identificar el origen y el destino.',
    );
    return;
  }

  // Una sola coincidencia se selecciona automáticamente.
  const origen =
    respuesta.origen ??
    (opcionesOrigen.length === 1 ? opcionesOrigen[0] : null);

  const destino =
    respuesta.destino ??
    (opcionesDestino.length === 1 ? opcionesDestino[0] : null);

  this.origenSeleccionado.set(origen);
  this.destinoSeleccionado.set(destino);

  // Solo mostramos las listas que tienen varias coincidencias.
  this.opcionesOrigen.set(
    !respuesta.origen && opcionesOrigen.length > 1 ? opcionesOrigen : [],
  );

  this.opcionesDestino.set(
    !respuesta.destino && opcionesDestino.length > 1 ? opcionesDestino : [],
  );

  const hayOpciones =
    this.opcionesOrigen().length > 0 || this.opcionesDestino().length > 0;

  // Mensaje propio del frontend cuando hay opciones para seleccionar.
  this.pregunta.set(
    hayOpciones
      ? 'Seleccione el origen y el destino entre las siguientes opciones, o realice una búsqueda nueva.'
      : null,
  );

  // Si ambos lugares quedaron resueltos, enviamos la selección al backend.
  this.enviarSeleccionSiCompleta();
}

  /** Envía los dos lugares seleccionados para que el backend confirme la interpretación. */
  private enviarSeleccionSiCompleta(): void {
    const origen = this.origenSeleccionado();
    const destino = this.destinoSeleccionado();

    if (!origen || !destino || this.cargando()) {
      return;
    }

    this.cargando.set(true);
    this.pregunta.set(null);
    this.error.set(null);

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
          this.cargando.set(false);
          this.procesarRespuesta(respuesta);
        },
        error: () => {
          this.cargando.set(false);
          this.error.set(
            'No pudimos confirmar los lugares seleccionados. Intente nuevamente.',
          );
        },
      });
  }

  /** Emite la búsqueda al Planificador para reutilizar el formulario y sus validaciones. */
  private emitirBusqueda(origen: LugarInterpretado, destino: LugarInterpretado): void {
    this.limpiarEstado();

    this.search.emit({
      origin: origen.nombre,
      destination: destino.nombre,
      coordenadas: {
        origen: {
          lat: origen.lat,
          lon: origen.lon,
        },
        destino: {
          lat: destino.lat,
          lon: destino.lon,
        },
      },
    });
  }

  /** Limpia las opciones y selecciones de una interpretación anterior. */
  private limpiarEstado(): void {
    this.pregunta.set(null);
    this.error.set(null);
    this.opcionesOrigen.set([]);
    this.opcionesDestino.set([]);
    this.origenSeleccionado.set(null);
    this.destinoSeleccionado.set(null);
  }
}