import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { CalculoViajeService } from '../../../../services/calculo-viaje.service';
import type { OpcionesViajeResponseDTO } from '../../../../interfaces/api-calculo-viaje';
import { Resultados } from '../../components/resultado-planificador/resultados/resultados';
import { MapaResultado } from '../../components/resultado-planificador/mapa-resultado/mapa-resultado';
import { PasoAPaso } from '../../components/resultado-planificador/paso-a-paso/paso-a-paso';
import { Tarifa } from '../../components/resultado-planificador/tarifa/tarifa';
import { EnlaceDetalleRuta } from '../../components/resultado-planificador/enlace-detalle-ruta/enlace-detalle-ruta';
import { GuardarViajeRequest, HistorialViajesService } from '../../../../services/historial-viajes.service';
import { AiMessage } from '../../../../shared/ui/ai-message/ai-message';
import { SesionService } from '../../../../services/sesion.service';

const PARAMS_BUSQUEDA = [
  'origin',
  'destination',
  'origen_lat',
  'origen_lon',
  'destino_lon',
  'destino_lat',
] as const;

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

  protected readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  protected readonly options = signal<OpcionesViajeResponseDTO[]>([]);
  protected readonly selected = signal<OpcionesViajeResponseDTO | null>(null);
  protected readonly cargando = signal<boolean>(false);
  protected readonly error = signal<string | null>(null);
  private readonly sesion = inject(SesionService);
  private savedTripId: string | null = null;

  protected readonly paramsCambiarBusqueda = computed(() => {
    const params = this.params();
    return Object.fromEntries(PARAMS_BUSQUEDA.map((nombre) => [nombre, params.get(nombre)]));
  });

  protected readonly PuntosSeleccion = computed(() => {
    const opt = this.selected();
    if (!opt) return '';
    return opt.tramos
      .flatMap((t) => (t.geometria?.coordinates ?? []).map(([lon, lat]) => `${lon},${lat}`))
      .join(' ');
  });

  protected readonly tarifaSeleccion = computed(() => {
    const costo = this.selected()?.costo_total;
    return costo !== null && costo !== undefined ? `₡${costo.toFixed(2)}` : 'Tarifa no disponible';
  });

  protected readonly MetodoSeleccion = computed(() => {
    const busTramos = this.selected()?.tramos.filter((t) => t.tipo === 'bus') ?? [];
    if (busTramos.length === 0) return 'No aplica';
    if (busTramos.every((t) => t.acepta_pago_electronico === true)) return 'Acepta pago electrónico';
    if (busTramos.some((t) => t.acepta_pago_electronico === false)) return 'Solo efectivo en al menos un tramo';
    return 'Información de pago no disponible';
  });

  protected readonly IdRutaPrimaria = computed(() => {
    const firstBus = this.selected()?.tramos.find((t) => t.tipo === 'bus');
    return firstBus?.codigo_ruta ?? '';
  });

  constructor() {
    const snapshot = this.route.snapshot.queryParamMap;

    const leer = (nombre: string) => {
    const valor = snapshot.get(nombre);
    return valor === null || valor.trim() === '' ? NaN : Number(valor);
  };

    const origenLat = leer('origen_lat');
    const origenLon = leer('origen_lon');
    const destinoLon = leer('destino_lon');
    const destinoLat = leer('destino_lat');
    
    

    if (Number.isFinite(origenLat) && Number.isFinite(origenLon) &&
        Number.isFinite(destinoLon) && Number.isFinite(destinoLat)) {
      this.cargando.set(true);
      this.calculoViajeService
        .buscarViaje({
          origen: { lat: origenLat, lon: origenLon },
          destino: { lon: destinoLon, lat: destinoLat },
        })
        .subscribe({
          next:(res) => {
            const withIds: OpcionesViajeResponseDTO[] = res.opciones.map((op, idx) =>({
              ...op,
              id:`opcion-${idx}`,
            }));
            this.options.set(withIds);

            const preselectedId = snapshot.get('option');
            const initial = withIds.find((o) => o.id === preselectedId) ?? withIds[0] ?? null;
            this.selected.set(initial);
            this.cargando.set(false);

            const existingTripId = snapshot.get('tripId');
            const origin = snapshot.get('origin') ?? '';
            const destination = snapshot.get('destination') ?? '';

            if(existingTripId){
              this.savedTripId = existingTripId;
            } else if(initial && this.sesion.activa() && origin && destination){
              const payload = this.construirPayloadHistorial(
                origin,
                destination,
                origenLat,
                origenLon,
                destinoLat,
                destinoLon,
                initial,
              );
              this.history.guardar(payload).subscribe({
                next: (guardado) =>{
                  this.savedTripId = guardado.id;
                },
              });
            }
          },
          error: (err) => {
            this.error.set(err.error?.mensaje ?? 'No se pudieron calcular las rutas.');
            this.cargando.set(false);
          },
        });
        } else {
          this.error.set('Faltan las coordenadas de origen o destino.');
    }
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
    .filter((t) => t.tipo === 'bus' && t.codigo_ruta)
    .map((t) => t.codigo_ruta);

  const summary = rutas.length > 0 ? `Ruta ${rutas.join(' → ')}` : 'Caminata directa';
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
  if (this.savedTripId && this.sesion.activa()) {
    const rutas = option.tramos
      .filter((t) => t.tipo === 'bus' && t.codigo_ruta)
      .map((t) => t.codigo_ruta);
    const summary = rutas.length > 0 ? `Ruta ${rutas.join(' → ')}` : 'Caminata directa';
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


}