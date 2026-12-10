import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { Carga, Tambor } from '@/db/repositorio';
import { calidadDelTipo } from '@/lib/calidades';
import { netoDe } from '@/lib/kilos';
import { totalCarga, type Precios } from '@/lib/precios';

/*
 * Formato del CSV (version 6). Si se cambia, hay que actualizar tambien la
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
 * - remito es el numero de remito de la app (ABC-00012, ver
 *   src/lib/numero-remito.ts): el mismo que sale en el PDF. Es de la carga: se
 *   repite igual en todas las filas.
 * - calidad lleva el codigo de src/lib/calidades.ts (no el texto a mostrar) y
 *   tiene que corresponder al tipo de la carga. El sistema web la usa para
 *   saber a que articulo sumar los kilos.
 * - previo_analisis: "si" si la calidad se cargo antes del analisis de
 *   laboratorio, "no" si ya estaba analizada. Es de la carga: se repite igual
 *   en todas las filas.
 * - En la cera no hay codigo de barras ni tara: codigo es el numero de pesada
 *   (1, 2, 3...), tara_kg es 0 y peso_bruto_kg y peso_neto_kg son el peso.
 * - entrega es el dinero ya entregado al cliente, en pesos; vacia si no hubo
 *   o si falta algun precio.
 *   Es de la carga: se repite igual en todas las filas.
 * - precio_kg es el precio por kilo de la calidad del tambor, en pesos; vacio
 *   si no se cargo. Todos los tambores de una calidad llevan el mismo.
 *
 * Version 2: se agrego la columna id_carga al principio.
 * Version 3: se agrego la columna calidad despues de codigo. El sistema web
 * rechaza los CSV sin esa columna.
 * Version 4: se agrego la columna previo_analisis despues de tipo, y la cera
 * pasa a ir sin codigo de barras ni tara.
 * Version 5: se agrego la columna remito despues de id_carga.
 * Version 6: se agregaron entrega despues de previo_analisis y precio_kg al
 * final.
 */
export const COLUMNAS_CSV = [
  'id_carga',
  'remito',
  'usuario',
  'fecha',
  'cliente',
  'tipo',
  'previo_analisis',
  'entrega',
  'codigo',
  'calidad',
  'peso_bruto_kg',
  'tara_kg',
  'peso_neto_kg',
  'precio_kg',
] as const;

const SEPARADOR = ';';

function celda(valor: string) {
  // Se encomilla si el texto trae separador, comillas o saltos de linea
  return /[;"\r\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

/** Kilos o pesos: coma decimal, sin separador de miles. */
function numero(valor: number) {
  return String(valor).replace('.', ',');
}

/**
 * Tambores que no se pueden exportar porque no tienen una calidad valida para
 * el tipo de la carga (cargados antes de la version 3).
 */
export function tamboresSinCalidad(carga: Pick<Carga, 'tipo'>, tambores: Tambor[]) {
  return tambores.filter((tambor) => !calidadDelTipo(carga.tipo, tambor.calidad));
}

function precioDe(tambor: Tambor, precios: Precios) {
  const precio = tambor.calidad ? precios[tambor.calidad] : undefined;
  return precio === undefined ? '' : numero(precio);
}

export function generarCsv(carga: Carga, tambores: Tambor[], precios: Precios) {
  // La pantalla ya lo impide; esto evita mandar al sistema web un CSV que rechazaria
  const faltantes = tamboresSinCalidad(carga, tambores);
  if (faltantes.length > 0) {
    throw new Error(`Falta la calidad del tambor ${faltantes[0].codigo}.`);
  }

  // Sin todos los precios no hay pago, aunque haya quedado uno de antes de sumar tambores
  const entrega = totalCarga(tambores, precios) === null ? null : carga.entrega;

  const filas = tambores.map((tambor) =>
    [
      carga.id,
      carga.remito,
      carga.usuario,
      carga.fecha,
      carga.cliente,
      carga.tipo,
      carga.previo_analisis === 1 ? 'si' : 'no',
      entrega ? numero(entrega) : '',
      tambor.codigo,
      tambor.calidad ?? '',
      numero(tambor.bruto),
      numero(tambor.tara),
      numero(netoDe(tambor.bruto, tambor.tara)),
      precioDe(tambor, precios),
    ]
      .map(celda)
      .join(SEPARADOR)
  );

  return '\uFEFF' + [COLUMNAS_CSV.join(SEPARADOR), ...filas].join('\r\n') + '\r\n';
}

/**
 * Nombre de archivo sin tildes ni espacios: <prefijo>_<cliente>_<fecha>_<id>.<extension>.
 * El id corto (los primeros 8 caracteres) evita pisar archivos de dos cargas
 * del mismo cliente en el mismo dia. Lo usan el CSV y el remito.
 */
export function nombreArchivoCarga(carga: Carga, prefijo: string, extension: string) {
  const cliente = carga.cliente
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return `${prefijo}_${cliente || 'sin-cliente'}_${carga.fecha}_${carga.id.slice(0, 8)}.${extension}`;
}

/**
 * Escribe el CSV en la cache del telefono y abre el menu de compartir del
 * sistema (WhatsApp, mail, Archivos, Drive, etc.). Termina cuando se cierra el
 * menu: el sistema no avisa si el usuario cancelo o si eligio a donde mandarlo.
 */
export async function compartirCarga(carga: Carga, tambores: Tambor[], precios: Precios) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Este dispositivo no permite compartir archivos.');
  }

  const archivo = new File(Paths.cache, nombreArchivoCarga(carga, 'carga', 'csv'));
  if (archivo.exists) archivo.delete();
  archivo.create();
  archivo.write(generarCsv(carga, tambores, precios));

  await Sharing.shareAsync(archivo.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle: 'Exportar carga',
  });
}
