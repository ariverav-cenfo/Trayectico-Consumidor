import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { ResultadoPlanificador } from './resultado-planificador';
import { HistorialViajesService } from '../../../../services/historial-viajes.service';
import { SesionService } from '../../../../services/sesion.service';
import { environment } from '../../../../../environments/environment';
import { By } from '@angular/platform-browser';
import { MapaResultado } from '../../components/resultado-planificador/mapa-resultado/mapa-resultado';import { TramoResponseDTO, ViajeResponseDTO } from '../../../../interfaces/api-calculo-viaje';

const URL_BUSCAR = `${environment.apiUrl}/api/rutas/buscar`;

const COORDS =
  'origen_lat=9.990397&origen_lon=-84.1218642' +
  '&destino_lat=9.9849782&destino_lon=-84.1113713';

const crearTramo = (
  tipo: 'bus' | 'caminata',
  codigoRuta?: string,
  pagoElectronico: boolean | null = null,
): TramoResponseDTO => ({
  tipo,
  distancia_metros: 500,
  geometria: {
    type: 'LineString',
    coordinates: [
      [-84.1218642, 9.990397],
      [-84.118, 9.988],
      [-84.115, 9.986],
    ],
  },
  codigo_ruta: codigoRuta,
  nombre_ruta: codigoRuta ? `Ruta ${codigoRuta}` : undefined,
  parada_abordaje:
    tipo === 'bus'
      ? {
          codigo_parada: `P-${codigoRuta}-1`,
          nombre_parada: `Parada Inicio ${codigoRuta}`,
          lon: -84.1218642,
          lat: 9.990397,
        }
      : undefined,
  parada_descenso:
    tipo === 'bus'
      ? {
          codigo_parada: `P-${codigoRuta}-2`,
          nombre_parada: `Parada Fin ${codigoRuta}`,
          lon: -84.115,
          lat: 9.986,
        }
      : undefined,
  tarifa: tipo === 'bus' ? 250 : null,
  acepta_pago_electronico: tipo === 'bus' ? pagoElectronico : null,
});

const MOCK_VIAJE: ViajeResponseDTO = {
  opciones: [
    {
      transbordos: 0,
      distancia_caminando_metros: 300,
      costo_total: 250,
      tramos: [
        crearTramo('caminata'),
        crearTramo('bus', '0001', false),
        crearTramo('caminata'),
        crearTramo('bus', '0001', false),
      ],
    },
    {
      transbordos: 1,
      distancia_caminando_metros: 450,
      costo_total: 500,
      tramos: [
        crearTramo('caminata'),
        crearTramo('bus', '0002', true),
        crearTramo('caminata'),
        crearTramo('bus', '0003', true),
        crearTramo('caminata'),
      ],
    },
  ],
};

describe('ResultadoPlanificador', () => {
  let component: ResultadoPlanificador;
  let fixture: ComponentFixture<ResultadoPlanificador>;
  let httpMock: HttpTestingController;
  let sesionActiva: ReturnType<typeof signal<boolean>>;
  let guardarSpy: ReturnType<typeof vi.fn>;
  let actualizarSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    sesionActiva = signal(false);
    guardarSpy = vi.fn().mockReturnValue(
      of({
        id: 'nuevo-trip-123',
        origin: 'Hospital',
        destination: 'Paseo',
        origenLat: 9.990397,
        origenLon: -84.1218642,
        destinoLat: 9.9849782,
        destinoLon: -84.1113713,
        option: 'direct',
        summary: 'Ruta 0001 → 0001',
        price: '₡250.00',
        savedAt: '2026-12-02T20:00:00Z',
      }),
    );
    actualizarSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [ResultadoPlanificador],
      providers: [
        provideRouter([{ path: '', component: ResultadoPlanificador }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: SesionService,
          useValue: {
            activa: sesionActiva.asReadonly(),
            token: () => (sesionActiva() ? 'fake-google-token' : null),
          },
        },
        {
          provide: HistorialViajesService,
          useValue: {
            trips: signal([]).asReadonly(),
            cargando: signal(false).asReadonly(),
            guardar: guardarSpy,
            actualizarOpcion: actualizarSpy,
          },
        },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);

    await TestBed.inject(Router).navigateByUrl(
      '/?origin=Hospital&destination=Paseo' +
      `&${COORDS}`,
    );

    fixture = TestBed.createComponent(ResultadoPlanificador);
    component = fixture.componentInstance;

    fixture.detectChanges();

    const req = httpMock.expectOne(URL_BUSCAR);
    expect(req.request.method).toBe('POST');
    req.flush(MOCK_VIAJE);

    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  async function crearOtro(query: string) {
    await TestBed.inject(Router).navigateByUrl(`/?${query}`);

    const otro = TestBed.createComponent(ResultadoPlanificador);
    otro.detectChanges();

    return otro;
  }

  async function estabilizar(f: ComponentFixture<ResultadoPlanificador>) {
    await f.whenStable();
    f.detectChanges();
  }

  const leerError = (f: ComponentFixture<ResultadoPlanificador>) =>
    (f.componentInstance as unknown as { error: () => string | null }).error();

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('updates the map, steps and payment when selecting another option', async () => {
    const element = fixture.nativeElement as HTMLElement;

    const options = element.querySelectorAll<HTMLButtonElement>('app-resultados button');
    expect(options.length).toBe(2);

    const mapaComponent = fixture.debugElement.query(By.directive(MapaResultado))
      .componentInstance as MapaResultado;

    const firstTramos = mapaComponent.tramos();
    const firstMarcadores = mapaComponent.marcadoresViaje();
    expect(firstTramos).toHaveLength(4);
    expect(firstMarcadores.map((m) => m.nombre)).toContain(
      'Abordaje: Parada Inicio 0001 (ruta 0001)',
    );
    expect(firstMarcadores.map((m) => m.nombre)).toContain(
      'Bajada: Parada Fin 0001 (ruta 0001)',
    );

    expect(
      element.querySelectorAll('app-paso-a-paso .step-item'),
    ).toHaveLength(4);

    expect(options[0].getAttribute('aria-pressed')).toBe('true');

    options[1].click();

    await fixture.whenStable();
    fixture.detectChanges();

    expect(options[1].getAttribute('aria-pressed')).toBe('true');
    expect(options[0].getAttribute('aria-pressed')).toBe('false');
    expect(element.querySelectorAll('app-paso-a-paso .step-item')).toHaveLength(5);
    expect(element.querySelector('polyline')!.getAttribute('points')).not.toBe(firstPoints);
    expect(element.querySelector('app-tarifa')!.textContent).toContain('Acepta pago electrónico');
    expect(
      element.querySelectorAll('app-paso-a-paso .step-item'),
    ).toHaveLength(5);

    const secondTramos = mapaComponent.tramos();
    const secondMarcadores = mapaComponent.marcadoresViaje();
    expect(secondTramos).toHaveLength(5);
    expect(secondTramos).not.toEqual(firstTramos);
    expect(secondMarcadores.map((m) => m.nombre)).toContain(
      'Abordaje: Parada Inicio 0002 (ruta 0002)',
    );
    expect(secondMarcadores.map((m) => m.nombre)).toContain(
      'Abordaje: Parada Inicio 0003 (ruta 0003)',
    );

    expect(element.querySelector('app-tarifa')!.textContent)
      .toContain('Acepta pago electrónico');

    expect(
      element
        .querySelector('app-enlace-detalle-ruta a')!
        .getAttribute('href'),
    ).toBe('/rutas/0002');
  });

  it('vuelve al planificador con los nombres y las coordenadas, sin el tripId', async () => {
    await TestBed.inject(Router).navigateByUrl(
      '/?origin=Hospital&destination=Paseo&tripId=abc' +
      `&${COORDS}`,
    );

    await fixture.whenStable();
    fixture.detectChanges();

    const href = (fixture.nativeElement as HTMLElement)
      .querySelector('a.back')!
      .getAttribute('href')!;

    expect(href).toContain('/planificar?');
    expect(href).toContain('origin=Hospital');
    expect(href).toContain('destination=Paseo');
    expect(href).toContain('origen_lat=9.990397');
    expect(href).toContain('origen_lon=-84.1218642');
    expect(href).toContain('destino_lat=9.9849782');
    expect(href).toContain('destino_lon=-84.1113713');
    expect(href).not.toContain('tripId');
  });

  it('muestra "Información de pago no disponible" cuando el pago electrónico es desconocido', async () => {
    const otro = await crearOtro(COORDS);

    httpMock.expectOne(URL_BUSCAR).flush({
      opciones: [
        {
          transbordos: 0,
          distancia_caminando_metros: 100,
          costo_total: 250,
          tramos: [crearTramo('caminata'), crearTramo('bus', '0004')],
        },
      ],
    } satisfies ViajeResponseDTO);

    await estabilizar(otro);

    expect(otro.nativeElement.querySelector('app-tarifa').textContent).toContain(
      'Información de pago no disponible',
    );
  });

  it('muestra el mensaje del backend cuando falla la búsqueda', async () => {
    const otro = await crearOtro(COORDS);

    httpMock
      .expectOne(URL_BUSCAR)
      .flush({ mensaje: 'Fuera de cobertura' }, { status: 500, statusText: 'Server Error' });

    await estabilizar(otro);

    expect(leerError(otro)).toBe('Fuera de cobertura');
  });

  it('muestra la tarifa de cada tramo y el costo total en colones (SCRUM-92)', () => {
    const element = fixture.nativeElement as HTMLElement;
    const tarifas = Array.from(element.querySelectorAll('app-paso-a-paso .tarifa-tramo'))
      .map((e) => e.textContent!.trim());

    // Normaliza el espacio duro que pone Intl entre el símbolo y el monto.
    expect(tarifas.map((t) => t.replace(/\s/g, ' '))).toEqual([
      '· Tarifa: ₡250,00',
      '· Tarifa: ₡250,00',
    ]);
    expect(element.querySelector('app-tarifa')!.textContent!.replace(/\s/g, ' '))
      .toContain('Costo total del viaje');
    expect(element.querySelector('app-tarifa strong')!.textContent!.replace(/\s/g, ' '))
      .toBe('₡250,00');
  });

  it('si un tramo no tiene tarifa, lo dice y no muestra un total (SCRUM-92)', async () => {
    const otro = await crearOtro(COORDS);

    httpMock.expectOne(URL_BUSCAR).flush({
      opciones: [
        {
          transbordos: 1,
          distancia_caminando_metros: 100,
          costo_total: null,
          tramos: [
            crearTramo('caminata'),
            crearTramo('bus', '0004'),
            { ...crearTramo('bus', '0005'), tarifa: null },
          ],
        },
      ],
    } satisfies ViajeResponseDTO);

    await estabilizar(otro);
    const element = otro.nativeElement as HTMLElement;

    const tarifas = Array.from(element.querySelectorAll('app-paso-a-paso .tarifa-tramo'))
      .map((e) => e.textContent!.trim());
    expect(tarifas[1]).toBe('· Tarifa no disponible');
    expect(element.querySelector('app-tarifa strong')!.textContent).toBe('Tarifa no disponible');
    expect(element.querySelector('app-tarifa .nota')!.textContent)
      .toContain('no tiene tarifa registrada en ARESEP');
  });

  it('avisa cuando el total usa la tarifa de viaje completo (SCRUM-92)', async () => {
    const otro = await crearOtro(COORDS);

    httpMock.expectOne(URL_BUSCAR).flush({
      opciones: [
        {
          transbordos: 0,
          distancia_caminando_metros: 100,
          costo_total: 650,
          tramos: [
            crearTramo('caminata'),
            { ...crearTramo('bus', '0006'), tarifa: 650, tarifa_exacta: false },
          ],
        },
      ],
    } satisfies ViajeResponseDTO);

    await estabilizar(otro);
    const element = otro.nativeElement as HTMLElement;

    expect(element.querySelector('app-paso-a-paso')!.textContent).toContain('(viaje completo)');
    expect(element.querySelector('app-tarifa .nota')!.textContent)
      .toContain('puede pagar menos');
  });

  it('permite reintentar la búsqueda cuando falla (SCRUM-92)', async () => {
    const otro = await crearOtro(COORDS);

    httpMock.expectOne(URL_BUSCAR).flush(null, { status: 500, statusText: 'Server Error' });
    await estabilizar(otro);

    const boton = (otro.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.retry')!;
    expect(boton.textContent).toContain('Reintentar');

    boton.click();
    httpMock.expectOne(URL_BUSCAR).flush(MOCK_VIAJE);
    await estabilizar(otro);

    expect(leerError(otro)).toBeNull();
    expect((otro.nativeElement as HTMLElement).querySelector('app-tarifa')).not.toBeNull();
  });

  it('usa el mensaje genérico cuando el error no trae cuerpo', async () => {
    const otro = await crearOtro(COORDS);

    httpMock
      .expectOne(URL_BUSCAR)
      .flush(null, { status: 500, statusText: 'Server Error' });

    await estabilizar(otro);

    expect(leerError(otro)).toBe('No se pudieron calcular las rutas.');
  });

  it.each([
    ['sin coordenadas', 'origin=A&destination=B'],
    ['valor vacío', 'origen_lat=&origen_lon=-84&destino_lat=9&destino_lon=-84'],
    ['valor no numérico', 'origen_lat=abc&origen_lon=-84&destino_lat=9&destino_lon=-84'],
    ['falta una coordenada', 'origen_lat=9.99&origen_lon=-84.12&destino_lat=9.98'],
  ])('no consulta el servicio y muestra error (%s)', async (_caso, query) => {
    const otro = await crearOtro(query);

    await estabilizar(otro);

    httpMock.expectNone(URL_BUSCAR);

    expect(leerError(otro)).toBe('Faltan las coordenadas de origen o destino.');
  });

  it('guarda el viaje en el historial al recibir resultados si el usuario está autenticado y no hay tripId', async () => {
    sesionActiva.set(true);

    const otro = await crearOtro(`origin=Hospital&destination=Paseo&${COORDS}`);
    httpMock.expectOne(URL_BUSCAR).flush(MOCK_VIAJE);
    await estabilizar(otro);

    expect(guardarSpy).toHaveBeenCalledWith({
      origin: 'Hospital',
      destination: 'Paseo',
      origenLat: 9.990397,
      origenLon: -84.1218642,
      destinoLat: 9.9849782,
      destinoLon: -84.1113713,
      option: 'direct',
      summary: 'Ruta 0001 → 0001',
      price: '₡250.00',
    });

    otro.nativeElement.querySelectorAll('app-resultados button')[1].click();

    expect(actualizarSpy).toHaveBeenCalledWith(
      'nuevo-trip-123',
      'transfer',
      'Ruta 0002 → 0003',
      '₡500.00',
    );
  });

  it('no guarda un duplicado cuando ya viene tripId en la URL y actualiza el existente al cambiar opción', async () => {
    sesionActiva.set(true);

    const otro = await crearOtro(`origin=Hospital&destination=Paseo&tripId=abc&${COORDS}`);
    httpMock.expectOne(URL_BUSCAR).flush(MOCK_VIAJE);
    await estabilizar(otro);

    expect(guardarSpy).not.toHaveBeenCalled();

    otro.nativeElement.querySelectorAll('app-resultados button')[1].click();

    expect(actualizarSpy).toHaveBeenCalledWith(
      'abc',
      'transfer',
      'Ruta 0002 → 0003',
      '₡500.00',
    );
  });

  it('no guarda ni actualiza el historial cuando el usuario no ha iniciado sesión', async () => {
    sesionActiva.set(false);

    const otro = await crearOtro(`origin=Hospital&destination=Paseo&tripId=abc&${COORDS}`);
    httpMock.expectOne(URL_BUSCAR).flush(MOCK_VIAJE);
    await estabilizar(otro);

    expect(guardarSpy).not.toHaveBeenCalled();

    otro.nativeElement.querySelectorAll('app-resultados button')[1].click();

    expect(actualizarSpy).not.toHaveBeenCalled();
  });
});

