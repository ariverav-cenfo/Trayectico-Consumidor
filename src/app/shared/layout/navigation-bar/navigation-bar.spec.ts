import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavigationBar } from './navigation-bar';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { SesionService } from '../../../services/sesion.service';

describe('NavigationBar', () => {
  let component: NavigationBar;
  let fixture: ComponentFixture<NavigationBar>;
  let sesionActiva: ReturnType<typeof signal<boolean>>;

  beforeEach(async () => {
    sesionActiva = signal(false);

    await TestBed.configureTestingModule({
      imports: [NavigationBar],
      providers: [
        provideRouter([]),
        {
          provide: SesionService,
          useValue: {
            activa: sesionActiva.asReadonly(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NavigationBar);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('oculta la pestaña Historial y ajusta la grilla a 4 columnas cuando no hay sesión activa', () => {
    const el = fixture.nativeElement as HTMLElement;
    const nav = el.querySelector('nav')!;
    const links = Array.from(el.querySelectorAll('a'));

    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/planificar',
      '/rutas',
      '/avisos',
      '/perfil',
    ]);
    expect(el.querySelector('a[href="/historial"]')).toBeNull();
    expect(nav.classList.contains('grid-cols-4')).toBe(true);
    expect(nav.classList.contains('grid-cols-5')).toBe(false);
  });

  it('muestra la pestaña Historial y usa 5 columnas cuando el usuario inicia sesión', async () => {
    sesionActiva.set(true);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const nav = el.querySelector('nav')!;
    const links = Array.from(el.querySelectorAll('a'));

    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/planificar',
      '/rutas',
      '/avisos',
      '/historial',
      '/perfil',
    ]);
    expect(el.querySelector('a[href="/historial"]')?.textContent).toContain('Historial');
    expect(nav.classList.contains('grid-cols-5')).toBe(true);
    expect(nav.classList.contains('grid-cols-4')).toBe(false);
  });
});
