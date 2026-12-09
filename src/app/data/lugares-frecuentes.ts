import type { Lugar } from '../interfaces/lugar';

/** Lugar frecuente: un lugar conocido de la GAM con otros nombres con los que se puede buscar. */
export interface LugarFrecuente extends Lugar {
  /** Otras formas de escribirlo (siglas o nombres cortos), en minúscula y sin tildes. */
  alias?: string[];
}

/**
 * Lugares conocidos de la GAM que se sugieren al instante, sin esperar a Photon.
 *
 * Las coordenadas son las de una parada real de las 8 rutas importadas (tabla paradas),
 * así que un viaje entre dos de estos lugares queda dentro de la caminata máxima del cálculo.
 * Excepciones: el Mercado Central (coordenadas de Photon) y CENFOTEC (coordenadas de Google Maps).
 */
export const LUGARES_FRECUENTES: LugarFrecuente[] = [
  // Hospitales
  { nombre: 'Hospital México', detalle: 'La Uruca, San José', coordenada: { lat: 9.95398, lon: -84.114574 } },
  { nombre: 'Hospital San Juan de Dios', detalle: 'Paseo Colón, San José', coordenada: { lat: 9.93223, lon: -84.085341 } },
  {
    nombre: 'Hospital Calderón Guardia',
    detalle: 'Carmen, San José',
    coordenada: { lat: 9.935892, lon: -84.069889 },
    alias: ['rafael angel calderon guardia'],
  },
  { nombre: 'Hospital Nacional de Niños', detalle: 'Paseo Colón, San José', coordenada: { lat: 9.932542, lon: -84.088171 } },
  { nombre: 'Hospital CIMA', detalle: 'Escazú, San José', coordenada: { lat: 9.940505, lon: -84.143993 } },
  { nombre: 'Clínica Bíblica', detalle: 'San José centro', coordenada: { lat: 9.92627, lon: -84.079421 } },

  // Parques
  {
    nombre: 'Parque Metropolitano La Sabana',
    detalle: 'La Sabana, San José',
    coordenada: { lat: 9.932981, lon: -84.100864 },
    alias: ['sabana'],
  },
  { nombre: 'Parque Central de San José', detalle: 'San José centro', coordenada: { lat: 9.93328, lon: -84.080706 } },
  { nombre: 'Parque España', detalle: 'San José centro', coordenada: { lat: 9.935449, lon: -84.073601 } },
  { nombre: 'Parque Nacional', detalle: 'San José centro', coordenada: { lat: 9.935173, lon: -84.070328 } },
  {
    nombre: 'Parque Central de Escazú',
    detalle: 'Escazú, San José',
    coordenada: { lat: 9.92005, lon: -84.140793 },
    alias: ['escazu centro'],
  },
  { nombre: 'Parque de Hatillo Centro', detalle: 'Hatillo, San José', coordenada: { lat: 9.915996, lon: -84.097302 } },
  { nombre: 'Parque Kennedy', detalle: 'San Pedro, Montes de Oca', coordenada: { lat: 9.932729, lon: -84.052558 } },
  { nombre: 'Parque de Ciudad Colón', detalle: 'Ciudad Colón, Mora', coordenada: { lat: 9.914419, lon: -84.241766 } },
  { nombre: 'Parque de Diversiones', detalle: 'La Uruca, San José', coordenada: { lat: 9.96109, lon: -84.128382 } },

  // Centros comerciales y mercados
  { nombre: 'Mercado Central de San José', detalle: 'San José centro', coordenada: { lat: 9.934741, lon: -84.082011 } },
  { nombre: 'Multiplaza Escazú', detalle: 'Escazú, San José', coordenada: { lat: 9.944061, lon: -84.148802 } },
  { nombre: 'Mall Paseo de las Flores', detalle: 'Heredia', coordenada: { lat: 9.985844, lon: -84.110044 } },
  { nombre: 'Centro Comercial Plaza América', detalle: 'Hatillo, San José', coordenada: { lat: 9.912511, lon: -84.098396 } },

  // Universidades y estadios
  {
    nombre: 'Universidad de Costa Rica',
    detalle: 'San Pedro, Montes de Oca',
    coordenada: { lat: 9.935251, lon: -84.051108 },
    alias: ['ucr'],
  },
  { nombre: 'Universidad La Salle', detalle: 'La Sabana, San José', coordenada: { lat: 9.931303, lon: -84.108802 } },
  { nombre: 'Universidad CENFOTEC', detalle: 'San José', coordenada: { lat: 9.931385, lon: -84.064147 } },
  {
    nombre: 'Estadio de Heredia',
    detalle: 'Heredia',
    coordenada: { lat: 9.999421, lon: -84.123621 },
    alias: ['eladio rosabal cordero'],
  },

  // Terminales
  { nombre: 'Terminal La Merced', detalle: 'San José centro', coordenada: { lat: 9.933742, lon: -84.084385 } },
  { nombre: 'Terminal 7-10', detalle: 'San José centro', coordenada: { lat: 9.938105, lon: -84.081768 }, alias: ['siete diez'] },
  {
    nombre: 'Terminal de buses a Puntarenas',
    detalle: 'San José centro',
    coordenada: { lat: 9.928961, lon: -84.086121 },
  },
  { nombre: 'La Carpio', detalle: 'La Uruca, San José', coordenada: { lat: 9.963553, lon: -84.153669 } },
];
