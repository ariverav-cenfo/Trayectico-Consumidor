
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AsistentePlanificador } from './asistente-planificador';
import { InterpretacionViajeService } from '../../../../../services/interpretacion-viaje.service';
import type {
  InterpretacionViaje,
  LugarInterpretado,
} from '../../../../../interfaces/interpretacion-viaje';
import type { BusquedaReciente } from '../../../../../interfaces/busqueda-reciente';

describe('AsistentePlanificador', () => {
  let fixture: ComponentFixture<AsistentePlanificador>;
  let component: AsistentePlanificador;
  let solicitudes: unknown[];

  const origen: LugarInterpretado = {
    nombre: 'CENFOTEC',
    detalle: 'San José',
    lat: 9.935,
    lon: -84.05,
  };

  const destino: LugarInterpretado = {
    nombre: 'La Sabana',
    detalle: 'Mata Redonda, San José',
    lat: 9.935,
    lon: -84.1,
  };

  const respuestaFinal: InterpretacionViaje = {
    origen,
    destino,
    opciones_origen: [],
    opciones_destino: [],
    pregunta_aclaracion: null,
  };

  beforeEach(async () => {
    solicitudes = [];

    const servicioFalso = {
      interpretar: (solicitud: unknown) => {
        solicitudes.push(solicitud);
        return of(respuestaFinal);
      },
    };

    await TestBed.configureTestingModule({
      imports: [AsistentePlanificador],
      providers: [
        {
          provide: InterpretacionViajeService,
          useValue: servicioFalso,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AsistentePlanificador);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe emitir la búsqueda cuando ambos lugares vienen resueltos', () => {
    let busquedaEmitida: BusquedaReciente | undefined;

    component.search.subscribe((busqueda) => {
      busquedaEmitida = busqueda;
    });

    (
      component as unknown as {
        procesarRespuesta: (respuesta: InterpretacionViaje) => void;
      }
    ).procesarRespuesta(respuestaFinal);

    expect(busquedaEmitida).toEqual({
      origin: origen.nombre,
      destination: destino.nombre,
      coordenadas: {
        origen: { lat: origen.lat, lon: origen.lon },
        destino: { lat: destino.lat, lon: destino.lon },
      },
    });

    expect(solicitudes.length).toBe(0);
  });

  it('debe mostrar las opciones y el mensaje del frontend cuando ambos lugares tienen varias coincidencias', () => {
    const respuesta: InterpretacionViaje = {
      origen: null,
      destino: null,
      opciones_origen: [
        origen,
        { ...origen, nombre: 'CENFOTEC Sede Central' },
      ],
      opciones_destino: [
        destino,
        { ...destino, nombre: 'Parque Metropolitano La Sabana' },
      ],
      pregunta_aclaracion: 'Mensaje de aclaración del backend',
    };

    (
      component as unknown as {
        procesarRespuesta: (respuesta: InterpretacionViaje) => void;
      }
    ).procesarRespuesta(respuesta);

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelectorAll('.grupo-opciones').length,
    ).toBe(2);

    expect(fixture.nativeElement.textContent).toContain(
      'Seleccione el origen y el destino entre las siguientes opciones, o realice una búsqueda nueva.',
    );

    expect(fixture.nativeElement.textContent).not.toContain(
      'Mensaje de aclaración del backend',
    );
  });

  it('no debe mostrar opciones cuando uno de los lugares no tiene coincidencias', () => {
    const respuesta: InterpretacionViaje = {
      origen: null,
      destino: null,
      opciones_origen: [
        origen,
        { ...origen, nombre: 'Otro origen' },
      ],
      opciones_destino: [],
      pregunta_aclaracion: 'Indique cuál es el destino de su viaje.',
    };

    (
      component as unknown as {
        procesarRespuesta: (respuesta: InterpretacionViaje) => void;
      }
    ).procesarRespuesta(respuesta);

    fixture.detectChanges();

    expect(
      fixture.nativeElement.querySelectorAll('.grupo-opciones').length,
    ).toBe(0);

    expect(fixture.nativeElement.textContent).toContain(
      'Indique cuál es el destino de su viaje.',
    );

    expect(solicitudes.length).toBe(0);
  });

  it('debe seleccionar automáticamente las coincidencias únicas y confirmar ambos lugares con el backend', () => {
    let busquedaEmitida: BusquedaReciente | undefined;

    component.search.subscribe((busqueda) => {
      busquedaEmitida = busqueda;
    });

    const respuesta: InterpretacionViaje = {
      origen: null,
      destino: null,
      opciones_origen: [origen],
      opciones_destino: [destino],
      pregunta_aclaracion: null,
    };

    (
      component as unknown as {
        procesarRespuesta: (respuesta: InterpretacionViaje) => void;
      }
    ).procesarRespuesta(respuesta);

    expect(solicitudes.length).toBe(1);

    expect(solicitudes[0]).toEqual({
      origen_seleccionado: {
        nombre: origen.nombre,
        lat: origen.lat,
        lon: origen.lon,
      },
      destino_seleccionado: {
        nombre: destino.nombre,
        lat: destino.lat,
        lon: destino.lon,
      },
    });

    expect(busquedaEmitida?.origin).toBe(origen.nombre);
    expect(busquedaEmitida?.destination).toBe(destino.nombre);
  });
});
