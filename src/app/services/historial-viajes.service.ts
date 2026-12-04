import { HttpClient, HttpHeaders } from "@angular/common/http";
import { effect, Injectable, signal, inject } from "@angular/core";
import { SesionService } from "./sesion.service";
import { environment } from "../../environments/environment";
import { ViajeGuardado } from "../interfaces/viaje-guardado";
import { Observable, tap } from "rxjs";

export interface GuardarViajeRequest{
  origin: string;
  destination: string;
  origenLat: number | null; 
  origenLon: number | null;
  destinoLat: number |  null;
  destinoLon: number | null;
  option: string;
  summary: string;
  price: string | null;
}

@Injectable({providedIn: 'root'})
export class HistorialViajesService{
  private readonly http = inject(HttpClient);
  private readonly sesion = inject(SesionService);
  private readonly apiUrl = `${environment.apiUrl}/api/historial`;

  private readonly state = signal<ViajeGuardado[]>([]);
  private readonly cargandoState = signal(false);

  readonly trips = this.state.asReadonly();
  readonly cargando = this.cargandoState.asReadonly();

  constructor(){
    effect(() =>{
      if(this.sesion.activa()){
        this.cargarDesdeServidor();
      }else{
        this.state.set([]);
      }
    });
  }

  private getAuthHeaders(): HttpHeaders{
    const token = this.sesion.token();
    return new HttpHeaders(token ? { Authorization: `Bearer ${token}` } : {});
  }

  cargarDesdeServidor():void {
    if(!this.sesion.activa()) return;

    this.cargandoState.set(true);
    this.http
    .get<ViajeGuardado[]>(this.apiUrl, {headers: this.getAuthHeaders()})
    .subscribe({
      next: (trips) =>{
        this.state.set(trips);
        this.cargandoState.set(false);
      },
      error: () => {
        this.cargandoState.set(false);
      },
    });
  }

  /**
   * Guarda viajes solo si existe una sesion activa con datos reales del DTO
   */
guardar(payload: GuardarViajeRequest): Observable<ViajeGuardado> {
  return this.http
    .post<ViajeGuardado>(this.apiUrl, payload, { headers: this.getAuthHeaders() })
    .pipe(
      tap((nuevoViaje) => {
        this.state.update((actual) => [nuevoViaje, ...actual].slice(0, 100));
      }),
    );
}

  actualizarOpcion(id: string, option: string, summary: string, price: string | null): void{
    if(!this.sesion.activa()) return;

    this.http
    .put<ViajeGuardado>(
      `${this.apiUrl}/${id}`,
      {option, summary, price},
      {headers: this.getAuthHeaders()},
    )
    .subscribe({
      next: (actualizado) => {
        this.state.update((actual) =>
        actual.map((trip) => (trip.id === id ? actualizado : trip)),
      );
      },
    });
  }

  eliminar(id: string): void{
    if(!this.sesion.activa()) return;

    const previo = this.state();
    this.state.update((actual) => actual.filter((trip) => trip.id !== id));

    this.http
    .delete<void>(`${this.apiUrl}/${id}`, { headers: this.getAuthHeaders() })
    .subscribe({
      error: () => this.state.set(previo),
    });
  }

  limpiar(): void{
    if(!this.sesion.activa()) return;

    const previo = this.state();
    this.state.set([]);

    this.http
    .delete<void>(this.apiUrl, {headers: this.getAuthHeaders()})
    .subscribe({
      error: () => this.state.set(previo),
    });
  }

}