import { Component, input } from '@angular/core';

/** Tarjeta con el avatar, el nombre, el correo y el rol del usuario. */
@Component({
  selector: 'app-resumen-perfil',
  imports: [],
  templateUrl: './resumen-perfil.html',
  styles: ':host { display: block; }',
})
export class ResumenPerfil {
  readonly name = input.required<string>();
  readonly email = input.required<string>();
  readonly initials = input.required<string>();
  /** Rol en texto: "Usuario" o "Administrador". */
  readonly rol = input('Usuario');
}
