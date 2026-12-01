import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { ParadaPayload } from '../../../../interfaces/parada-ruta';
import { ParadasAdminService } from '../../../../services/paradas-admin.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-admin-formulario-parada',
  styleUrl: './admin-formulario-parada.css',
  templateUrl: './admin-formulario-parada.html',
})
export class AdminFormularioParada implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly paradasService = inject(ParadasAdminService);

  parada: ParadaPayload = { id: '', name: '', latitud: 0, longitud: 0 };
  editando = false;
  cargando = false;
  guardando = false;
  error = '';
  mensaje = '';

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id || id === 'nueva') return;

    this.editando = true;
    this.cargando = true;
    this.paradasService.obtener(id).subscribe({
      next: (parada) => {
        this.parada = {
          id: String(parada.id),
          name: parada.name,
          latitud: parada.latitud ?? 0,
          longitud: parada.longitud ?? 0,
        };
        this.cargando = false;
      },
      error: (error: Error) => {
        this.error = error.message;
        this.cargando = false;
      },
    });
  }

  guardar(): void {
    this.error = '';
    this.mensaje = '';
    if (!this.formularioValido()) return;

    const accion = this.editando ? 'actualizar' : 'registrar';
    const confirmado = window.confirm(
      `¿Confirmas ${accion} la parada “${this.parada.name.trim()}” con identificador ${this.parada.id.trim()}? Se validará contra la información oficial del CTP antes de guardar.`,
    );
    if (!confirmado) return;

    this.guardando = true;
    const payload: ParadaPayload = {
      id: this.parada.id.trim(),
      name: this.parada.name.trim(),
      latitud: Number(this.parada.latitud),
      longitud: Number(this.parada.longitud),
    };

    this.paradasService.validarContraCtp(payload).subscribe({
      next: (resultado) => {
        if (!resultado.valida) {
          this.error = resultado.mensaje ?? 'La información no pudo validarse contra el CTP. No se guardó la parada.';
          this.guardando = false;
          return;
        }

        const operacion = this.editando
          ? this.paradasService.actualizar(payload.id, payload)
          : this.paradasService.crear(payload);
        operacion.subscribe({
          next: () => {
            this.router.navigate(['/admin/paradas'], {
              state: { mensaje: `Parada “${payload.name}” ${this.editando ? 'actualizada' : 'registrada'} correctamente.` },
            });
          },
          error: (error: Error) => {
            this.error = error.message;
            this.guardando = false;
          },
        });
      },
      error: (error: Error) => {
        this.error = error.message;
        this.guardando = false;
      },
    });
  }

  private formularioValido(): boolean {
    const latitud = Number(this.parada.latitud);
    const longitud = Number(this.parada.longitud);
    if (!this.parada.id.trim() || !this.parada.name.trim()) {
      this.error = 'Completa el identificador y el nombre de la parada.';
      return false;
    }
    if (!Number.isFinite(latitud) || latitud < -90 || latitud > 90) {
      this.error = 'Ingresa una latitud válida entre -90 y 90.';
      return false;
    }
    if (!Number.isFinite(longitud) || longitud < -180 || longitud > 180) {
      this.error = 'Ingresa una longitud válida entre -180 y 180.';
      return false;
    }
    return true;
  }
}
