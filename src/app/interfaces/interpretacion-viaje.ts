export interface LugarInterpretado {
  nombre: string;
  detalle: string;
  lat: number;
  lon: number;
}

export interface InterpretacionViaje {
  origen: LugarInterpretado | null;
  destino: LugarInterpretado | null;
  opciones_origen: LugarInterpretado[];
  opciones_destino: LugarInterpretado[];
  pregunta_aclaracion: string | null;
}