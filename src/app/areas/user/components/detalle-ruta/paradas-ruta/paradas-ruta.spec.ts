import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ParadasRuta, mapearRecorridoParaVista } from './paradas-ruta';
import type { ParadaRuta } from '../../../../../interfaces/parada-ruta';
import type { Recorrido } from '../../../../../interfaces/recorrido';

describe('ParadasRuta', () => {
  let fixture: ComponentFixture<ParadasRuta>;
  let host: HTMLElement;

  const crearParadas = (cantidad: number): ParadaRuta[] =>
    Array.from({ length: cantidad }, (_, i) => ({
      id: i + 1,
      name: `Parada ${i + 1}`,
    }));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ParadasRuta],
    }).compileComponents();

    fixture = TestBed.createComponent(ParadasRuta);
    host = fixture.nativeElement as HTMLElement;
  });

  it('debe mostrar mensaje vacío cuando no hay paradas', () => {
    fixture.componentRef.setInput('stops', []);
    fixture.detectChanges();

    const rows = host.querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('No hay paradas registradas');
    expect(host.querySelector('button.load')).toBeNull();
  });

  it('debe mostrar todas las paradas sin botón cuando son 4 o menos', () => {
    fixture.componentRef.setInput('stops', crearParadas(3));
    fixture.detectChanges();

    const rows = host.querySelectorAll('tbody tr');
    expect(rows.length).toBe(3);
    expect(rows[0].textContent).toContain('1');
    expect(rows[0].textContent).toContain('Parada 1');
    expect(host.querySelector('button.load')).toBeNull();
  });

  it('debe mostrar solo las primeras 4 paradas por defecto y expandir al hacer clic', () => {
    fixture.componentRef.setInput('stops', crearParadas(6));
    fixture.detectChanges();

    expect(host.querySelectorAll('tbody tr').length).toBe(4);

    const button = host.querySelector('button.load') as HTMLButtonElement;
    expect(button).toBeTruthy();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.textContent).toContain('Ver las 6 paradas');

    button.click();
    fixture.detectChanges();

    expect(host.querySelectorAll('tbody tr').length).toBe(6);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.textContent).toContain('Ver menos paradas');

    button.click();
    fixture.detectChanges();

    expect(host.querySelectorAll('tbody tr').length).toBe(4);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('mapearRecorridoParaVista', () => {
  it('debe devolver arreglos vacíos si el recorrido es nulo o indefinido', () => {
    expect(mapearRecorridoParaVista(null)).toEqual({ paradas: [], trazadoLatLng: [] });
    expect(mapearRecorridoParaVista(undefined)).toEqual({ paradas: [], trazadoLatLng: [] });
  });

  it('debe mapear las paradas e invertir las coordenadas GeoJSON [lon, lat] a [lat, lon]', () => {
    const recorridoMock: Recorrido = {
      codigo_recorrido: '0010-A-1',
      sentido_recorrido: '1-2',
      activo: true,
      paradas: [
        {
          codigo_parada_recorrido: 'PBA-10102-035',
          nombre_parada_recorrido: 'TERMINAL LA PEREGRINA SAN JOSÉ',
          lat_parada_recorrido: 9.935263,
          lon_parada_recorrido: -84.081565,
        },
      ],
      geometria: {
        type: 'LineString',
        coordinates: [[-84.102372, 9.954609]],
      },
    };

    const resultado = mapearRecorridoParaVista(recorridoMock);

    expect(resultado.paradas).toEqual([
      {
        id: 1,
        codigo: 'PBA-10102-035',
        name: 'TERMINAL LA PEREGRINA SAN JOSÉ',
        lat: 9.935263,
        lon: -84.081565,
      },
    ]);
    expect(resultado.trazadoLatLng).toEqual([[9.954609, -84.102372]]);
  });
});