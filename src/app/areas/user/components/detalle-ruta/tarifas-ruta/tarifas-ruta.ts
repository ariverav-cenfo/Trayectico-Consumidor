import type { RutaConRamales } from '../../../../../interfaces/ruta';
import { Component, computed, input } from '@angular/core';

/** Formato de colones costarricenses, por ejemplo "₡240,00". */
const COLONES = new Intl.NumberFormat('es-CR', { style: 'currency', currency: 'CRC' });

/**
 * Tarifas de ARESEP (RF-TP-01) y medios de pago (RF-TP-03) de cada ramal de la ruta. Si un ramal
 * no tiene una tarifa validada o un medio de pago registrado, muestra que no está disponible en
 * lugar de un dato supuesto. Solo informa: no pide datos bancarios ni procesa pagos.
 */
@Component({
  selector: 'app-tarifas-ruta',
  templateUrl: './tarifas-ruta.html',
  styles: ':host { display: block; }',
})
export class TarifasRuta {
  readonly route = input.required<RutaConRamales>();

  /** Indica si algún ramal muestra la tarifa del viaje completo en lugar de una tarifa exacta. */
  protected readonly hayTarifaViajeCompleto = computed(() =>
    this.route().ramales.some((ramal) => ramal.tarifa && !ramal.tarifa.exacta),
  );

  /**
   * Da formato de colones a un monto.
   *
   * @param monto Monto en colones.
   * @returns El monto con el símbolo y los separadores de Costa Rica.
   */
  protected formatearColones(monto: number): string {
    return COLONES.format(monto);
  }

  /**
   * Describe los medios de pago que acepta un ramal.
   *
   * @param aceptaPagoElectronico Dato del ramal: `true`, `false` o `null` si no está registrado.
   * @returns El texto del medio de pago, o `null` si no está registrado.
   */
  protected medioDePago(aceptaPagoElectronico: boolean | null): string | null {
    if (aceptaPagoElectronico === true) {
      return 'Efectivo y tarjeta sin contacto (SINPE-TP)';
    }
    if (aceptaPagoElectronico === false) {
      return 'Solo efectivo';
    }
    return null;
  }
}
