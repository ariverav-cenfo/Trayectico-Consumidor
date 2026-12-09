import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  Observable,
  OperatorFunction,
  catchError,
  debounceTime,
  distinctUntilChanged,
  map,
  of,
  startWith,
  switchMap,
  timeout,
} from 'rxjs';
import {
  CENTRO_GAM,
  ESPERA_BUSQUEDA_MS,
  LIMITE_GAM,
  MAX_SUGERENCIAS,
  MIN_CARACTERES_BUSQUEDA,
  PHOTON_URL,
} from './parametros-geo';
import { Lugar, ResultadoBusqueda } from '../../interfaces/lugar';
import { LUGARES_FRECUENTES } from '../../data/lugares-frecuentes';

/** Tiempo máximo de espera a Photon; después se muestra el error (o solo los lugares frecuentes). */
const ESPERA_MAXIMA_PHOTON_MS = 8000;

/** Un resultado de Photon (GeoJSON). Los nombres siguen el JSON de Photon. */
interface FeaturePhoton {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_key?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
  };
}

/** Respuesta de Photon: una colección GeoJSON. */
interface RespuestaPhoton {
  features: FeaturePhoton[];
}

const SIN_RESULTADOS: ResultadoBusqueda = { lugares: [], error: false };

/**
 * Indica si el resultado es un lugar al que se puede ir.
 * Descarta las líneas de bus de OpenStreetMap (osm_key "route"): son recorridos, no lugares.
 */
function esLugarValido(feature: FeaturePhoton): boolean {
  return feature.properties.osm_key !== 'route';
}

/**
 * Convierte un resultado de Photon en un Lugar.
 * Ojo: GeoJSON trae las coordenadas como [lon, lat], al revés de nuestro formato.
 */
function aLugar(feature: FeaturePhoton): Lugar {
  const p = feature.properties;
  const [lon, lat] = feature.geometry.coordinates;
  const calle = [p.street, p.housenumber].filter(Boolean).join(' ');
  const nombre = p.name ?? (calle || 'Lugar sin nombre');
  const detalle = [...new Set([p.district, p.city, p.state].filter(Boolean))].join(', ');
  return { nombre, detalle, coordenada: { lat, lon } };
}

/**
 * Quita los lugares repetidos (mismo nombre y detalle) y deja el primero.
 * Photon puede devolver el mismo lugar dos veces, como punto y como edificio.
 */
function sinRepetidos(lugares: Lugar[]): Lugar[] {
  const vistos = new Set<string>();
  return lugares.filter((lugar) => {
    const clave = `${lugar.nombre}|${lugar.detalle}`;
    if (vistos.has(clave)) {
      return false;
    }
    vistos.add(clave);
    return true;
  });
}

/** Pasa el texto a minúscula y le quita las tildes, para comparar sin importar cómo se escribió. */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Separa un texto normalizado en palabras (por espacios o guiones). */
function palabrasDe(texto: string): string[] {
  return normalizar(texto).split(/[\s-]+/).filter(Boolean);
}

/**
 * Busca en los lugares frecuentes, sin consultar a nadie.
 * Coincide cuando cada palabra escrita es el inicio de una palabra del nombre o de un alias:
 * "hospital me" encuentra "Hospital México" y "ucr" encuentra "Universidad de Costa Rica".
 *
 * @param texto lo que la persona escribió
 * @returns hasta MAX_SUGERENCIAS lugares, o una lista vacía con menos de 3 letras
 */
export function buscarLugaresFrecuentes(texto: string): Lugar[] {
  if (texto.trim().length < MIN_CARACTERES_BUSQUEDA) {
    return [];
  }
  const escritas = palabrasDe(texto);
  return LUGARES_FRECUENTES.filter((lugar) =>
    [lugar.nombre, ...(lugar.alias ?? [])].some((nombre) => {
      const palabras = palabrasDe(nombre);
      return escritas.every((escrita) => palabras.some((palabra) => palabra.startsWith(escrita)));
    }),
  )
    .slice(0, MAX_SUGERENCIAS)
    .map(({ nombre, detalle, coordenada }) => ({ nombre, detalle, coordenada }));
}

/**
 * Junta los lugares frecuentes (primero) con los de Photon, sin repetir nombres.
 * Solo hay error si Photon falló y no hay lugares frecuentes que mostrar.
 */
function combinar(frecuentes: Lugar[], photon: ResultadoBusqueda): ResultadoBusqueda {
  const nombresFrecuentes = new Set(frecuentes.map((lugar) => normalizar(lugar.nombre)));
  const dePhoton = photon.lugares.filter((lugar) => !nombresFrecuentes.has(normalizar(lugar.nombre)));
  return {
    lugares: [...frecuentes, ...dePhoton],
    error: photon.error && frecuentes.length === 0,
    buscando: false,
  };
}

/**
 * Busca direcciones dentro de la GAM con Photon (autocompletado).
 * Si se cambia de proveedor (plan B: Geoapify), solo cambia este archivo.
 */
@Injectable({ providedIn: 'root' })
export class GeocodificacionService {
  private readonly http = inject(HttpClient);

  /**
   * Busca lugares que coincidan con el texto, sin repetidos ni líneas de bus.
   * Con menos de 3 letras no consulta y devuelve una lista vacía.
   * Si Photon falla, devuelve { lugares: [], error: true } en vez de lanzar el error.
   */
  buscar(texto: string): Observable<ResultadoBusqueda> {
    const consulta = texto.trim();
    if (consulta.length < MIN_CARACTERES_BUSQUEDA) {
      return of(SIN_RESULTADOS);
    }

    // No se envía "lang": Photon no acepta "es" y sin él devuelve el nombre local.
    const params = new HttpParams()
      .set('q', consulta)
      .set('limit', MAX_SUGERENCIAS)
      .set('lat', CENTRO_GAM.lat)
      .set('lon', CENTRO_GAM.lon)
      .set('bbox', `${LIMITE_GAM.lonMin},${LIMITE_GAM.latMin},${LIMITE_GAM.lonMax},${LIMITE_GAM.latMax}`);

    return this.http.get<RespuestaPhoton>(PHOTON_URL, { params }).pipe(
      timeout(ESPERA_MAXIMA_PHOTON_MS),
      map((respuesta) => ({
        lugares: sinRepetidos(respuesta.features.filter(esLugarValido).map(aLugar)),
        error: false,
      })),
      catchError(() => of({ lugares: [], error: true })),
    );
  }

  /**
   * Operador para el campo de texto: espera 300 ms sin escribir, ignora el mismo texto
   * repetido y cancela la búsqueda anterior si llega una nueva.
   * Muestra al instante los lugares frecuentes que coinciden y agrega los de Photon cuando llegan.
   * Uso en el componente: control.valueChanges.pipe(this.geocodificacion.sugerencias())
   */
  sugerencias(): OperatorFunction<string, ResultadoBusqueda> {
    return (textos$) =>
      textos$.pipe(
        debounceTime(ESPERA_BUSQUEDA_MS),
        map((texto) => texto.trim()),
        distinctUntilChanged(),
        switchMap((texto) => {
          const frecuentes = buscarLugaresFrecuentes(texto);
          return this.buscar(texto).pipe(
            map((photon) => combinar(frecuentes, photon)),
            startWith({ lugares: frecuentes, error: false, buscando: true }),
          );
        }),
      );
  }
}
