import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { Carga, Tambor } from '@/db/repositorio';
import { netoDe } from '@/lib/kilos';

/*
 * Formato del CSV (version 2). Si se cambia, hay que actualizar tambien la
 * importacion del sistema web y la seccion "Formato del CSV" del README.
 *
 * - Codificacion UTF-8 con BOM, para que Excel muestre bien las tildes.
 * - Separador de columnas: punto y coma. Separador decimal: coma. Es lo que
 *   espera Excel configurado en espanol (Argentina).
 * - Fin de linea CRLF.
 * - Una fila por tambor; los datos de la carga se repiten en cada fila.
 * - fecha en AAAA-MM-DD; kilos sin separador de miles, hasta 2 decimales.
 * - id_carga identifica la carga en cualquier telefono (UUID v4 generado al
 *   crearla). El sistema web lo usa para avisar si un CSV ya fue importado.
 *
 * Version 2: se agrego la columna id_carga al principio.
 */
export const COLUMNAS_CSV = [
  'id_carga',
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
      carga.id,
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

/**
 * Nombre de archivo sin tildes ni espacios: carga_<cliente>_<fecha>_<id>.csv.
 * El id corto (los primeros 8 caracteres) evita pisar archivos de dos cargas
 * del mismo cliente en el mismo dia.
 */
function nombreArchivo(carga: Carga) {
  const cliente = carga.cliente
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return `carga_${cliente || 'sin-cliente'}_${carga.fecha}_${carga.id.slice(0, 8)}.csv`;
}

/**
 * Escribe el CSV en la cache del telefono y abre el menu de compartir del
 * sistema (WhatsApp, mail, Archivos, Drive, etc.). Termina cuando se cierra el
 * menu: el sistema no avisa si el usuario cancelo o si eligio a donde mandarlo.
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
