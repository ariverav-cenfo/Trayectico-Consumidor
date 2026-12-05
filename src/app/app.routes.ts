import { Routes } from '@angular/router';
import { adminGuard, usuarioGuard } from './guards/rol.guard';

export const routes: Routes = [
  {
    path: 'admin',
    canMatch: [adminGuard],
    loadChildren: () => import('./areas/admin/admin.routes').then((m) => m.routes),
  },
  {
    path: '',
    loadChildren: () => import('./areas/public/public.routes').then((m) => m.routes),
  },
  {
    // Catálogo de rutas y su detalle: se consultan sin iniciar sesión (SCRUM-118).
    path: '',
    loadChildren: () => import('./areas/user/rutas-publicas.routes').then((m) => m.routes),
  },
  {
    path: '',
    canMatch: [usuarioGuard],
    loadChildren: () => import('./areas/user/user.routes').then((m) => m.routes),
  },
  { path: '**', redirectTo: '/pagina-no-encontrada' },
];
