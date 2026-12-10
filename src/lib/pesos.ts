import { redondear } from '@/lib/kilos';

const formatoPesos = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Monto en formato argentino: $ 1.234,50 */
export function formatearPesos(valor: number) {
  return `$ ${formatoPesos.format(valor)}`;
}

/**
 * Lee un monto escrito por el usuario. El punto seguido de tres digitos es
 * separador de miles ("1.500" son mil quinientos, no uno y medio); si no, el
 * punto y la coma valen como decimal, hasta 2 digitos. Devuelve null si no es
 * un monto valido.
 */
export function parsearPesos(texto: string): number | null {
  const limpio = texto.trim().replace(/[\s$]/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(limpio)) {
    return redondear(Number(limpio.replace(/\./g, '').replace(',', '.')));
  }
  if (!/^\d+([.,]\d{1,2})?$/.test(limpio)) return null;
  return redondear(Number(limpio.replace(',', '.')));
}

/** Monto para mostrar en un campo editable: sin separador de miles. */
export function pesosParaCampo(valor: number) {
  return String(redondear(valor)).replace('.', ',');
}
