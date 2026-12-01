export interface ParadaRuta {
  id: string | number;
  name: string;
  codigo?: string;
  lat?: number;
  lon?: number;
  latitud?: number;
  longitud?: number;
  activa?: boolean;
}

export interface ParadaPayload {
  id: string;
  name: string;
  latitud: number;
  longitud: number;
}

export interface ParadaRecorridoDto {
  codigo_parada_recorrido: string;
  nombre_parada_recorrido: string;
  lat_parada_recorrido: number;
  lon_parada_recorrido: number;
}

export interface GeometriaLineStringDto {
  type: 'LineString';
  /** Coordenadas en formato GeoJSON: [longitud, latitud] */
  coordinates: [number, number][];
}