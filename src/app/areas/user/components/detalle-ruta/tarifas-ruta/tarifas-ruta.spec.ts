import { TestBed } from '@angular/core/testing';
import type { RutaConRamales } from '../../../../../interfaces/ruta';
import type { Ramal } from '../../../../../interfaces/ramal';
import { TarifasRuta } from './tarifas-ruta';

/** Ramal de prueba con la tarifa y el medio de pago indicados. */
function ramal(
  codigo: string,
  nombre: string,
  tarifa: Ramal['tarifa'],
  aceptaPagoElectronico: Ramal['acepta_pago_electronico'] = null,
): Ramal {
  return {
    codigo_ramal: codigo,
    nombre_ramal: nombre,
    tarifa,
    acepta_pago_electronico: aceptaPagoElectronico,
    recorridos: [],
  };
}

/** Crea el componente con la ruta indicada y devuelve su elemento. */
async function mostrar(ramales: Ramal[]): Promise<HTMLElement> {
  const ruta: RutaConRamales = { codigo_ruta: '0002', nombre_ruta: 'SAN JOSÉ - SABANA', ramales };
  const fixture = TestBed.createComponent(TarifasRuta);
  fixture.componentRef.setInput('route', ruta);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

/** Texto de la columna indicada en cada fila, sin espacios repetidos. */
function columna(element: HTMLElement, numero: number): string[] {
  return [...element.querySelectorAll('tbody tr')].map((fila) =>
    (fila.querySelector(`td:nth-child(${numero})`)!.textContent ?? '').replace(/\s+/g, ' ').trim(),
  );
}

/** Texto de la celda de tarifa de cada fila. */
const tarifas = (element: HTMLElement) => columna(element, 2);

/** Texto de la celda de medio de pago de cada fila. */
const mediosDePago = (element: HTMLElement) => columna(element, 3);

describe('TarifasRuta', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [TarifasRuta] }));

  it('muestra la tarifa exacta de cada ramal en colones', async () => {
    const element = await mostrar([
      ramal('0002-A', 'SABANA CEMENTERIO', { monto_colones: 240, exacta: true }),
      ramal('0002-B', 'LA PITAHAYA', { monto_colones: 240, exacta: true }),
    ]);

    expect(tarifas(element)).toEqual(['₡240,00', '₡240,00']);
    expect(element.textContent).not.toContain('viaje completo');
  });

  it('muestra "Tarifa no disponible" en el ramal sin tarifa, sin ningún monto', async () => {
    const element = await mostrar([
      ramal('0016-A', 'SIN TARIFA', null),
      ramal('0016-B', 'CON TARIFA', { monto_colones: 250, exacta: true }),
    ]);

    expect(tarifas(element)).toEqual(['Tarifa no disponible', '₡250,00']);
  });

  it('marca la tarifa de viaje completo cuando no es exacta y explica qué significa', async () => {
    const element = await mostrar([ramal('0009-A', 'VARIAS FRACCIONES', { monto_colones: 650, exacta: false })]);

    expect(tarifas(element)).toEqual(['₡650,00 · viaje completo']);
    expect(element.textContent).toContain('puede pagar menos según dónde suba y baje');
  });

  it('indica que la tarifa y el medio de pago no están disponibles si la ruta no tiene ramales', async () => {
    const element = await mostrar([]);

    expect(element.querySelector('tbody')!.textContent).toContain('Tarifa y medio de pago no disponibles');
    expect(element.textContent).not.toContain('₡');
  });

  it('muestra el medio de pago registrado de cada ramal (RF-TP-03)', async () => {
    const element = await mostrar([
      ramal('0002-A', 'CON PAGO ELECTRONICO', { monto_colones: 240, exacta: true }, true),
      ramal('0002-B', 'SOLO EFECTIVO', { monto_colones: 240, exacta: true }, false),
    ]);

    expect(mediosDePago(element)).toEqual(['Efectivo y tarjeta sin contacto (SINPE-TP)', 'Solo efectivo']);
  });

  it('indica que el medio de pago no está disponible si el ramal no lo tiene registrado', async () => {
    const element = await mostrar([
      ramal('0016-A', 'SIN MEDIO DE PAGO', { monto_colones: 250, exacta: true }, null),
      ramal('0016-B', 'SOLO EFECTIVO', null, false),
    ]);

    expect(mediosDePago(element)).toEqual(['Medio de pago no disponible', 'Solo efectivo']);
  });

  it('aclara que la aplicación solo informa y no procesa pagos', async () => {
    const element = await mostrar([ramal('0002-A', 'SABANA CEMENTERIO', null, true)]);

    expect(element.textContent).toContain('no procesa pagos ni pide datos bancarios');
    expect(element.querySelector('input, form')).toBeNull();
  });
});
