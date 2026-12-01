import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ParadaRuta } from '../../../../interfaces/parada-ruta';
import { ParadasAdminService } from '../../../../services/paradas-admin.service';

@Component({
  imports: [RouterLink],
  selector: 'app-admin-paradas',
  styleUrl: './admin-paradas.css',
  templateUrl: './admin-paradas.html',
})
export class AdminParadas implements OnInit {
  private readonly paradasService = inject(ParadasAdminService);

  paradas: ParadaRuta[] = [];
  cargando = true;
  error = '';
  mensaje = '';
  desactivandoId: string | number | null = null;

  ngOnInit(): void {
    this.mensaje = window.history.state?.mensaje ?? '';
    this.cargarParadas();
  }

  cargarParadas(): void {
    this.cargando = true;
    this.error = '';
    this.paradasService.listar().subscribe({
      next: (paradas) => {
        this.paradas = paradas;
        this.cargando = false;
      },
      error: (error: Error) => {
        this.error = error.message;
        this.cargando = false;
      },
    });
  }

  desactivar(parada: ParadaRuta): void {
    if (!parada.activa || this.desactivandoId !== null) return;
    const confirmado = window.confirm(
      `¿Desactivar la parada “${parada.name}” (ID ${parada.id})? El registro se conservará en el sistema.`,
    );
    if (!confirmado) return;

    this.desactivandoId = parada.id;
    this.error = '';
    this.mensaje = '';
    this.paradasService.desactivar(String(parada.id)).subscribe({
      next: () => {
        this.desactivandoId = null;
        this.mensaje = `La parada “${parada.name}” fue desactivada.`;
        this.cargarParadas();
      },
      error: (error: Error) => {
        this.desactivandoId = null;
        this.error = error.message;
      },
    });
  }
}
