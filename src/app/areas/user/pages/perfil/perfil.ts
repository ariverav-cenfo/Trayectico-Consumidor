import { Component, computed, inject } from '@angular/core';
import { AiMessage } from '../../../../shared/ui/ai-message/ai-message';
import { ResumenPerfil } from '../../components/perfil/resumen-perfil/resumen-perfil';
import { DatosPerfil } from '../../components/perfil/datos-perfil/datos-perfil';
import { AccionesPerfil } from '../../components/perfil/acciones-perfil/acciones-perfil';
import { SesionService } from '../../../../services/sesion.service';

/**
 * Pantalla de perfil del usuario: muestra los datos de su cuenta de Google
 * tomados de la sesión activa.
 */
@Component({
  selector: 'app-perfil',
  imports: [AiMessage, ResumenPerfil, DatosPerfil, AccionesPerfil],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
})
export class Perfil {
  private readonly sesion = inject(SesionService);

  /** Nombre de la cuenta de Google; si el token no lo trae, se usa el correo. */
  protected readonly nombre = computed(
    () => this.sesion.nombre() ?? this.sesion.usuario()?.correo ?? '',
  );

  /** Correo de la cuenta de Google. */
  protected readonly correo = computed(() => this.sesion.usuario()?.correo ?? '');

  /** Rol en texto para mostrar. */
  protected readonly rol = computed(() => (this.sesion.esAdmin() ? 'Administrador' : 'Usuario'));

  /** Iniciales para el avatar: primera letra de las dos primeras palabras del nombre. */
  protected readonly iniciales = computed(() =>
    this.nombre()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((palabra) => palabra[0].toUpperCase())
      .join(''),
  );
}
