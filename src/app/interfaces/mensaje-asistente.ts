export type RolMensaje = 'user' | 'assistant';

export interface OpcionLugarMensaje {
  nombre: string;
  detalle: string;
  lat: number;
  lon: number;
}

export interface MensajeAsistente {
  id: number;
  role: RolMensaje;
  text: string;
  action?: string;
  link?: string;

  opcionesOrigen?: OpcionLugarMensaje[];
  opcionesDestino?: OpcionLugarMensaje[];

  seleccionOrigen?: OpcionLugarMensaje | null;
  seleccionDestino?: OpcionLugarMensaje | null;

  queryParams?: Record<string, string | number>;
}

export type RespuestaAsistente = Pick<
  MensajeAsistente,
  | 'text'
  | 'action'
  | 'link'
  | 'opcionesOrigen'
  | 'opcionesDestino'
  | 'seleccionOrigen'
  | 'seleccionDestino'
>;