import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavigationBar } from '../navigation-bar/navigation-bar';
import { TopBar } from '../top-bar/top-bar';
import { HamburgerMenu } from '../../../areas/user/components/hamburger-menu/hamburger-menu';
import { SesionService } from '../../../services/sesion.service';

@Component({
  selector: 'app-user-layout',
  host: { class: 'user-area' },
  imports: [RouterOutlet, NavigationBar, TopBar, HamburgerMenu],
  template: `
    <app-hamburger-menu [userName]="nombreUsuario()" />
    <div class="user-content"><router-outlet /></div>
    <app-navigation-bar />
  `,
  styles: `
    :host {
      display: block;
    }
    .user-content {
      padding-bottom: calc(82px + env(safe-area-inset-bottom, 0px));
    }
  `,
})
export class UserLayout {
  private readonly sesion = inject(SesionService);

  /** Nombre de la cuenta de Google para el menú; si el token no lo trae, se usa el correo. */
  protected readonly nombreUsuario = computed(
    () => this.sesion.nombre() ?? this.sesion.usuario()?.correo ?? '',
  );
}
