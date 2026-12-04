import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { Rol, RolService } from '../services/rol.service';
import { adminGuard, usuarioGuard } from './rol.guard';
import { routes } from '../app.routes';

describe('Guards de rol', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it.each<[Rol, true | string, true | string]>([
    ['publico', '/', '/'],
    ['usuario', true, '/acceso-denegado'],
    ['admin', true, true],
  ])('aplica los permisos del rol %s', (rol, resultadoUsuario, resultadoAdmin) => {
    TestBed.inject(RolService).simular(rol);
    const router = TestBed.inject(Router);
    const snapshot = router.routerState.snapshot;

    const resultados = TestBed.runInInjectionContext(() => [
      usuarioGuard({ path: '' }, [], snapshot.root),
      adminGuard({ path: 'admin' }, [], snapshot.root),
    ]);

    expect(
      resultados.map((resultado) =>
        resultado instanceof UrlTree ? router.serializeUrl(resultado) : resultado,
      ),
    ).toEqual([resultadoUsuario, resultadoAdmin]);
  });

  it.each<Rol>(['usuario', 'admin'])(
    'permite navegar a /historial cuando el rol es %s',
    async (rol) => {
      TestBed.inject(RolService).simular(rol);
      const router = TestBed.inject(Router);

      await router.navigateByUrl('/historial');

      expect(router.url).toBe('/historial');
    },
  );

  it('impide navegar a /historial cuando el rol es publico y redirige al inicio', async () => {
    TestBed.inject(RolService).simular('publico');
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/historial');

    expect(router.url).toBe('/');
  });
});