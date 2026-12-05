import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { TarjetaViaje } from './tarjeta-viaje';
import type { ViajeGuardado } from '../../../../../interfaces/viaje-guardado';

const VIAJE_CON_COORDENADAS: ViajeGuardado = {
  id: 'trip-uuid-1',
  origin: 'Hospital México',
  destination: 'Paseo de las Flores',
  origenLat: 9.9512,
  origenLon: -84.1135,
  destinoLat: 9.9849,
  destinoLon: -84.1113,
  option: 'transfer',
  summary: 'Ruta 0002 → Ruta 0003',
  price: '₡500.00',
  savedAt: '2026-12-02T20:00:00Z',
};

describe('TarjetaViaje', () => {
  let component: TarjetaViaje;
  let fixture: ComponentFixture<TarjetaViaje>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TarjetaViaje],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(TarjetaViaje);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('trip', VIAJE_CON_COORDENADAS);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra origen, destino, resumen y tarifa del viaje', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Hospital México');
    expect(el.textContent).toContain('Paseo de las Flores');
    expect(el.textContent).toContain('Ruta 0002 → Ruta 0003');
    expect(el.textContent).toContain('₡500.00');
  });

  it('construye el enlace a /planificar/resultado incluyendo las coordenadas guardadas', () => {
    const link = (fixture.nativeElement as HTMLElement).querySelector('a')!;
    const href = link.getAttribute('href')!;

    expect(href).toContain('/planificar/resultado?');
    expect(href).toContain('origin=Hospital%20M%C3%A9xico');
    expect(href).toContain('destination=Paseo%20de%20las%20Flores');
    expect(href).toContain('tripId=trip-uuid-1');
    expect(href).toContain('option=transfer');
    expect(href).toContain('origen_lat=9.9512');
    expect(href).toContain('origen_lon=-84.1135');
    expect(href).toContain('destino_lat=9.9849');
    expect(href).toContain('destino_lon=-84.1113');
  });

  it('omite los parámetros de coordenadas cuando son null', async () => {
    fixture.componentRef.setInput('trip', {
      ...VIAJE_CON_COORDENADAS,
      origenLat: null,
      origenLon: null,
      destinoLat: null,
      destinoLon: null,
    } satisfies ViajeGuardado);
    fixture.detectChanges();
    await fixture.whenStable();

    const href = (fixture.nativeElement as HTMLElement).querySelector('a')!.getAttribute('href')!;

    expect(href).toContain('tripId=trip-uuid-1');
    expect(href).not.toContain('origen_lat');
    expect(href).not.toContain('origen_lon');
    expect(href).not.toContain('destino_lat');
    expect(href).not.toContain('destino_lon');
  });

  it('emite el id del viaje al pulsar el botón de eliminar', () => {
    const removeSpy = vi.fn();
    component.remove.subscribe(removeSpy);

    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    button.click();

    expect(removeSpy).toHaveBeenCalledWith('trip-uuid-1');
  });
});