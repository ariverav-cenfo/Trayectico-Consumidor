import { Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap } from 'rxjs';

import { RutaService } from '../../../../services/ruta.service';
import type { ValorControlesRuta } from '../../../../interfaces/valor-controles-ruta';
import { Button } from '../../../../shared/ui/button/button';
import { AiMessage } from '../../../../shared/ui/ai-message/ai-message';
import { EncabezadoRuta } from '../../components/detalle-ruta/encabezado-ruta/encabezado-ruta';
import { AvisoRuta } from '../../components/detalle-ruta/aviso-ruta/aviso-ruta';
import { ControlesRuta } from '../../components/detalle-ruta/controles-ruta/controles-ruta';
import {
  ParadasRuta,
  mapearRecorridoParaVista,
} from '../../components/detalle-ruta/paradas-ruta/paradas-ruta';
import { TarifasRuta } from '../../components/detalle-ruta/tarifas-ruta/tarifas-ruta';
import { MapaResultado } from '../../components/resultado-planificador/mapa-resultado/mapa-resultado';
import { DataFooter } from '../../../../shared/layout/data-footer/data-footer';

@Component({
  selector: 'app-detalle-ruta',
  imports: [
    Button,
    AiMessage,
    RouterLink,
    EncabezadoRuta,
    AvisoRuta,
    ControlesRuta,
    ParadasRuta,
    TarifasRuta,
    MapaResultado,
    DataFooter,
  ],
  templateUrl: './detalle-ruta.html',
  styleUrl: './detalle-ruta.css',
})
export class DetalleRuta {
  private readonly transport = inject(RutaService);
  private readonly route = inject(ActivatedRoute);

  protected readonly controls = signal<ValorControlesRuta>({ ramal: '', sentidoRecorrido: '1-2' });

  constructor() {
    effect(() => {
      const ruta = this.current();
      const primerRamal = ruta?.ramales?.[0]?.codigo_ramal ?? '';
      this.controls.set({
        ramal: primerRamal,
        sentidoRecorrido: '1-2',
      });
    });
  }

  /** Actualiza el ramal y sentido elegidos. */
  protected actualizarControles(evento: ValorControlesRuta): void {
    this.controls.set(evento);
  }

  /** Indica si la consulta de la ruta falló por un error distinto de que la ruta no exista. */
  protected readonly errorCarga = signal(false);

  // Petición real a GET /api/rutas/{codigo} (incluye ramales, recorridos, paradas y geometría)
  protected readonly current = toSignal(
    this.route.paramMap.pipe(
      switchMap((params) => {
        this.errorCarga.set(false);
        return this.transport.obtenerRuta(params.get('id')).pipe(
          catchError(() => {
            this.errorCarga.set(true);
            return of(undefined);
          }),
        );
      }),
    ),
  );

  // Petición del aviso activo (depende del ID de la URL)
  protected readonly activeAlert = toSignal(
    this.route.paramMap.pipe(
      switchMap((params) =>
        this.transport.obtenerAvisoActivo(params.get('id')).pipe(
          catchError(() => of(undefined)),
        ),
      ),
    ),
    { initialValue: undefined },
  );

/** Recorrido real del backend correspondiente al ramal y sentido seleccionados. */
  protected readonly recorridoActual = computed(() => {
    const ruta = this.current();
    const { ramal: ramalSeleccionado, sentidoRecorrido } = this.controls();

    if (!ruta?.ramales?.length || !sentidoRecorrido) {
      return undefined;
    }

    const clave = ramalSeleccionado.trim();
    const ramal = clave
      ? ruta.ramales.find(
          (r) =>
            r.codigo_ramal.trim() === clave ||
            r.nombre_ramal.trim() === clave,
        )
      : ruta.ramales[0];

    if (!ramal?.recorridos?.length) {
      return undefined;
    }

    return (
      ramal.recorridos.find(
        (rec) => rec.sentido_recorrido === sentidoRecorrido && rec.activo,
      ) ?? ramal.recorridos.find((rec) => rec.sentido_recorrido === sentidoRecorrido)
    );
  });

  /** Paradas reales para <app-paradas-ruta [stops]="stops()" /> */
  protected readonly stops = computed(
    () => mapearRecorridoParaVista(this.recorridoActual()).paradas,
  );
}