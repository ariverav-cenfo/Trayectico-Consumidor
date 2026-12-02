import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import type { InterpretacionViaje, LugarInterpretado } from '../interfaces/interpretacion-viaje';

export interface SolicitudInterpretacionMensaje {
  mensaje: string;
}

export interface SolicitudInterpretacionSeleccion {
  origen_seleccionado: Omit<LugarInterpretado, 'detalle'>;
  destino_seleccionado: Omit<LugarInterpretado, 'detalle'>;
}

type SolicitudInterpretacion =
  | SolicitudInterpretacionMensaje
  | SolicitudInterpretacionSeleccion;

@Injectable({
  providedIn: 'root',
})
export class InterpretacionViajeService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/viajes/interpretar`;

  interpretar(solicitud: SolicitudInterpretacion): Observable<InterpretacionViaje> {
    return this.http.post<InterpretacionViaje>(this.url, solicitud);
  }
}