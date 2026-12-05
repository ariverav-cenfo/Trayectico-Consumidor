export interface ViajeGuardado {
  id: string;
  origin: string;
  destination: string;
  origenLat: number | null; 
  origenLon: number | null;
  destinoLat: number |  null;
  destinoLon: number | null;
  option: string;
  summary: string;
  price: string | null;
  savedAt: string | null;
}
