import { Routes } from '@angular/router';
import { InicioSesion } from './pages/inicio-sesion/inicio-sesion';
import { Inicio } from './pages/inicio/inicio';
import { KalCode } from './pages/kal-code/kal-code';
import { AccesoDenegado } from './pages/acceso-denegado/acceso-denegado';
import { PaginaNoEncontrada } from './pages/pagina-no-encontrada/pagina-no-encontrada';
import { Rutas } from '../user/pages/rutas/rutas';
import { DetalleRuta } from '../user/pages/detalle-ruta/detalle-ruta';
import { Avisos } from '../user/pages/avisos/avisos';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: KalCode },
  { path: 'trayectico', component: Inicio },
  { path: 'iniciar-sesion', component: InicioSesion },
  { path: 'acceso-denegado', component: AccesoDenegado },
  { path: 'pagina-no-encontrada', component: PaginaNoEncontrada },
];
