import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Historial } from './historial';
import { ViajeGuardado } from '../../../../interfaces/viaje-guardado';
import { signal } from '@angular/core';
import { HistorialViajesService } from '../../../../services/historial-viajes.service';
import { ListaViajes } from '../../components/historial/lista-viajes/lista-viajes';
import { AccionesHistorial } from '../../components/historial/acciones-historial/acciones-historial';
import { By } from '@angular/platform-browser';

const MOCK_TRIPS: ViajeGuardado[] = [
  {
    id: 'trip-1',
    origin: 'San José',
    destination: 'Heredia',
    origenLat: 9.9325,
    origenLon: -84.0796,
    destinoLat: 9.9981,
    destinoLon: -84.117,
    option: 'direct',
    summary: 'Ruta 400',
    price: '₡650.00',
    savedAt: '2026-12-02T18:00:00Z',
  },
  {
    id: 'trip-2',
    origin: 'Cartago',
    destination: 'San Pedro',
    origenLat: 9.8644,
    origenLon: -83.9194,
    destinoLat: 9.9333,
    destinoLon: -84.0507,
    option: 'transfer',
    summary: 'Ruta 300 → Ruta 05',
    price: '₡950.00',
    savedAt: '2026-12-01T14:30:00Z',
  },
];

describe('Historial', () => {
  let component: Historial;
  let fixture: ComponentFixture<Historial>;
  let tripsSignal: ReturnType<typeof signal<ViajeGuardado[]>>;
  let cargandoSignal: ReturnType<typeof signal<boolean>>;
  let eliminarSpy: ReturnType<typeof vi.fn>;
  let limpiarSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    tripsSignal = signal<ViajeGuardado[]>([]);
    cargandoSignal = signal<boolean>(false);
    eliminarSpy = vi.fn();
    limpiarSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [Historial],
      providers: [
        provideRouter([]),
        {
          provide: HistorialViajesService,
          useValue: {
            trips: tripsSignal.asReadonly(),
            cargando: cargandoSignal.asReadonly(),
            eliminar: eliminarSpy,
            limpiar: limpiarSpy,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Historial);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra el indicador de carga y oculta la lista mientras cargando() es true', async () => {
    cargandoSignal.set(true);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Cargando historial...');
    expect(el.querySelector('app-lista-viajes')).toBeNull();
    expect(el.querySelector('app-acciones-historial')).toBeNull();
  });

  it('muestra la lista de viajes del usuario sin el aviso de historial de demostración', async () => {
    tripsSignal.set(MOCK_TRIPS);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.example')).toBeNull();

    const listaDebug = fixture.debugElement.query(By.directive(ListaViajes));
    expect(listaDebug).not.toBeNull();
    expect((listaDebug.componentInstance as ListaViajes).trips()).toEqual(MOCK_TRIPS);

    const accionesDebug = fixture.debugElement.query(By.directive(AccionesHistorial));
    expect((accionesDebug.componentInstance as AccionesHistorial).hasTrips()).toBe(true);
  });

  it('delega eliminar y limpiar al servicio cuando los componentes hijos emiten los eventos', async () => {
    tripsSignal.set(MOCK_TRIPS);
    fixture.detectChanges();
    await fixture.whenStable();

    const lista = fixture.debugElement.query(By.directive(ListaViajes))
      .componentInstance as ListaViajes;
    lista.remove.emit('trip-1');
    expect(eliminarSpy).toHaveBeenCalledWith('trip-1');

    const acciones = fixture.debugElement.query(By.directive(AccionesHistorial))
      .componentInstance as AccionesHistorial;
    acciones.clear.emit();
    expect(limpiarSpy).toHaveBeenCalledTimes(1);
  });
});
