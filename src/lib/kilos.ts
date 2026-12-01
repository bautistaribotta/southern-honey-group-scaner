const formatoKilos = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Redondea a 2 decimales para evitar restos de punto flotante (0.1 + 0.2). */
export function redondear(valor: number) {
  return Math.round(valor * 100) / 100;
}

/** Peso neto: bruto menos tara. */
export function netoDe(bruto: number, tara: number) {
  return redondear(bruto - tara);
}

/**
 * Lee lo que escribio el usuario en un campo de kilos. Acepta coma o punto
 * como separador decimal. Devuelve null si no es un numero valido.
 */
export function parsearKilos(texto: string): number | null {
  const limpio = texto.trim().replace(/\s/g, '').replace(',', '.');
  if (limpio === '' || !/^\d+(\.\d+)?$/.test(limpio)) return null;
  return redondear(Number(limpio));
}

/** Kilos en formato argentino: 1.234,5 */
export function formatearKilos(valor: number) {
  return formatoKilos.format(valor);
}

/** Kilos para mostrar en un campo editable: sin separador de miles. */
export function kilosParaCampo(valor: number) {
  return String(redondear(valor)).replace('.', ',');
}
