// paradas-ruta.ts
import type { ParadaRuta } from '../../../../../interfaces/parada-ruta';
import type { Recorrido } from '../../../../../interfaces/recorrido';
import { Component, input, signal, computed } from '@angular/core';

@Component({
  selector: 'app-paradas-ruta',
  imports: [],
  templateUrl: './paradas-ruta.html',
  styles: ':host { display: block; }',
})
export class ParadasRuta {
  readonly stops = input.required<ParadaRuta[]>();
  protected readonly expanded = signal(false);
  protected readonly visible = computed(() =>
    this.expanded() ? this.stops() : this.stops().slice(0, 4),
  );
}

export interface DatosMapaRecorrido {
  paradas: ParadaRuta[];
  /** Coordenadas normalizadas a [latitud, longitud] para el mapa */
  trazadoLatLng: [number, number][];
}

export function mapearRecorridoParaVista(recorrido?: Recorrido | null): DatosMapaRecorrido {
  if (!recorrido) {
    return { paradas: [], trazadoLatLng: [] };
  }

  const paradas: ParadaRuta[] = (recorrido.paradas ?? []).map((p, index) => ({
    id: index + 1,
    codigo: p.codigo_parada_recorrido,
    name: p.nombre_parada_recorrido,
    lat: p.lat_parada_recorrido,
    lon: p.lon_parada_recorrido,
  }));

  const trazadoLatLng: [number, number][] = (recorrido.geometria?.coordinates ?? []).map(
    ([lon, lat]) => [lat, lon],
  );

  return { paradas, trazadoLatLng };
}