import { Component, OnInit, computed, inject, signal } from '@angular/core';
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

  readonly paradas = signal<ParadaRuta[]>([]);
  readonly filtro = signal('');
  readonly estadoFiltro = signal<'todas' | 'activas' | 'inactivas'>('todas');
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly actualizandoId = signal<string | number | null>(null);

  readonly paradasFiltradas = computed(() => {
    const texto = this.filtro().trim().toLowerCase();
    const estado = this.estadoFiltro();
    return this.paradas().filter((parada) => {
      const coincideTexto = !texto ||
        String(parada.id).toLowerCase().includes(texto) ||
        parada.name.toLowerCase().includes(texto);
      const coincideEstado = estado === 'todas' ||
        (estado === 'activas' && parada.activa === true) ||
        (estado === 'inactivas' && parada.activa === false);
      return coincideTexto && coincideEstado;
    });
  });

  ngOnInit(): void {
    this.cargarParadas();
  }

  cargarParadas(): void {
    this.cargando.set(true);
    this.error.set('');
    this.paradasService.listar().subscribe({
      next: (paradas) => {
        this.paradas.set(paradas);
        this.cargando.set(false);
      },
      error: (error: Error) => {
        this.error.set(error.message);
        this.cargando.set(false);
      },
    });
  }

  onBuscar(event: Event): void {
    this.filtro.set((event.target as HTMLInputElement).value);
  }

  cambiarEstado(parada: ParadaRuta): void {
    if (this.actualizandoId() !== null || parada.activa == null) return;
    const nuevoEstado = !parada.activa;
    const accion = nuevoEstado ? 'activar' : 'desactivar';
    if (!window.confirm(`¿Deseas ${accion} la parada “${parada.name}” (ID ${parada.id})?`)) return;

    this.actualizandoId.set(parada.id);
    this.error.set('');
    this.mensaje.set('');
    this.paradasService.cambiarEstado(String(parada.id), nuevoEstado).subscribe({
      next: () => {
        this.paradas.update((lista) =>
          lista.map((item) =>
            String(item.id) === String(parada.id) ? { ...item, activa: nuevoEstado } : item,
          ),
        );
        this.actualizandoId.set(null);
        this.mensaje.set(`La parada “${parada.name}” fue ${nuevoEstado ? 'activada' : 'desactivada'} correctamente.`);
      },
      error: (error: Error) => {
        this.error.set(error.message);
        this.actualizandoId.set(null);
      },
    });
  }
}
