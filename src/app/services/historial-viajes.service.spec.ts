import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';

import {
  HistorialViajesService,
  type GuardarViajeRequest,
} from './historial-viajes.service';
import { SesionService } from './sesion.service';
import { environment } from '../../environments/environment';
import type { ViajeGuardado } from '../interfaces/viaje-guardado';

const API_URL = `${environment.apiUrl}/api/historial`;
const FAKE_TOKEN = 'google-id-token-test';

const crearViaje = (id: string, overrides: Partial<ViajeGuardado> = {}): ViajeGuardado => ({
  id,
  origin: 'San José',
  destination: 'Heredia',
  origenLat: 9.9325,
  origenLon: -84.0796,
  destinoLat: 9.9981,
  destinoLon: -84.117,
  option: 'direct',
  summary: 'Ruta 400',
  price: '₡650.00',
  savedAt: '2026-12-02T20:00:00Z',
  ...overrides,
});

describe('HistorialViajesService', () => {
  let service: HistorialViajesService;
  let httpMock: HttpTestingController;
  let sesionActiva: ReturnType<typeof signal<boolean>>;

  beforeEach(() => {
    sesionActiva = signal(false);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: SesionService,
          useValue: {
            activa: sesionActiva.asReadonly(),
            token: () => (sesionActiva() ? FAKE_TOKEN : null),
          },
        },
      ],
    });

    service = TestBed.inject(HistorialViajesService);
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.flushEffects();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('no consulta el servidor ni guarda viajes cuando no hay sesión activa', () => {
    expect(service.trips()).toEqual([]);

    const payload: GuardarViajeRequest = {
      origin: 'San José',
      destination: 'Heredia',
      origenLat: 9.9325,
      origenLon: -84.0796,
      destinoLat: 9.9981,
      destinoLon: -84.117,
      option: 'direct',
      summary: 'Ruta 400',
      price: '₡650.00',
    };

    service.guardar(payload).subscribe();
    service.actualizarOpcion('trip-1', 'transfer', 'Ruta 10 → Ruta 20', '₡800.00');
    service.eliminar('trip-1');
    service.limpiar();

    httpMock.expectOne(API_URL);
    expect(service.trips()).toEqual([]);
  });

  it('carga el historial desde el servidor al iniciar sesión y lo vacía al cerrar sesión', () => {
    const viajesServidor = [crearViaje('trip-1'), crearViaje('trip-2')];

    // Simula inicio de sesión
    sesionActiva.set(true);
    TestBed.flushEffects();

    expect(service.cargando()).toBe(true);

    const req = httpMock.expectOne(API_URL);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${FAKE_TOKEN}`);
    req.flush(viajesServidor);

    expect(service.cargando()).toBe(false);
    expect(service.trips()).toEqual(viajesServidor);

    // Simula cierre de sesión
    sesionActiva.set(false);
    TestBed.flushEffects();

    expect(service.trips()).toEqual([]);
  });

  it('guarda un nuevo viaje con POST y lo agrega al inicio manteniendo máximo 100', () => {
    sesionActiva.set(true);
    TestBed.flushEffects();
    httpMock.expectOne(API_URL).flush([crearViaje('trip-anterior')]);

    const payload: GuardarViajeRequest = {
      origin: 'Cartago',
      destination: 'San Pedro',
      origenLat: 9.8644,
      origenLon: -83.9194,
      destinoLat: 9.9333,
      destinoLon: -84.0507,
      option: 'transfer',
      summary: 'Ruta 300 → Ruta 05',
      price: '₡950.00',
    };
    const respuestaCreada = crearViaje('trip-nuevo', payload);

    let recibido: ViajeGuardado | undefined;
    service.guardar(payload).subscribe((res) => (recibido = res));

    const postReq = httpMock.expectOne(API_URL);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.headers.get('Authorization')).toBe(`Bearer ${FAKE_TOKEN}`);
    expect(postReq.request.body).toEqual(payload);
    postReq.flush(respuestaCreada);

    expect(recibido).toEqual(respuestaCreada);
    expect(service.trips().map((t) => t.id)).toEqual(['trip-nuevo', 'trip-anterior']);
  });

  it('actualiza la opción elegida de un viaje existente mediante PUT', () => {
    sesionActiva.set(true);
    TestBed.flushEffects();
    httpMock.expectOne(API_URL).flush([crearViaje('trip-1'), crearViaje('trip-2')]);

    service.actualizarOpcion('trip-1', 'transfer', 'Ruta 0002 → Ruta 0003', '₡500.00');

    const putReq = httpMock.expectOne(`${API_URL}/trip-1`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.headers.get('Authorization')).toBe(`Bearer ${FAKE_TOKEN}`);
    expect(putReq.request.body).toEqual({
      option: 'transfer',
      summary: 'Ruta 0002 → Ruta 0003',
      price: '₡500.00',
    });

    const actualizado = crearViaje('trip-1', {
      option: 'transfer',
      summary: 'Ruta 0002 → Ruta 0003',
      price: '₡500.00',
    });
    putReq.flush(actualizado);

    expect(service.trips()[0]).toEqual(actualizado);
    expect(service.trips()[1].id).toBe('trip-2');
  });

  it('elimina un viaje individualmente y revierte el estado si el servidor falla', () => {
    const iniciales = [crearViaje('trip-1'), crearViaje('trip-2')];
    sesionActiva.set(true);
    TestBed.flushEffects();
    httpMock.expectOne(API_URL).flush(iniciales);

    // Eliminación exitosa
    service.eliminar('trip-1');
    expect(service.trips().map((t) => t.id)).toEqual(['trip-2']);

    const delReq = httpMock.expectOne(`${API_URL}/trip-1`);
    expect(delReq.request.method).toBe('DELETE');
    expect(delReq.request.headers.get('Authorization')).toBe(`Bearer ${FAKE_TOKEN}`);
    delReq.flush(null);

    expect(service.trips().map((t) => t.id)).toEqual(['trip-2']);

    // Eliminación fallida -> rollback
    service.eliminar('trip-2');
    expect(service.trips()).toEqual([]);

    httpMock
      .expectOne(`${API_URL}/trip-2`)
      .flush(null, { status: 500, statusText: 'Server Error' });

    expect(service.trips().map((t) => t.id)).toEqual(['trip-2']);
  });

  it('limpia todo el historial con DELETE y revierte si falla la petición', () => {
    const iniciales = [crearViaje('trip-1'), crearViaje('trip-2')];
    sesionActiva.set(true);
    TestBed.flushEffects();
    httpMock.expectOne(API_URL).flush(iniciales);

    service.limpiar();
    expect(service.trips()).toEqual([]);

    const delAllReq = httpMock.expectOne(API_URL);
    expect(delAllReq.request.method).toBe('DELETE');
    expect(delAllReq.request.headers.get('Authorization')).toBe(`Bearer ${FAKE_TOKEN}`);
    delAllReq.flush(null, { status: 500, statusText: 'Server Error' });

    expect(service.trips()).toEqual(iniciales);
  });
});