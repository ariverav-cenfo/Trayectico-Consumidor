import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';

import { RutaService } from './ruta.service';
import { environment } from '../../environments/environment';
import type { Ruta, RutaConRamales } from '../interfaces/ruta';

const RUTAS_URL = `${environment.apiUrl}/api/rutas`;

const MOCK_RUTAS: Ruta[] = [
  { codigo_ruta: '0002', nombre_ruta: 'SAN JOSÉ - SABANA CEMENTERIO' },
  { codigo_ruta: '0010', nombre_ruta: 'SAN JOSÉ - LA PEREGRINA' },
];

const MOCK_RUTA_DETALLE: RutaConRamales = {
  codigo_ruta: '0010',
  nombre_ruta: 'SAN JOSÉ - LA PEREGRINA',
  ramales: [
    {
      acepta_pago_electronico: false,
      codigo_ramal: '0010-A',
      nombre_ramal: 'RAMAL PRINCIPAL',
      tarifa: null,
      recorridos: [
        {
          codigo_recorrido: '0010-A-1',
          sentido_recorrido: '1-2',
          activo: true,
          paradas: [
            {
              codigo_parada_recorrido: 'P-01',
              nombre_parada_recorrido: 'TERMINAL SAN JOSÉ',
              lat_parada_recorrido: 9.9325,
              lon_parada_recorrido: -84.0795,
            },
          ],
          geometria: {
            type: 'LineString',
            coordinates: [
              [-84.0795, 9.9325],
              [-84.0912, 9.941],
            ],
          },
        },
      ],
    },
  ],
};

describe('RutaService', () => {
  let service: RutaService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(RutaService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  describe('obtenerTodasLasRutas', () => {
    it('obtiene el listado completo de rutas desde GET /api/rutas', async () => {
      const promesa = firstValueFrom(service.obtenerTodasLasRutas());

      const req = httpMock.expectOne(RUTAS_URL);
      expect(req.request.method).toBe('GET');
      req.flush(MOCK_RUTAS);

      await expect(promesa).resolves.toEqual(MOCK_RUTAS);
    });

    it('propaga un mensaje legible cuando no hay conexión con el servidor (status 0)', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const promesa = firstValueFrom(service.obtenerTodasLasRutas());

      const req = httpMock.expectOne(RUTAS_URL);
      req.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });

      await expect(promesa).rejects.toThrow(
        'No se pudo conectar con el servidor. Verifica que el backend esté corriendo y que la URL sea correcta.',
      );
    });
  });

  describe('buscarRutas', () => {
    it('filtra por nombre sin distinguir mayúsculas ni espacios en los extremos', async () => {
      const promesa = firstValueFrom(service.buscarRutas('  peregrina '));

      const req = httpMock.expectOne(RUTAS_URL);
      req.flush(MOCK_RUTAS);

      const resultado = await promesa;
      expect(resultado).toEqual([{ codigo_ruta: '0010', nombre_ruta: 'SAN JOSÉ - LA PEREGRINA' }]);
    });

    it('filtra por código de ruta', async () => {
      const promesa = firstValueFrom(service.buscarRutas('0002'));

      httpMock.expectOne(RUTAS_URL).flush(MOCK_RUTAS);

      const resultado = await promesa;
      expect(resultado).toEqual([
        { codigo_ruta: '0002', nombre_ruta: 'SAN JOSÉ - SABANA CEMENTERIO' },
      ]);
    });

    it('devuelve todas las rutas cuando el término de búsqueda está vacío', async () => {
      const promesa = firstValueFrom(service.buscarRutas(''));

      httpMock.expectOne(RUTAS_URL).flush(MOCK_RUTAS);

      await expect(promesa).resolves.toHaveLength(2);
    });
  });

  describe('obtenerRuta', () => {
    it('devuelve undefined sin hacer petición HTTP si el código es null o vacío', async () => {
      await expect(firstValueFrom(service.obtenerRuta(null))).resolves.toBeUndefined();
      await expect(firstValueFrom(service.obtenerRuta(''))).resolves.toBeUndefined();
      httpMock.expectNone(() => true);
    });

    it('codifica caracteres especiales en el código de ruta', async () => {
      const promesa = firstValueFrom(service.obtenerRuta('0010/A'));

      const req = httpMock.expectOne(`${RUTAS_URL}/0010%2FA`);
      expect(req.request.method).toBe('GET');
      req.flush(MOCK_RUTA_DETALLE);

      await expect(promesa).resolves.toEqual(MOCK_RUTA_DETALLE);
    });

    it('obtiene la ruta con sus ramales, recorridos, paradas y geometría', async () => {
      const promesa = firstValueFrom(service.obtenerRuta('0010'));

      const req = httpMock.expectOne(`${RUTAS_URL}/0010`);
      expect(req.request.method).toBe('GET');
      req.flush(MOCK_RUTA_DETALLE);

      const ruta = await promesa;
      expect(ruta).toEqual(MOCK_RUTA_DETALLE);
      expect(ruta?.ramales[0].recorridos[0].paradas).toHaveLength(1);
      expect(ruta?.ramales[0].recorridos[0].geometria?.coordinates).toHaveLength(2);
    });

    it('devuelve undefined cuando el backend responde 404', async () => {
      const promesa = firstValueFrom(service.obtenerRuta('9999'));

      const req = httpMock.expectOne(`${RUTAS_URL}/9999`);
      req.flush(null, { status: 404, statusText: 'Not Found' });

      await expect(promesa).resolves.toBeUndefined();
    });

    it('propaga un error cuando el backend responde con fallo 500', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const promesa = firstValueFrom(service.obtenerRuta('0010'));

      const req = httpMock.expectOne(`${RUTAS_URL}/0010`);
      req.flush({ mensaje: 'Fallo interno' }, { status: 500, statusText: 'Internal Server Error' });

      await expect(promesa).rejects.toThrow('El servidor devolvió un código de error 500');
    });
  });

  describe('avisos y opciones de viaje demo', () => {
    it('filtra avisos por ruta y devuelve copias independientes', async () => {
      const avisos = await firstValueFrom(service.buscarAvisos({ route: '0002', type: '' }));

      expect(avisos.length).toBeGreaterThan(0);
      expect(avisos.every((a) => a.routeId === '0002')).toBe(true);

      const originalTitle = avisos[0].title;
      avisos[0].title = 'Modificado en test';
      const segundaConsulta = await firstValueFrom(service.buscarAvisos({ route: '0002', type: '' }));
      expect(segundaConsulta[0].title).toBe(originalTitle);
    });

    it('obtiene el aviso activo de una ruta o undefined si no tiene', async () => {
      const activo = await firstValueFrom(service.obtenerAvisoActivo('0002'));
      expect(activo).toBeDefined();
      expect(activo?.resolved).toBe(false);

      const sinAviso = await firstValueFrom(service.obtenerAvisoActivo('0004'));
      expect(sinAviso).toBeUndefined();
    });

    it('devuelve copias de las opciones de viaje de ejemplo', async () => {
      const opciones = await firstValueFrom(service.getTripOptions('San José', 'Heredia'));
      expect(opciones.length).toBeGreaterThan(0);

      opciones[0].steps[0].title = 'Alterado';
      const nuevasOpciones = await firstValueFrom(service.getTripOptions('San José', 'Heredia'));
      expect(nuevasOpciones[0].steps[0].title).not.toBe('Alterado');
    });
  });
});