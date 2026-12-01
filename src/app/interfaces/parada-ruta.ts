export interface ParadaRuta {
  id: string | number;
  name: string;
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
