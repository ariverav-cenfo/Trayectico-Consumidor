import { Routes } from '@angular/router';
import { UserLayout } from '../../shared/layout/user-layout/user-layout';
import { Rutas } from './pages/rutas/rutas';
import { DetalleRuta } from './pages/detalle-ruta/detalle-ruta';

/**
 * Rutas del catálogo que se consultan sin iniciar sesión: la lista de rutas y su detalle, con
 * la tarifa (RF-TP-01) y los medios de pago (RF-TP-03). Usan el mismo layout que el área de
 * usuario, pero se cargan sin `usuarioGuard` (SCRUM-118).
 */
export const routes: Routes = [
  {
    path: '',
    component: UserLayout,
    children: [
      { path: 'rutas', component: Rutas },
      { path: 'rutas/:id', component: DetalleRuta },
    ],
  },
];
