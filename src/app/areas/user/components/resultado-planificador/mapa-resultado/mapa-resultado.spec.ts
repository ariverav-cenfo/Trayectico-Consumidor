import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  MapaResultado,
  type MarcadorMapa,
  type TramoMapa,
} from './mapa-resultado';
import { environment } from '../../../../../../environments/environment';
import type {
  GeometriaLineStringDto,
  ParadaRuta,
} from '../../../../../interfaces/parada-ruta';
import type { TripStepData } from '../../../../../interfaces/trip-option';

const mapboxMocks = vi.hoisted(() => {
  type EventCallback = (event?: unknown) => void;

  const sources = new Map<string, { setData: ReturnType<typeof vi.fn> }>();
  const listeners = new Map<string, EventCallback[]>();
  const createdMarkers: Array<{
    element: HTMLElement;
    lngLat?: [number, number];
    popup?: { text: string };
    remove: () => void;
  }> = [];

  const mapInstance = {
    addControl: vi.fn(),
    addSource: vi.fn(),
    addLayer: vi.fn(),
    getSource: vi.fn(),
    fitBounds: vi.fn(),
    remove: vi.fn(),
    on: vi.fn(),
    emit(event: string, payload?: unknown) {
      for (const cb of listeners.get(event) ?? []) {
        cb(payload);
      }
    },
    reset() {
      sources.clear();
      listeners.clear();
      createdMarkers.length = 0;

      this.addControl.mockReset();
      this.addLayer.mockReset();
      this.fitBounds.mockReset();
      this.remove.mockReset();

      this.addSource.mockReset().mockImplementation((id: string) => {
        sources.set(id, { setData: vi.fn() });
      });
      this.getSource.mockReset().mockImplementation((id: string) => sources.get(id));
      this.on.mockReset().mockImplementation((event: string, cb: EventCallback) => {
        const current = listeners.get(event) ?? [];
        current.push(cb);
        listeners.set(event, current);
      });
    },
  };

  const MapConstructor = vi.fn(function () {
    return mapInstance;
  });

  const NavigationControlConstructor = vi.fn(function () {
    return {};
  });

  class MockLngLatBounds {
    private coords: [number, number][] = [];
    extend = vi.fn((coord: [number, number]) => {
      this.coords.push(coord);
      return this;
    });
    isEmpty = vi.fn(() => this.coords.length === 0);
  }

  class MockPopup {
    text = '';
    setText = vi.fn((value: string) => {
      this.text = value;
      return this;
    });
  }

  class MockMarker {
    private record: {
      element: HTMLElement;
      lngLat?: [number, number];
      popup?: MockPopup;
      remove: () => void;
    };

    constructor(options: { element: HTMLElement }) {
      this.record = {
        element: options.element,
        remove: vi.fn(),
      };
      createdMarkers.push(this.record);
    }

    setLngLat = vi.fn((coord: [number, number]) => {
      this.record.lngLat = coord;
      return this;
    });

    setPopup = vi.fn((popup: MockPopup) => {
      this.record.popup = popup;
      return this;
    });

    addTo = vi.fn(() => this);

    remove = () => {
      this.record.remove();
    };
  }

  return {
    mapInstance,
    sources,
    createdMarkers,
    MapConstructor,
    NavigationControlConstructor,
    MockLngLatBounds,
    MockPopup,
    MockMarker,
  };
});

vi.mock('mapbox-gl', () => {
  const api = {
    Map: mapboxMocks.MapConstructor,
    NavigationControl: mapboxMocks.NavigationControlConstructor,
    LngLatBounds: mapboxMocks.MockLngLatBounds,
    Popup: mapboxMocks.MockPopup,
    Marker: mapboxMocks.MockMarker,
  };
  return Object.assign({ default: api }, api);
});

describe('MapaResultado', () => {
  let fixture: ComponentFixture<MapaResultado>;
  let component: MapaResultado;
  const envMutable = environment as { mapboxToken?: string };
  let originalToken: string | undefined;

  const GEOMETRIA_RUTA: GeometriaLineStringDto = {
    type: 'LineString',
    coordinates: [
      [-84.0907, 9.9281],
      [-84.085, 9.932],
      [-84.08, 9.935],
    ],
  };

  const PARADAS_RUTA: ParadaRuta[] = [
    { id: 1, name: 'Terminal San José', lat: 9.9281, lon: -84.0907 },
    { id: 2, name: 'Parque Central', lat: 9.932, lon: -84.085 },
    { id: 3, name: 'Parada sin coordenadas' },
  ];

  beforeEach(async () => {
    originalToken = envMutable.mapboxToken;
    envMutable.mapboxToken = 'pk.test_token_valido';

    mapboxMocks.mapInstance.reset();
    mapboxMocks.MapConstructor.mockReset().mockImplementation(function () {
      return mapboxMocks.mapInstance;
    });
    mapboxMocks.NavigationControlConstructor.mockReset().mockImplementation(function () {
      return {};
    });

    await TestBed.configureTestingModule({
      imports: [MapaResultado],
    }).compileComponents();

    fixture = TestBed.createComponent(MapaResultado);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    envMutable.mapboxToken = originalToken;
    vi.restoreAllMocks();
  });

  function iniciarYCompletarCarga(): void {
    fixture.detectChanges();
    mapboxMocks.mapInstance.emit('load');
    fixture.detectChanges();
  }

  describe('Inicialización y ciclo de vida', () => {
    it('inicializa Mapbox y registra las fuentes y capas al cargar', () => {
      iniciarYCompletarCarga();

      expect(component).toBeTruthy();
      expect(mapboxMocks.MapConstructor).toHaveBeenCalledTimes(1);
      expect(mapboxMocks.mapInstance.addControl).toHaveBeenCalledTimes(1);
      expect(mapboxMocks.mapInstance.addSource).toHaveBeenCalledWith(
        'tramos-bus',
        expect.objectContaining({ type: 'geojson' }),
      );
      expect(mapboxMocks.mapInstance.addSource).toHaveBeenCalledWith(
        'tramos-pie',
        expect.objectContaining({ type: 'geojson' }),
      );
      expect(mapboxMocks.mapInstance.addLayer).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'layer-tramos-bus' }),
      );
      expect(mapboxMocks.mapInstance.addLayer).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'layer-tramos-pie' }),
      );
    });

    it('elimina los marcadores y destruye el mapa en ngOnDestroy', () => {
      fixture.componentRef.setInput('stops', PARADAS_RUTA);
      iniciarYCompletarCarga();

      expect(mapboxMocks.createdMarkers).toHaveLength(2);

      fixture.destroy();

      expect(mapboxMocks.createdMarkers[0].remove).toHaveBeenCalled();
      expect(mapboxMocks.createdMarkers[1].remove).toHaveBeenCalled();
      expect(mapboxMocks.mapInstance.remove).toHaveBeenCalledTimes(1);
    });
  });

  describe('Modo Detalle de Ruta', () => {
    it('dibuja la geometría del recorrido, coloca marcadores con popup y ajusta el encuadre', () => {
      fixture.componentRef.setInput('geometria', GEOMETRIA_RUTA);
      fixture.componentRef.setInput('stops', PARADAS_RUTA);
      iniciarYCompletarCarga();

      const sourceBus = mapboxMocks.sources.get('tramos-bus')!;
      const sourcePie = mapboxMocks.sources.get('tramos-pie')!;

      expect(sourceBus.setData).toHaveBeenCalledWith({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: GEOMETRIA_RUTA.coordinates,
            },
          },
        ],
      });
      expect(sourcePie.setData).toHaveBeenCalledWith({
        type: 'FeatureCollection',
        features: [],
      });

      // Solo las 2 paradas con lat/lon válidos generan marcador
      expect(mapboxMocks.createdMarkers).toHaveLength(2);
      expect(mapboxMocks.createdMarkers[0].lngLat).toEqual([-84.0907, 9.9281]);
      expect(mapboxMocks.createdMarkers[0].popup?.text).toBe('1. Terminal San José');
      expect(mapboxMocks.createdMarkers[0].element.className).toContain(
        'trayectico-marker--parada',
      );
      expect(mapboxMocks.createdMarkers[1].popup?.text).toBe('2. Parque Central');

      expect(mapboxMocks.mapInstance.fitBounds).toHaveBeenCalledTimes(1);

      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('.map-legend')).toBeNull();
    });

    it('reemplaza marcadores y trazado al cambiar de recorrido', () => {
      fixture.componentRef.setInput('geometria', GEOMETRIA_RUTA);
      fixture.componentRef.setInput('stops', PARADAS_RUTA);
      iniciarYCompletarCarga();

      const primerosMarcadores = [...mapboxMocks.createdMarkers];
      expect(primerosMarcadores).toHaveLength(2);

      const nuevasParadas: ParadaRuta[] = [
        { id: 1, name: 'Terminal Regreso', lat: 9.935, lon: -84.08 },
      ];
      fixture.componentRef.setInput('stops', nuevasParadas);
      fixture.detectChanges();

      expect(primerosMarcadores[0].remove).toHaveBeenCalled();
      expect(primerosMarcadores[1].remove).toHaveBeenCalled();
      expect(mapboxMocks.createdMarkers).toHaveLength(3);
      expect(mapboxMocks.createdMarkers[2].popup?.text).toBe('1. Terminal Regreso');
    });
  });

  describe('Modo Planificador de Viajes (tramos y marcadores)', () => {
    const TRAMOS_VIAJE: TramoMapa[] = [
      {
        tipo: 'a_pie',
        coordenadas: [
          [-84.1218, 9.9903],
          [-84.12, 9.989],
        ],
      },
      {
        tipo: 'bus',
        coordenadas: [
          [-84.12, 9.989],
          [-84.115, 9.986],
        ],
      },
      {
        tipo: 'a_pie',
        // Tramo inválido de un solo punto: debe ignorarse
        coordenadas: [[-84.115, 9.986]],
      },
    ];

    const MARCADORES_VIAJE: MarcadorMapa[] = [
      { nombre: 'Origen: Hospital', coordenada: [-84.1218, 9.9903], tipo: 'origen' },
      { nombre: 'Abordaje: Parada A (ruta 0001)', coordenada: [-84.12, 9.989], tipo: 'abordaje' },
      { nombre: 'Bajada: Parada B (ruta 0001)', coordenada: [-84.115, 9.986], tipo: 'bajada' },
      { nombre: 'Destino: Paseo', coordenada: [-84.1113, 9.9849], tipo: 'destino' },
    ];

    it('separa tramos de bus y caminata, muestra leyenda y renderiza marcadores del viaje', () => {
      fixture.componentRef.setInput('tramos', TRAMOS_VIAJE);
      fixture.componentRef.setInput('marcadoresViaje', MARCADORES_VIAJE);
      iniciarYCompletarCarga();

      const sourceBus = mapboxMocks.sources.get('tramos-bus')!;
      const sourcePie = mapboxMocks.sources.get('tramos-pie')!;

      expect(sourceBus.setData).toHaveBeenCalledWith({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: TRAMOS_VIAJE[1].coordenadas,
            },
          },
        ],
      });

      expect(sourcePie.setData).toHaveBeenCalledWith({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: TRAMOS_VIAJE[0].coordenadas,
            },
          },
        ],
      });

      expect(mapboxMocks.createdMarkers).toHaveLength(4);
      expect(mapboxMocks.createdMarkers[0].element.className).toContain(
        'trayectico-marker--origen',
      );
      expect(mapboxMocks.createdMarkers[1].element.className).toContain(
        'trayectico-marker--abordaje',
      );
      expect(mapboxMocks.createdMarkers[2].element.className).toContain(
        'trayectico-marker--bajada',
      );
      expect(mapboxMocks.createdMarkers[3].element.className).toContain(
        'trayectico-marker--destino',
      );

      const element = fixture.nativeElement as HTMLElement;
      const legend = element.querySelector('.map-legend');
      expect(legend).not.toBeNull();
      expect(legend?.textContent).toContain('Autobús');
      expect(legend?.textContent).toContain('A pie');
    });
  });

  describe('Modo sin conexión y respaldo en texto', () => {
    it('muestra el respaldo de pasos cuando navigator.onLine es false', () => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

      const pasos: TripStepData[] = [
        { title: 'Caminar', description: 'Tramo a pie (150 m)' },
        { title: 'Autobús 0001', description: 'De Parada A a Parada B (1200 m)' },
      ];
      fixture.componentRef.setInput('fallbackSteps', pasos);
      fixture.detectChanges();

      expect(mapboxMocks.MapConstructor).not.toHaveBeenCalled();

      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('.map-canvas')).toBeNull();
      expect(element.querySelector('.fallback-title')?.textContent).toContain(
        'Mapa no disponible sin conexión',
      );

      const items = element.querySelectorAll('.fallback-list li');
      expect(items).toHaveLength(2);
      expect(items[0].textContent).toContain('Caminar:');
      expect(items[1].textContent).toContain('Autobús 0001:');
    });

    it('muestra el respaldo de paradas cuando falta el token de Mapbox en detalle de ruta', () => {
      envMutable.mapboxToken = '   ';
      fixture.componentRef.setInput('stops', PARADAS_RUTA);
      fixture.detectChanges();

      expect(mapboxMocks.MapConstructor).not.toHaveBeenCalled();

      const element = fixture.nativeElement as HTMLElement;
      const items = element.querySelectorAll('.fallback-list li');
      expect(items).toHaveLength(3);
      expect(items[0].textContent).toContain('Terminal San José');
    });

    it('muestra el respaldo cuando el token de Mapbox es el placeholder', () => {
      envMutable.mapboxToken = 'pk.IngresaTuTokenDeMapboxAqui';
      fixture.componentRef.setInput('stops', PARADAS_RUTA);
      fixture.detectChanges();

      expect(mapboxMocks.MapConstructor).not.toHaveBeenCalled();
    });

    it('cambia al respaldo en texto si Mapbox emite error antes de completar la carga', () => {
      fixture.detectChanges();
      expect(mapboxMocks.MapConstructor).toHaveBeenCalledTimes(1);

      mapboxMocks.mapInstance.emit('error', { error: new Error('Network error') });
      fixture.detectChanges();

      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('.map-fallback')).not.toBeNull();
      expect(element.querySelector('.map-fallback')?.textContent).toContain(
        'Consulta la tabla de paradas a continuación.',
      );
    });
    it('dice «Mapa no disponible» sin mencionar la conexión si Mapbox falla con conexión', () => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
      fixture.detectChanges();

      mapboxMocks.mapInstance.emit('error', { error: new Error('Estilo no encontrado') });
      fixture.detectChanges();

      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('.fallback-title')?.textContent?.trim()).toBe(
        'Mapa no disponible',
      );
    });

    it('dice «sin conexión» si el dispositivo pierde la conexión mientras carga el mapa', () => {
      fixture.detectChanges();
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

      mapboxMocks.mapInstance.emit('error', { error: new Error('Network error') });
      fixture.detectChanges();

      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('.fallback-title')?.textContent?.trim()).toBe(
        'Mapa no disponible sin conexión',
      );
    });
  });
});
