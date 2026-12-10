import type { Tambor, TipoCarga } from '@/db/repositorio';
import { CALIDADES, type CodigoCalidad } from '@/lib/calidades';
import { netoDe, redondear } from '@/lib/kilos';

/*
 * Precios de una carga: uno por kilo para cada calidad. Son opcionales: lo que
 * no se carga aca se completa al importar la carga en el sistema web.
 */
export type Precios = Partial<Record<CodigoCalidad, number>>;

export type EstadoPago = 'no_pagada' | 'parcial' | 'pagada';

export const TITULO_ESTADO_PAGO: Record<EstadoPago, string> = {
  no_pagada: 'No pagada',
  parcial: 'Pago parcial',
  pagada: 'Pagada',
};

/** Importe de un tambor, en centavos enteros para que de lo mismo que el sistema web. */
export function importeDe(neto: number, precio: number) {
  return Math.round((Math.round(neto * 100) * Math.round(precio * 100)) / 100) / 100;
}

/** Importe de un tambor con los precios de su carga; null si falta el de su calidad. */
export function importeTambor(
  tambor: Pick<Tambor, 'bruto' | 'tara' | 'calidad'>,
  precios: Precios
): number | null {
  const precio = tambor.calidad ? precios[tambor.calidad] : undefined;
  return precio === undefined ? null : importeDe(netoDe(tambor.bruto, tambor.tara), precio);
}

export type GrupoPrecio = {
  codigo: CodigoCalidad;
  titulo: string;
  neto: number;
  /** Suma de los importes de sus tambores; null si falta el precio */
  importe: number | null;
};

/** Las calidades que tiene cargadas la carga, con sus kilos y su importe. */
export function gruposPorCalidad(
  tipo: TipoCarga,
  tambores: Tambor[],
  precios: Precios
): GrupoPrecio[] {
  return CALIDADES[tipo].flatMap(({ codigo, titulo }) => {
    const propios = tambores.filter((tambor) => tambor.calidad === codigo);
    if (propios.length === 0) return [];
    const neto = redondear(propios.reduce((suma, t) => suma + netoDe(t.bruto, t.tara), 0));
    const importe =
      precios[codigo] === undefined
        ? null
        : redondear(propios.reduce((suma, t) => suma + (importeTambor(t, precios) ?? 0), 0));
    return [{ codigo, titulo, neto, importe }];
  });
}

/** Total a pagar por la carga; null si no hay tambores o a alguno le falta el precio. */
export function totalCarga(tambores: Tambor[], precios: Precios): number | null {
  if (tambores.length === 0) return null;
  let total = 0;
  for (const tambor of tambores) {
    const importe = importeTambor(tambor, precios);
    if (importe === null) return null;
    total += importe;
  }
  return redondear(total);
}

/** Estado de pago segun lo entregado; sin total solo se sabe si se entrego algo. */
export function estadoPago(total: number | null, entrega: number | null): EstadoPago {
  if (!entrega) return 'no_pagada';
  return total !== null && entrega >= total ? 'pagada' : 'parcial';
}
