import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { CalculoViajeService } from '../../../../services/calculo-viaje.service';
import type { OpcionesViajeResponseDTO, ViajeRequestDTO } from '../../../../interfaces/api-calculo-viaje';
import type { TripStepData } from '../../../../interfaces/trip-option';
import { Resultados } from '../../components/resultado-planificador/resultados/resultados';
import {
  MapaResultado,
  type MarcadorMapa,
  type TramoMapa,
} from '../../components/resultado-planificador/mapa-resultado/mapa-resultado';
import { PasoAPaso } from '../../components/resultado-planificador/paso-a-paso/paso-a-paso';
import { Tarifa } from '../../components/resultado-planificador/tarifa/tarifa';
import { EnlaceDetalleRuta } from '../../components/resultado-planificador/enlace-detalle-ruta/enlace-detalle-ruta';
import { GuardarViajeRequest, HistorialViajesService } from '../../../../services/historial-viajes.service';
import { AiMessage } from '../../../../shared/ui/ai-message/ai-message';
import { RutaService } from '../../../../services/ruta.service';
import { forkJoin, map } from 'rxjs';
import { SesionService } from '../../../../services/sesion.service';

const PARAMS_BUSQUEDA = [
  'origin',
  'destination',
  'origen_lat',
  'origen_lon',
  'destino_lon',
  'destino_lat',
] as const;

const COLONES = new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC' });

@Component({
  imports: [RouterLink, Resultados, MapaResultado, PasoAPaso, Tarifa, EnlaceDetalleRuta, AiMessage],
  selector: 'app-resultado-planificador',
  styleUrl: './resultado-planificador.css',
  templateUrl: './resultado-planificador.html',
})
export class ResultadoPlanificador {
  private readonly route = inject(ActivatedRoute);
  private readonly history = inject(HistorialViajesService);
  private readonly calculoViajeService = inject(CalculoViajeService);
  private readonly rutaService = inject(RutaService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  protected readonly options = signal<OpcionesViajeResponseDTO[]>([]);
  protected readonly selected = signal<OpcionesViajeResponseDTO | null>(null);
  protected readonly cargando = signal<boolean>(false);
  protected readonly error = signal<string | null>(null);
  protected readonly rutaDesactivada = signal(false);
  protected readonly recalculando = signal(false);
  private validacionTimer?: ReturnType<typeof setInterval>;
  private validacionSecuencia = 0;
  /** Última búsqueda enviada; se reusa en "Reintentar". Es null si faltan coordenadas. */
  private solicitud: ViajeRequestDTO | null = null;
  private readonly sesion = inject(SesionService);
  private savedTripId: string | null = null;

  protected readonly paramsCambiarBusqueda = computed(() => {
    const params = this.params();
    return Object.fromEntries(PARAMS_BUSQUEDA.map((nombre) => [nombre, params.get(nombre)]));
  });

  /** Valida que la opción seleccionada exista dentro de los resultados actuales. */
  protected readonly opcionActiva = computed(() => {
    const sel = this.selected();
    const opts = this.options();
    if (!sel || opts.length === 0) return null;
    return opts.find((o) => o.id === sel.id) ?? null;
  });

  /** Tramos diferenciados entre autobús (línea continua) y caminata (línea discontinua). */
  protected readonly tramosSeleccion = computed<TramoMapa[]>(() => {
    const opt = this.opcionActiva();
    if (!opt) return [];

    return opt.tramos
      .filter((t) => (t.geometria?.coordinates?.length ?? 0) >= 2)
      .map((t) => ({
        tipo: t.tipo === 'bus' ? 'bus' : 'a_pie',
        coordenadas: t.geometria!.coordinates,
      }));
  });

  /** Marcadores de origen, destino, abordaje y bajada para la opción seleccionada. */
  protected readonly marcadoresSeleccion = computed<MarcadorMapa[]>(() => {
    const opt = this.opcionActiva();
    if (!opt) return [];

    const marcadores: MarcadorMapa[] = [];
    const query = this.params();

    const leerCoord = (nombre: string) => {
      const valor = query.get(nombre);
      return valor === null || valor.trim() === '' ? NaN : Number(valor);
    };

    const origenLat = leerCoord('origen_lat');
    const origenLon = leerCoord('origen_lon');
    const destinoLat = leerCoord('destino_lat');
    const destinoLon = leerCoord('destino_lon');

    const nombreOrigen = query.get('origin')?.trim() || 'Origen';
    const nombreDestino = query.get('destination')?.trim() || 'Destino';

    if (Number.isFinite(origenLon) && Number.isFinite(origenLat)) {
      marcadores.push({
        nombre: `Origen: ${nombreOrigen}`,
        coordenada: [origenLon, origenLat],
        tipo: 'origen',
      });
    }

    for (const tramo of opt.tramos) {
      if (tramo.tipo !== 'bus') continue;

      const coords = tramo.geometria?.coordinates ?? [];
      const etiquetaRuta = tramo.codigo_ruta
        ? `ruta ${tramo.codigo_ruta}`
        : (tramo.nombre_ruta ?? 'autobús');

      const coordAbordaje: [number, number] | undefined =
        tramo.parada_abordaje &&
          Number.isFinite(tramo.parada_abordaje.lon) &&
          Number.isFinite(tramo.parada_abordaje.lat)
          ? [tramo.parada_abordaje.lon, tramo.parada_abordaje.lat]
          : coords[0];

      if (coordAbordaje) {
        const nombreParada = tramo.parada_abordaje?.nombre_parada;
        marcadores.push({
          nombre: nombreParada
            ? `Abordaje: ${nombreParada} (${etiquetaRuta})`
            : `Abordaje (${etiquetaRuta})`,
          coordenada: coordAbordaje,
          tipo: 'abordaje',
        });
      }

      const coordDescenso: [number, number] | undefined =
        tramo.parada_descenso &&
          Number.isFinite(tramo.parada_descenso.lon) &&
          Number.isFinite(tramo.parada_descenso.lat)
          ? [tramo.parada_descenso.lon, tramo.parada_descenso.lat]
          : coords.length > 1
            ? coords[coords.length - 1]
            : undefined;

      if (coordDescenso) {
        const nombreParada = tramo.parada_descenso?.nombre_parada;
        marcadores.push({
          nombre: nombreParada
            ? `Bajada: ${nombreParada} (${etiquetaRuta})`
            : `Bajada (${etiquetaRuta})`,
          coordenada: coordDescenso,
          tipo: 'bajada',
        });
      }
    }

    if (Number.isFinite(destinoLon) && Number.isFinite(destinoLat)) {
      marcadores.push({
        nombre: `Destino: ${nombreDestino}`,
        coordenada: [destinoLon, destinoLat],
        tipo: 'destino',
      });
    }

    return marcadores;
  });

  /** Pasos en texto para mostrar como respaldo si el mapa falla o no hay conexión. */
  protected readonly pasosRespaldoSeleccion = computed<TripStepData[]>(() => {
    const opt = this.opcionActiva();
    if (!opt) return [];

    return opt.tramos.map((tramo) => {
      const distancia = `${Math.round(tramo.distancia_metros)} m`;
      if (tramo.tipo === 'bus') {
        const title = tramo.codigo_ruta
          ? `Autobús ${tramo.codigo_ruta}${tramo.nombre_ramal ? ` (${tramo.nombre_ramal})` : ''}`
          : 'Autobús';
        const detalleParadas =
          tramo.parada_abordaje && tramo.parada_descenso
            ? `De ${tramo.parada_abordaje.nombre_parada} a ${tramo.parada_descenso.nombre_parada}`
            : (tramo.nombre_ruta ?? '');
        const description = detalleParadas ? `${detalleParadas} (${distancia})` : distancia;
        return { title, description };
      }
      return {
        title: 'Caminar',
        description: `Tramo a pie (${distancia})`,
      };
    });
  });

  protected readonly tarifaSeleccion = computed(() => {
    const costo = this.opcionActiva()?.costo_total;
    return costo !== null && costo !== undefined ? COLONES.format(costo) : 'Tarifa no disponible';
  });

  protected readonly notaTarifa = computed(() => {
    const busTramos = this.opcionActiva()?.tramos.filter((t) => t.tipo === 'bus') ?? [];
    if (busTramos.some((t) => t.tarifa === null || t.tarifa === undefined)) {
      return 'Al menos un tramo no tiene tarifa registrada en ARESEP, así que no se muestra un total.';
    }
    if (busTramos.some((t) => t.tarifa_exacta === false)) {
      return 'Incluye la tarifa de viaje completo de al menos un ramal; puede pagar menos según dónde suba y baje.';
    }
    return '';
  });

  protected readonly MetodoSeleccion = computed(() => {
    const busTramos = this.opcionActiva()?.tramos.filter((t) => t.tipo === 'bus') ?? [];
    if (busTramos.length === 0) return 'No aplica';
    if (busTramos.every((t) => t.acepta_pago_electronico === true)) return 'Acepta pago electrónico';
    if (busTramos.some((t) => t.acepta_pago_electronico === false)) return 'Solo efectivo en al menos un tramo';
    return 'Información de pago no disponible';
  });

  protected readonly IdRutaPrimaria = computed(() => {
    const firstBus = this.opcionActiva()?.tramos.find((t) => t.tipo === 'bus');
    return firstBus?.codigo_ruta ?? '';
  });

  constructor() {
    const query = this.route.snapshot.queryParamMap;

    const leerCoord = (nombre: string) => {
      const valor = query.get(nombre);
      return valor === null || valor.trim() === '' ? NaN : Number(valor);
    };

    const origenLat = leerCoord('origen_lat');
    const origenLon = leerCoord('origen_lon');
    const destinoLat = leerCoord('destino_lat');
    const destinoLon = leerCoord('destino_lon');

    if (
      Number.isFinite(origenLat) &&
      Number.isFinite(origenLon) &&
      Number.isFinite(destinoLon) &&
      Number.isFinite(destinoLat)
    ) {
      this.solicitud = {
        origen: { lat: origenLat, lon: origenLon },
        destino: { lon: destinoLon, lat: destinoLat },
      };
      this.buscar();
    } else {
      this.error.set('Faltan las coordenadas de origen o destino.');
    }
    this.destroyRef.onDestroy(this.limpiarValidacion);
  }

  protected puedeReintentar(): boolean {
    return this.solicitud !== null;
  }

  protected buscar() {
    if (!this.solicitud) return;

    const query = this.route.snapshot.queryParamMap;
    this.error.set(null);
    this.cargando.set(true);

    this.calculoViajeService.buscarViaje(this.solicitud).subscribe({
      next: (res) => {
        const opciones: OpcionesViajeResponseDTO[] = res.opciones.map((op, index) => ({
          ...op,
          id: `opcion-${index}`,
        }));

        this.options.set(opciones);

        const preselectedId = query.get('option');
        const initial =
          opciones.find((opcion) => opcion.id === preselectedId) ??
          opciones[0] ??
          null;

        this.selected.set(initial);
        this.rutaDesactivada.set(false);
        this.validarDisponibilidad(initial);
        this.cargando.set(false);

        const existingTripId = query.get('tripId');
        const origin = query.get('origin') ?? '';
        const destination = query.get('destination') ?? '';

        if (existingTripId) {
          this.savedTripId = existingTripId;
        } else if (
          !this.savedTripId &&
          initial &&
          this.sesion.activa() &&
          origin &&
          destination &&
          this.solicitud
        ) {
          const payload = this.construirPayloadHistorial(
            origin,
            destination,
            this.solicitud.origen.lat,
            this.solicitud.origen.lon,
            this.solicitud.destino.lat,
            this.solicitud.destino.lon,
            initial,
          );

          this.history.guardar(payload).subscribe({
            next: (guardado) => {
              this.savedTripId = guardado.id;
            },
          });
        }

        this.validacionTimer ??= setInterval(() => {
          this.validarDisponibilidad(this.selected());
        }, 30_000);
      },
      error: (err) => {
        this.error.set(err.error?.mensaje ?? 'No se pudieron calcular las rutas.');
        this.cargando.set(false);
      },
    });
  }

  private construirPayloadHistorial(
    origin: string,
    destination: string,
    origenLat: number,
    origenLon: number,
    destinoLat: number,
    destinoLon: number,
    opcion: OpcionesViajeResponseDTO,
  ): GuardarViajeRequest {
    const rutas = opcion.tramos
      .filter((tramo) => tramo.tipo === 'bus' && tramo.codigo_ruta)
      .map((tramo) => tramo.codigo_ruta);

    const summary = rutas.length > 0
      ? `Ruta ${rutas.join(' → ')}`
      : 'Caminata directa';

    const price =
      opcion.costo_total !== null && opcion.costo_total !== undefined
        ? `₡${opcion.costo_total.toFixed(2)}`
        : null;

    return {
      origin,
      destination,
      origenLat,
      origenLon,
      destinoLat,
      destinoLon,
      option: opcion.transbordos > 0 ? 'transfer' : 'direct',
      summary,
      price,
    };
  }

  protected choose(option: OpcionesViajeResponseDTO) {
    this.selected.set(option);
    this.rutaDesactivada.set(false);
    this.validarDisponibilidad(option);

    if (this.savedTripId && this.sesion.activa()) {
      const rutas = option.tramos
        .filter((tramo) => tramo.tipo === 'bus' && tramo.codigo_ruta)
        .map((tramo) => tramo.codigo_ruta);

      const summary = rutas.length > 0
        ? `Ruta ${rutas.join(' → ')}`
        : 'Caminata directa';

      const price =
        option.costo_total !== null && option.costo_total !== undefined
          ? `₡${option.costo_total.toFixed(2)}`
          : null;

      this.history.actualizarOpcion(
        this.savedTripId,
        option.transbordos > 0 ? 'transfer' : 'direct',
        summary,
        price,
      );
    }
  }

  protected recalcular(): void {
    const params = this.params();

    const leer = (nombre: string) => {
      const value = params.get(nombre);
      return value === null || value.trim() === '' ? NaN : Number(value);
    };

    const origenLat = leer('origen_lat');
    const origenLon = leer('origen_lon');
    const destinoLat = leer('destino_lat');
    const destinoLon = leer('destino_lon');

    if (![origenLat, origenLon, destinoLat, destinoLon].every(Number.isFinite)) {
      return;
    }

    this.recalculando.set(true);
    this.error.set(null);
    this.rutaDesactivada.set(false);

    this.calculoViajeService.buscarViaje({
      origen: { lat: origenLat, lon: origenLon },
      destino: { lat: destinoLat, lon: destinoLon },
    }).subscribe({
      next: (res) => {
        const opciones = res.opciones.map((opcion, index) => ({
          ...opcion,
          id: `opcion-${index}`,
        }));

        this.options.set(opciones);
        this.selected.set(opciones[0] ?? null);
        this.validarDisponibilidad(opciones[0] ?? null);
        this.recalculando.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.mensaje ?? 'No se pudieron recalcular las rutas.');
        this.recalculando.set(false);
      },
    });
  }

  private validarDisponibilidad(option: OpcionesViajeResponseDTO | null): void {
    const secuencia = ++this.validacionSecuencia;

    if (!option) return;

    const recorridos = new Map<string, string>();

    for (const tramo of option.tramos) {
      if (tramo.tipo === 'bus' && tramo.codigo_ruta && tramo.codigo_recorrido) {
        recorridos.set(
          `${tramo.codigo_ruta}:${tramo.codigo_recorrido}`,
          tramo.codigo_ruta,
        );
      }
    }

    if (recorridos.size === 0) return;

    const checks = [...recorridos.entries()].map(([key, codigoRuta]) => {
      const codigoRecorrido = key.slice(codigoRuta.length + 1);

      return this.rutaService.obtenerRuta(codigoRuta).pipe(
        map((ruta) =>
          ruta?.ramales.some((ramal) =>
            ramal.recorridos.some(
              (recorrido) =>
                recorrido.codigo_recorrido === codigoRecorrido &&
                recorrido.activo,
            ),
          ) ?? false,
        ),
      );
    });

    forkJoin(checks).subscribe({
      next: (estados) => {
        if (
          secuencia === this.validacionSecuencia &&
          this.selected()?.id === option.id
        ) {
          this.rutaDesactivada.set(estados.some((activo) => !activo));
        }
      },
      error: () => undefined,
    });
  }

  private readonly limpiarValidacion = (): void => {
    if (this.validacionTimer) {
      clearInterval(this.validacionTimer);
    }
  };
}
