import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import type { ParadaRuta } from '../interfaces/parada-ruta';

/** Gestión del estado de paradas importadas. El servidor es la fuente de verdad. */
@Injectable({ providedIn: 'root' })
export class ParadasAdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/admin/paradas`;

  listar(): Observable<ParadaRuta[]> {
    return this.http.get<ParadaRuta[]>(this.baseUrl).pipe(catchError(this.handleError));
  }

  cambiarEstado(id: string, activa: boolean): Observable<ParadaRuta> {
    return this.http.patch<ParadaRuta>(
      `${this.baseUrl}/${encodeURIComponent(id)}/estado`,
      { activa },
    ).pipe(catchError(this.handleError));
  }

  private handleError(error: HttpErrorResponse) {
    const message = error.status === 0
      ? 'No se pudo conectar con el servidor. Verifica que el backend esté disponible.'
      : error.error?.mensaje ?? error.error?.message ??
        `El servidor respondió con el error ${error.status}.`;
    return throwError(() => new Error(message));
  }
}
