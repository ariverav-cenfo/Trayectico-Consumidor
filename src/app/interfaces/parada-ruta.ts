export interface ParadaRuta {
  id: number;
  name: string;
  codigo?: string;
  lat?: number;
  lon?: number;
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