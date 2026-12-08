import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { HamburgerMenu } from './hamburger-menu';
import { SesionService } from '../../../../services/sesion.service';

/** Sesión simulada: el menú solo la usa a través del botón de cerrar sesión. */
const sesionFalsa = {
  activa: signal(true),
  cerrarSesion: vi.fn(),
};

describe('HamburgerMenu', () => {
  let fixture: ComponentFixture<HamburgerMenu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HamburgerMenu],
      providers: [provideRouter([]), { provide: SesionService, useValue: sesionFalsa }],
    }).compileComponents();

    fixture = TestBed.createComponent(HamburgerMenu);
  });

  it('muestra el nombre de la cuenta y sus iniciales', () => {
    fixture.componentRef.setInput('userName', 'Isayana Murillo Calderón');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.user strong')?.textContent).toBe('Isayana Murillo Calderón');
    expect(element.querySelector('.avatar')?.textContent?.trim()).toBe('IM');
  });

  it('no muestra el bloque de usuario ni «Nombre de usuario» sin nombre', () => {
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.user')).toBeNull();
    expect(element.textContent).not.toContain('Nombre de usuario');
  });
});
