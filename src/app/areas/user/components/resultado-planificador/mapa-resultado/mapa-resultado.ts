import {
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
  type OnDestroy,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import mapboxgl from 'mapbox-gl';

import { environment } from '../../../../../../environments/environment';
import type { GeometriaLineStringDto, ParadaRuta } from '../../../../../interfaces/parada-ruta';
import type { TripStepData } from '../../../../../interfaces/trip-option';

export interface TramoMapa {
  tipo: 'bus' | 'a_pie';
  /** Coordenadas GeoJSON: [longitud, latitud] */
  coordenadas: [number, number][];
}

export interface MarcadorMapa {
  nombre: string;
  /** Coordenada GeoJSON: [longitud, latitud] */
  coordenada: [number, number];
  tipo: 'origen' | 'destino' | 'abordaje' | 'bajada' | 'parada';
}

const CENTRO_GAM_DEFAULT: [number, number] = [-84.0907, 9.9281];

@Component({
  selector: 'app-mapa-resultado',
  templateUrl: './mapa-resultado.html',
  styleUrl: './mapa-resultado.css',
})
export class MapaResultado implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly mapContainer = viewChild<ElementRef<HTMLDivElement>>('mapContainer');

  /** Geometría GeoJSON [lon, lat] del recorrido (Detalle de Ruta). */
  readonly geometria = input<GeometriaLineStringDto | null | undefined>(undefined);

  /** Paradas del recorrido con coordenadas reales (Detalle de Ruta). */
  readonly stops = input<ParadaRuta[]>([]);

  /** Tramos diferenciados bus / a pie (Planificador de Viajes SCRUM-82). */
  readonly tramos = input<TramoMapa[]>([]);

  /** Marcadores destacados del viaje: origen, destino, abordaje y bajada. */
  readonly marcadoresViaje = input<MarcadorMapa[]>([]);

  /** Pasos en texto para mostrar como respaldo si el mapa falla o no hay conexión. */
  readonly fallbackSteps = input<TripStepData[]>([]);

  /** Etiqueta accesible descriptiva del mapa. */
  readonly ariaLabel = input<string>('Mapa interactivo del recorrido');

  protected readonly mapError = signal(false);
  protected readonly mapReady = signal(false);
  /** Indica si el mapa falló porque el dispositivo no tiene conexión. */
  protected readonly sinConexion = signal(false);
  protected readonly tieneTramosViaje = computed(() => this.tramos().length > 0);

  private map?: mapboxgl.Map;
  private markers: mapboxgl.Marker[] = [];

  private get mbgl(): typeof mapboxgl {
    return (mapboxgl as unknown as { default?: typeof mapboxgl }).default ?? mapboxgl;
  }

  constructor() {
    effect(() => {
      const container = this.mapContainer()?.nativeElement;
      if (!container || this.map || !isPlatformBrowser(this.platformId)) {
        return;
      }
      this.inicializarMapa(container);
    });

    effect(() => {
      const ready = this.mapReady();
      const geometria = this.geometria();
      const stops = this.stops();
      const tramos = this.tramos();
      const marcadoresViaje = this.marcadoresViaje();

      if (!ready || !this.map) {
        return;
      }

      this.renderizarDatos({ geometria, stops, tramos, marcadoresViaje });
    });
  }

  ngOnDestroy(): void {
    this.limpiarMarcadores();
    this.map?.remove();
    this.map = undefined;
  }

  private inicializarMapa(container: HTMLDivElement): void {
    const token = (environment as { mapboxToken?: string }).mapboxToken?.trim();

    if (!token || !token.startsWith('pk.') || token.includes('IngresaTu')) {
      console.error('Falta configurar environment.mapboxToken (debe iniciar con "pk.").');
      this.mapError.set(true);
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.sinConexion.set(true);
      this.mapError.set(true);
      return;
    }

    try {
      const mbgl = this.mbgl;
      mbgl.workerUrl = '/mapbox-gl-csp-worker.js';

      const map = new mbgl.Map({
        accessToken: token,
        container,
        style: 'mapbox://styles/mapbox/streets-v12',
        center: CENTRO_GAM_DEFAULT,
        zoom: 12,
      });

      map.addControl(new mbgl.NavigationControl({ showCompass: false }), 'top-right');

      map.on('load', () => {
        this.registrarCapas(map);
        this.mapReady.set(true);
      });

      map.on('error', (event) => {
        console.error('Error de Mapbox GL:', event.error ?? event);
        if (!this.mapReady()) {
          this.sinConexion.set(navigator.onLine === false);
          this.mapError.set(true);
        }
      });

      this.map = map;
    } catch (error) {
      console.error('No se pudo crear la instancia de Mapbox:', error);
      this.mapError.set(true);
    }
  }

  private registrarCapas(map: mapboxgl.Map): void {
    map.addSource('tramos-bus', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });

    map.addSource('tramos-pie', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });

    // Línea continua para tramos en autobús (ruta o viaje)
    map.addLayer({
      id: 'layer-tramos-bus',
      type: 'line',
      source: 'tramos-bus',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#1b5e4b',
        'line-width': 5,
      },
    });

    // Línea discontinua para tramos a pie (viajes)
    map.addLayer({
      id: 'layer-tramos-pie',
      type: 'line',
      source: 'tramos-pie',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#4a635d',
        'line-width': 4,
        'line-dasharray': [2, 2],
      },
    });
  }

  private renderizarDatos(datos: {
    geometria?: GeometriaLineStringDto | null;
    stops: ParadaRuta[];
    tramos: TramoMapa[];
    marcadoresViaje: MarcadorMapa[];
  }): void {
    if (!this.map) {
      return;
    }

    this.limpiarMarcadores();
    const bounds = new this.mbgl.LngLatBounds();
    let hayCoordenadas = false;

    const featuresBus: GeoJSON.Feature<GeoJSON.LineString>[] = [];
    const featuresPie: GeoJSON.Feature<GeoJSON.LineString>[] = [];

    if (datos.tramos.length > 0) {
      for (const tramo of datos.tramos) {
        if (tramo.coordenadas.length < 2) continue;
        const feature: GeoJSON.Feature<GeoJSON.LineString> = {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: tramo.coordenadas },
        };
        if (tramo.tipo === 'a_pie') {
          featuresPie.push(feature);
        } else {
          featuresBus.push(feature);
        }
        tramo.coordenadas.forEach((coord) => {
          bounds.extend(coord);
          hayCoordenadas = true;
        });
      }
    } else if (datos.geometria?.coordinates?.length) {
      featuresBus.push({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: datos.geometria.coordinates,
        },
      });
      datos.geometria.coordinates.forEach((coord) => {
        bounds.extend(coord);
        hayCoordenadas = true;
      });
    }

    const sourceBus = this.map.getSource('tramos-bus') as mapboxgl.GeoJSONSource | undefined;
    const sourcePie = this.map.getSource('tramos-pie') as mapboxgl.GeoJSONSource | undefined;

    sourceBus?.setData({ type: 'FeatureCollection', features: featuresBus });
    sourcePie?.setData({ type: 'FeatureCollection', features: featuresPie });

    if (datos.marcadoresViaje.length > 0) {
      for (const m of datos.marcadoresViaje) {
        this.agregarMarcador(m.coordenada, m.nombre, m.tipo);
        bounds.extend(m.coordenada);
        hayCoordenadas = true;
      }
    } else {
      for (const stop of datos.stops) {
        if (stop.lon == null || stop.lat == null) continue;
        const coord: [number, number] = [stop.lon, stop.lat];
        this.agregarMarcador(coord, `${stop.id}. ${stop.name}`, 'parada');
        bounds.extend(coord);
        hayCoordenadas = true;
      }
    }

    if (hayCoordenadas && !bounds.isEmpty()) {
      this.map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 500 });
    }
  }

  private agregarMarcador(
    coord: [number, number],
    etiqueta: string,
    tipo: MarcadorMapa['tipo'],
  ): void {
    if (!this.map) return;

    const el = document.createElement('button');
    el.type = 'button';
    el.className = `trayectico-marker trayectico-marker--${tipo}`;
    el.setAttribute('aria-label', etiqueta);

    const popup = new this.mbgl.Popup({ offset: 14, closeButton: false }).setText(etiqueta);

    const marker = new this.mbgl.Marker({ element: el })
      .setLngLat(coord)
      .setPopup(popup)
      .addTo(this.map);

    this.markers.push(marker);
  }

  private limpiarMarcadores(): void {
    for (const marker of this.markers) {
      marker.remove();
    }
    this.markers = [];
  }
}
