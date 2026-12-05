import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { Perfil } from './perfil';
import { SesionService } from '../../../../services/sesion.service';

/** Sesión simulada: el Perfil solo lee nombre, usuario, esAdmin y activa. */
const sesionFalsa = {
  nombre: signal<string | null>('Isayana Murillo Calderón'),
  usuario: signal<{ correo: string; rol: 'ADMIN' | 'USUARIO' } | null>({
    correo: 'isa@ucenfotec.ac.cr',
    rol: 'USUARIO',
  }),
  esAdmin: signal(false),
  activa: signal(true),
  cerrarSesion: vi.fn(),
};

describe('Perfil', () => {
  let component: Perfil;
  let fixture: ComponentFixture<Perfil>;

  beforeEach(async () => {
    sesionFalsa.nombre.set('Isayana Murillo Calderón');
    sesionFalsa.esAdmin.set(false);

    await TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SesionService, useValue: sesionFalsa }],
      imports: [Perfil],
    }).compileComponents();

    fixture = TestBed.createComponent(Perfil);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra el nombre, el correo, las iniciales y el rol de la sesión', () => {
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Isayana Murillo Calderón');
    expect(texto).toContain('isa@ucenfotec.ac.cr');
    expect(texto).toContain('IM');
    expect(texto).toContain('Rol: Usuario');
    expect(texto).not.toContain('Perfil de ejemplo');
    expect(texto).not.toContain('[Nombre de usuario]');
  });

  it('muestra el rol de administrador y usa el correo si el token no trae nombre', async () => {
    sesionFalsa.nombre.set(null);
    sesionFalsa.esAdmin.set(true);
    await fixture.whenStable();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Rol: Administrador');
    expect(texto).toContain('isa@ucenfotec.ac.cr');
  });
});
