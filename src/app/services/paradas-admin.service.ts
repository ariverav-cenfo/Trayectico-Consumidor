import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import type { ParadaPayload, ParadaRuta } from '../interfaces/parada-ruta';

export interface ResultadoValidacionCtp {
  valida: boolean;
  mensaje?: string;
}

/** Operaciones administrativas de paradas. La validación oficial se delega al backend. */
@Injectable({ providedIn: 'root' })
export class ParadasAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/admin/paradas`;

  listar(): Observable<ParadaRuta[]> {
    return this.http.get<ParadaRuta[]>(this.baseUrl).pipe(catchError(this.handleError));
  }

  obtener(id: string): Observable<ParadaRuta> {
    return this.http
      .get<ParadaRuta>(`${this.baseUrl}/${encodeURIComponent(id)}`)
      .pipe(catchError(this.handleError));
  }

  validarContraCtp(parada: ParadaPayload): Observable<ResultadoValidacionCtp> {
    return this.http
      .post<ResultadoValidacionCtp>(`${this.baseUrl}/validar-ctp`, parada)
      .pipe(catchError(this.handleError));
  }

  crear(parada: ParadaPayload): Observable<ParadaRuta> {
    return this.http.post<ParadaRuta>(this.baseUrl, parada).pipe(catchError(this.handleError));
  }

  actualizar(id: string, parada: ParadaPayload): Observable<ParadaRuta> {
    return this.http
      .put<ParadaRuta>(`${this.baseUrl}/${encodeURIComponent(id)}`, parada)
      .pipe(catchError(this.handleError));
  }

  desactivar(id: string): Observable<ParadaRuta> {
    return this.http
      .patch<ParadaRuta>(`${this.baseUrl}/${encodeURIComponent(id)}/estado`, { activa: false })
      .pipe(catchError(this.handleError));
  }

  private handleError(error: HttpErrorResponse) {
    const message =
      error.status === 0
        ? 'No se pudo conectar con el servidor. Inténtalo de nuevo cuando el backend esté disponible.'
        : error.error?.mensaje ??
          error.error?.message ??
          `El servidor respondió con el error ${error.status}.`;
    return throwError(() => new Error(message));
  }
}
