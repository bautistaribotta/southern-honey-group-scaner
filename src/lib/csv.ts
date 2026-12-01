import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { Carga, Tambor } from '@/db/repositorio';
import { netoDe } from '@/lib/kilos';

/*
 * Formato del CSV (version 1). Si se cambia, hay que actualizar tambien la
 * importacion del sistema web y la seccion "Formato del CSV" del README.
 *
 * - Codificacion UTF-8 con BOM, para que Excel muestre bien las tildes.
 * - Separador de columnas: punto y coma. Separador decimal: coma. Es lo que
 *   espera Excel configurado en espanol (Argentina).
 * - Fin de linea CRLF.
 * - Una fila por tambor; los datos de la carga se repiten en cada fila.
 * - fecha en AAAA-MM-DD; kilos sin separador de miles, hasta 2 decimales.
 */
export const COLUMNAS_CSV = [
  'usuario',
  'fecha',
  'cliente',
  'tipo',
  'codigo',
  'peso_bruto_kg',
  'tara_kg',
  'peso_neto_kg',
] as const;

const SEPARADOR = ';';

function celda(valor: string) {
  // Se encomilla si el texto trae separador, comillas o saltos de linea
  return /[;"\r\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

function kilos(valor: number) {
  return String(valor).replace('.', ',');
}

export function generarCsv(carga: Carga, tambores: Tambor[]) {
  const filas = tambores.map((tambor) =>
    [
      carga.usuario,
      carga.fecha,
      carga.cliente,
      carga.tipo,
      tambor.codigo,
      kilos(tambor.bruto),
      kilos(tambor.tara),
      kilos(netoDe(tambor.bruto, tambor.tara)),
    ]
      .map(celda)
      .join(SEPARADOR)
  );

  return '\uFEFF' + [COLUMNAS_CSV.join(SEPARADOR), ...filas].join('\r\n') + '\r\n';
}

/** Nombre de archivo sin tildes ni espacios: carga_<cliente>_<fecha>.csv */
function nombreArchivo(carga: Carga) {
  const cliente = carga.cliente
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return `carga_${cliente || 'sin-cliente'}_${carga.fecha}.csv`;
}

/**
 * Escribe el CSV en la cache del telefono y abre el menu de compartir del
 * sistema (WhatsApp, mail, Archivos, Drive, etc.).
 */
export async function compartirCarga(carga: Carga, tambores: Tambor[]) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Este dispositivo no permite compartir archivos.');
  }

  const archivo = new File(Paths.cache, nombreArchivo(carga));
  if (archivo.exists) archivo.delete();
  archivo.create();
  archivo.write(generarCsv(carga, tambores));

  await Sharing.shareAsync(archivo.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle: 'Exportar carga',
  });
}
