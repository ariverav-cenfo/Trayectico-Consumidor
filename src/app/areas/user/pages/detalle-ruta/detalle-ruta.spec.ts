import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { By } from '@angular/platform-browser';

import { DetalleRuta } from './detalle-ruta';
import { ControlesRuta } from '../../components/detalle-ruta/controles-ruta/controles-ruta';
import { MapaResultado } from '../../components/resultado-planificador/mapa-resultado/mapa-resultado';
import { environment } from '../../../../../environments/environment';
import type { RutaConRamales } from '../../../../interfaces/ruta';

const mapboxMocks = vi.hoisted(() => {
  const mapInstance = {
    addControl: vi.fn(),
    addSource: vi.fn(),
    addLayer: vi.fn(),
    getSource: vi.fn(),
    fitBounds: vi.fn(),
    remove: vi.fn(),
    on: vi.fn(),
  };

  return {
    mapInstance,
    MapConstructor: vi.fn(function () {
      return mapInstance;
    }),
    NavigationControlConstructor: vi.fn(function () {
      return {};
    }),
  };
});

vi.mock('mapbox-gl', () => {
  const api = {
    Map: mapboxMocks.MapConstructor,
    NavigationControl: mapboxMocks.NavigationControlConstructor,
    LngLatBounds: class {
      extend = vi.fn(() => this);
      isEmpty = vi.fn(() => true);
    },
    Popup: class {
      setText = vi.fn(() => this);
    },
    Marker: class {
      setLngLat = vi.fn(() => this);
      setPopup = vi.fn(() => this);
      addTo = vi.fn(() => this);
      remove = vi.fn();
    },
  };
  return Object.assign({ default: api }, api);
});

const RUTAS_URL = `${environment.apiUrl}/api/rutas`;

const RUTA_CON_RAMALES: RutaConRamales = {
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
              codigo_parada_recorrido: 'P-1',
              nombre_parada_recorrido: 'TERMINAL SAN JOSÉ',
              lat_parada_recorrido: 9.9325,
              lon_parada_recorrido: -84.0795,
            },
            {
              codigo_parada_recorrido: 'P-2',
              nombre_parada_recorrido: 'HOSPITAL MÉXICO',
              lat_parada_recorrido: 9.951,
              lon_parada_recorrido: -84.112,
            },
            {
              codigo_parada_recorrido: 'P-3',
              nombre_parada_recorrido: 'TERMINAL LA PEREGRINA',
              lat_parada_recorrido: 9.9612,
              lon_parada_recorrido: -84.124,
            },
          ],
          geometria: {
            type: 'LineString',
            coordinates: [
              [-84.0795, 9.9325],
              [-84.112, 9.951],
              [-84.124, 9.9612],
            ],
          },
        },
        {
          codigo_recorrido: '0010-A-2',
          sentido_recorrido: '2-1',
          activo: true,
          paradas: [
            {
              codigo_parada_recorrido: 'P-3',
              nombre_parada_recorrido: 'TERMINAL LA PEREGRINA',
              lat_parada_recorrido: 9.9612,
              lon_parada_recorrido: -84.124,
            },
            {
              codigo_parada_recorrido: 'P-1',
              nombre_parada_recorrido: 'TERMINAL SAN JOSÉ',
              lat_parada_recorrido: 9.9325,
              lon_parada_recorrido: -84.0795,
            },
          ],
          geometria: {
            type: 'LineString',
            coordinates: [
              [-84.124, 9.9612],
              [-84.0795, 9.9325],
            ],
          },
        },
      ],
    },
    {
      acepta_pago_electronico: false,
      codigo_ramal: '0010-B',
      nombre_ramal: 'RAMAL SOLO IDA',
      tarifa: null,
      recorridos: [
        {
          codigo_recorrido: '0010-B-1',
          sentido_recorrido: '1-2',
          activo: true,
          paradas: [
            {
              codigo_parada_recorrido: 'B-1',
              nombre_parada_recorrido: 'PARADA INICIO B',
              lat_parada_recorrido: 9.93,
              lon_parada_recorrido: -84.08,
            },
            {
              codigo_parada_recorrido: 'B-2',
              nombre_parada_recorrido: 'PARADA FINAL B',
              lat_parada_recorrido: 9.94,
              lon_parada_recorrido: -84.09,
            },
          ],
          geometria: {
            type: 'LineString',
            coordinates: [
              [-84.08, 9.93],
              [-84.09, 9.94],
            ],
          },
        },
      ],
    },
  ],
};

describe('DetalleRuta', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'rutas/:id', component: DetalleRuta }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    vi.restoreAllMocks();
  });

  async function abrirDetalle(codigo: string, respuesta: RutaConRamales | null, status = 200) {
    const harness = await RouterTestingHarness.create(`/rutas/${codigo}`);
    await harness.fixture.whenStable();

    const req = httpMock.expectOne(`${RUTAS_URL}/${codigo}`);
    if (status === 200) {
      req.flush(respuesta);
    } else {
      req.flush(null, { status, statusText: status === 404 ? 'Not Found' : 'Server Error' });
    }

    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    return harness;
  }

  it('carga las paradas y la geometría reales del primer ramal en sentido 1-2', async () => {
    const harness = await abrirDetalle('0010', RUTA_CON_RAMALES);
    const element = harness.routeNativeElement!;

    const filas = element.querySelectorAll('app-paradas-ruta tbody tr');
    expect(filas).toHaveLength(3);
    expect(filas[0].textContent).toContain('TERMINAL SAN JOSÉ');
    expect(filas[2].textContent).toContain('TERMINAL LA PEREGRINA');

    const mapa = harness.fixture.debugElement
      .query(By.directive(MapaResultado))
      .componentInstance as MapaResultado;

    expect(mapa.stops()).toHaveLength(3);
    expect(mapa.geometria()?.coordinates).toEqual([
      [-84.0795, 9.9325],
      [-84.112, 9.951],
      [-84.124, 9.9612],
    ]);
  });

  it('actualiza paradas y geometría al cambiar de ramal y sentido mediante controlsChange', async () => {
    const harness = await abrirDetalle('0010', RUTA_CON_RAMALES);
    const element = harness.routeNativeElement!;

    const controles = harness.fixture.debugElement
      .query(By.directive(ControlesRuta))
      .componentInstance as ControlesRuta;

    // 1. Cambia al sentido 2-1 del ramal 0010-A (existe explícitamente en BD)
    controles.controlsChange.emit({ ramal: '0010-A', sentidoRecorrido: '2-1' });
    harness.fixture.detectChanges();

    const filas = element.querySelectorAll('app-paradas-ruta tbody tr');
    expect(filas).toHaveLength(2);
    expect(filas[0].textContent).toContain('TERMINAL LA PEREGRINA');
    expect(filas[1].textContent).toContain('TERMINAL SAN JOSÉ');

    // 2. Cambia al ramal 0010-B en sentido 2-1 (no existe en BD -> no debe invertir 1-2)
    controles.controlsChange.emit({ ramal: '0010-B', sentidoRecorrido: '2-1' });
    harness.fixture.detectChanges();

    expect(element.textContent).toContain('No hay recorrido registrado para este sentido');
    expect(element.querySelector('app-mapa-resultado')).toBeNull();
    expect(element.querySelector('app-paradas-ruta')).toBeNull();

    // 3. Al volver al sentido 1-2 del ramal 0010-B, recupera mapa y paradas reales
    controles.controlsChange.emit({ ramal: '0010-B', sentidoRecorrido: '1-2' });
    harness.fixture.detectChanges();

    const filasIda = element.querySelectorAll('app-paradas-ruta tbody tr');
    expect(filasIda).toHaveLength(2);
    expect(filasIda[0].textContent).toContain('PARADA INICIO B');
    expect(filasIda[1].textContent).toContain('PARADA FINAL B');
  });

  it('muestra "Ruta no encontrada" cuando el backend responde 404', async () => {
    const harness = await abrirDetalle('9999', null, 404);
    const element = harness.routeNativeElement!;

    expect(element.textContent).toContain('Ruta no encontrada');
    expect(element.textContent).not.toContain('No se pudo cargar la ruta');
  });

  it('muestra mensaje de error de carga cuando el backend falla con 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const harness = await abrirDetalle('0010', null, 500);
    const element = harness.routeNativeElement!;

    expect(element.textContent).toContain('No se pudo cargar la ruta');
    expect(element.textContent).not.toContain('₡');
  });
});