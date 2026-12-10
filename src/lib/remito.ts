import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from 'pdf-lib';

import { Paleta } from '@/constants/theme';
import type { Carga, Tambor } from '@/db/repositorio';
import { netoDe, redondear } from '@/lib/kilos';
import { formatearPesos } from '@/lib/pesos';
import { importeTambor, totalCarga, type Precios } from '@/lib/precios';

/*
 * Remito de una carga en PDF. Es una copia del Remito de main/pdf_services.py
 * del sistema web (fpdf2), con las mismas medidas en milimetros y la misma
 * fuente: fpdf llama "Arial" a la Helvetica base del PDF, que es la que se usa
 * aca. Si cambia el remito alla, se copia el cambio aca.
 *
 * Original y duplicado van lado a lado en un A4 apaisado. Como el remito de
 * cargas de tambores de la web, lleva el importe de cada tambor y al pie el
 * total, la entrega y el saldo, solo si estan todos los precios: con alguno
 * faltante sale sin importes, para no mostrar un total incompleto.
 */

/** Puntos PDF por milimetro: fpdf trabaja en mm y pdf-lib en puntos. */
const K = 72 / 25.4;
const ANCHO_HOJA = 297;
const ALTO_HOJA = 210;
/** Margen izquierdo y derecho por defecto de fpdf (1 cm). */
const MARGEN = 10;
/** Margen interior de las celdas de fpdf (1 mm). */
const MARGEN_CELDA = 1;
/*
 * fpdf arranca cada hoja con lineas de 0,2 mm; el esqueleto las pasa a 0,3 y,
 * al terminar el encabezado, fpdf vuelve a 0,2 para las filas y la firma.
 */
const GROSOR_ESQUELETO = 0.3;
const GROSOR_NORMAL = 0.2;
const DESPLAZAMIENTO_DUPLICADO = 148.5;

/** DETALLE con la columna de subtotales al lado, y ocupando tambien ese lugar. */
const ANCHO_DETALLE = 86;
const ANCHO_DETALLE_SOLO = 121.5;
const CHARS_DETALLE_SOLO = 54;
const ANCHO_CANTIDAD = 17;
const TAMANIO_FILA = 11;
const TAMANIO_MINIMO = 6;
const ALTO_FILA = 8;
const INICIO_FILAS = 92;
/** Renglones que entran entre el encabezado de la tabla y el pie (192 mm). */
const FILAS_POR_HOJA = 12;
const MAX_OBSERVACIONES = 250;

/*
 * Nombres de las calidades como los imprime el sistema web (CALIDADES de
 * main/services/tambores.py, sin tildes). Son distintos de los de la pantalla
 * a proposito: el remito tiene que salir igual al de la web.
 */
const CALIDADES_REMITO: Record<string, string> = {
  menor_34mm: 'Miel menor a 34 mm',
  menor_50mm: 'Miel menor a 50 mm',
  mayor_50mm: 'Miel mayor a 50 mm',
  operculo: 'Cera Operculo',
  recupero: 'Cera Recupero',
  borra_operculo: 'Borra de operculo',
};

export type FilaRemito = { cantidad: string; detalle: string; importe?: number };

export type DatosRemito = {
  numero: string;
  /** AAAA-MM-DD */
  fecha: string;
  nombre: string;
  cuit?: string;
  telefono?: string;
  direccion?: string;
  localidad?: string;
  observaciones?: string;
  filas: FilaRemito[];
  /** Con valor, el remito lleva importes: cada fila tiene que traer el suyo. */
  pago?: { total: number; entrega: number; saldo: number };
};

/** Kilos como formatear_kilos de la web: coma decimal, sin miles ni ceros de mas (1234,5). */
export function kilosRemito(kilos: number) {
  return kilos.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
}

/**
 * Datos del remito de una carga, igual que remito_carga_tambores de la web:
 * una fila por tambor (o pesada) con su neto y su calidad, y la observacion
 * que dice si ya tiene analisis de laboratorio.
 */
export function datosRemitoDeCarga(
  carga: Carga,
  tambores: Tambor[],
  precios: Precios
): DatosRemito {
  const total = totalCarga(tambores, precios);
  const entrega = carga.entrega ?? 0;
  const etiqueta = carga.tipo === 'cera' ? 'Pesada' : 'Tambor';
  return {
    numero: carga.remito,
    fecha: carga.fecha,
    nombre: carga.cliente,
    observaciones:
      carga.previo_analisis === 1
        ? 'Previo a análisis de laboratorio.'
        : 'Posee análisis de laboratorio.',
    pago:
      total === null
        ? undefined
        : { total, entrega, saldo: Math.max(redondear(total - entrega), 0) },
    filas: tambores.map((tambor) => {
      const calidad = tambor.calidad ? (CALIDADES_REMITO[tambor.calidad] ?? tambor.calidad) : '';
      return {
        cantidad: `${kilosRemito(netoDe(tambor.bruto, tambor.tara))} kg`,
        detalle: `${etiqueta} ${tambor.codigo}` + (calidad ? ` - ${calidad}` : ''),
        importe: importeTambor(tambor, precios) ?? undefined,
      };
    }),
  };
}

/** Color de pdf-lib a partir de un color de la paleta (que el helper oklch deja en rgba). */
function colorPdf(rgba: string): RGB {
  const [r, g, b] = rgba.match(/[\d.]+/g)!.map(Number);
  return rgb(r / 255, g / 255, b / 255);
}

type Alineacion = 'L' | 'C' | 'R';

/** fpdf escribe las coordenadas con 2 decimales: se redondea igual para que coincida. */
const pt = (mm: number) => Math.round(mm * K * 100) / 100;

/**
 * Lo minimo de fpdf que usa el remito, con su misma geometria: coordenadas en
 * mm desde arriba a la izquierda, y el texto de cada celda ubicado donde lo
 * pone fpdf2 (margen interior de 1 mm, linea base a h/2 + 0,3 del cuerpo).
 */
class Lienzo {
  private pagina!: PDFPage;
  private fuente: PDFFont;
  private tamanio = 12;
  grosor = GROSOR_NORMAL;
  private caracteres: Set<number>;
  private readonly tinta = colorPdf(Paleta.negro);
  private readonly papel = colorPdf(Paleta.blanco);
  x = MARGEN;
  y = MARGEN;

  constructor(
    private readonly doc: PDFDocument,
    private readonly regular: PDFFont,
    private readonly negrita: PDFFont
  ) {
    this.fuente = regular;
    this.caracteres = new Set(regular.getCharacterSet());
  }

  nuevaPagina() {
    this.pagina = this.doc.addPage([ANCHO_HOJA * K, ALTO_HOJA * K]);
    this.x = MARGEN;
    this.y = MARGEN;
  }

  setFont(estilo: '' | 'B', tamanio: number) {
    this.fuente = estilo === 'B' ? this.negrita : this.regular;
    this.tamanio = tamanio;
  }

  setXY(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  /**
   * Las fuentes base del PDF solo tienen el juego WinAnsi: un caracter que no
   * esta (un emoji, una comilla rara) haria fallar todo el PDF, asi que se
   * cambia por '?', como hace la web.
   */
  private limpiar(texto: string) {
    return [...texto].map((ch) => (this.caracteres.has(ch.codePointAt(0)!) ? ch : '?')).join('');
  }

  /** Ancho en mm, sin interletrado (fpdf no lo aplica a las fuentes base). */
  ancho(texto: string) {
    let puntos = 0;
    for (const ch of this.limpiar(texto)) puntos += this.fuente.widthOfTextAtSize(ch, this.tamanio);
    return puntos / K;
  }

  /** Baja el cuerpo de la fuente hasta que el texto entra en una celda de ese ancho. */
  achicarHasta(texto: string, ancho: number) {
    while (this.tamanio > TAMANIO_MINIMO && this.ancho(texto) > ancho - 2 * MARGEN_CELDA) {
      this.tamanio -= 0.25;
    }
  }

  /** Celda de fpdf sin borde. ln: 0 sigue a la derecha, 1 baja al margen, 2 baja en la misma x. */
  cell(w: number, h: number, texto = '', alineacion: Alineacion = 'L', ln: 0 | 1 | 2 = 0) {
    const ancho = w === 0 ? ANCHO_HOJA - MARGEN - this.x : w;
    if (texto) {
      const limpio = this.limpiar(texto);
      const anchoTexto = this.ancho(limpio);
      const dx =
        alineacion === 'R'
          ? ancho - MARGEN_CELDA - anchoTexto
          : alineacion === 'C'
            ? (ancho - anchoTexto) / 2
            : MARGEN_CELDA;
      this.pagina.drawText(limpio, {
        x: pt(this.x + dx),
        y: pt(ALTO_HOJA - this.y - 0.5 * h - (0.3 * this.tamanio) / K),
        size: this.tamanio,
        font: this.fuente,
        color: this.tinta,
      });
    }
    if (ln === 0) {
      this.x += ancho;
    } else {
      this.y += h;
      if (ln === 1) this.x = MARGEN;
    }
  }

  /** Rectangulo con borde; con relleno blanco tapa lo que haya debajo. */
  rect(x: number, y: number, w: number, h: number, relleno = false) {
    this.pagina.drawRectangle({
      x: pt(x),
      y: pt(ALTO_HOJA - y - h),
      width: pt(w),
      height: pt(h),
      borderWidth: pt(this.grosor),
      borderColor: this.tinta,
      color: relleno ? this.papel : undefined,
    });
  }

  line(x1: number, y1: number, x2: number, y2: number) {
    this.pagina.drawLine({
      start: { x: pt(x1), y: pt(ALTO_HOJA - y1) },
      end: { x: pt(x2), y: pt(ALTO_HOJA - y2) },
      thickness: pt(this.grosor),
      color: this.tinta,
    });
  }
}

/**
 * Parte la observacion en hasta 3 lineas que entren en anchoMax mm con la
 * fuente actual; si no entra, la ultima corta con elipsis. Igual que
 * _lineas_observaciones de la web.
 */
function lineasObservaciones(lienzo: Lienzo, texto: string, anchoMax: number) {
  if (!texto) return [];
  const lineas: string[] = [];
  let linea = '';
  for (let palabra of texto.split(/\s+/).filter(Boolean)) {
    const candidata = `${linea} ${palabra}`.trim();
    if (lienzo.ancho(candidata) <= anchoMax) {
      linea = candidata;
      continue;
    }
    if (linea) lineas.push(linea);
    // Palabra mas larga que el ancho: se corta por caracteres
    while (lienzo.ancho(palabra) > anchoMax) {
      let corte = palabra.length;
      while (corte > 1 && lienzo.ancho(palabra.slice(0, corte)) > anchoMax) corte -= 1;
      lineas.push(palabra.slice(0, corte));
      palabra = palabra.slice(corte);
    }
    linea = palabra;
  }
  if (linea) lineas.push(linea);

  if (lineas.length > 3) {
    lineas.length = 3;
    lineas[2] = lineas[2].slice(0, -1) + '…';
  }
  return lineas;
}

function dibujarEsqueleto(
  l: Lienzo,
  datos: DatosRemito,
  ox: number,
  etiqueta: string,
  hoja: number,
  hojas: number
) {
  l.grosor = GROSOR_ESQUELETO;
  l.rect(ox + 5, 5, 138.5, 200);

  l.setFont('B', 8);
  l.setXY(ox + 5, 5);
  l.cell(138.5, 5, etiqueta, 'C');
  if (hojas > 1) {
    l.setFont('', 8);
    l.setXY(ox + 5, 5);
    l.cell(138.5, 5, `Hoja ${hoja} de ${hojas}`, 'R');
  }

  l.line(ox + 5, 45, ox + 143.5, 45);

  // Casilla 'X'
  l.setFont('B', 24);
  l.rect(ox + 68, 12, 12, 12);
  l.setXY(ox + 68, 12);
  l.cell(12, 12, 'X', 'C');

  l.setFont('B', 5);
  l.setXY(ox + 60, 26);
  l.cell(28, 3, 'DOCUMENTO', 'C', 2);
  l.cell(28, 3, 'NO VALIDO COMO', 'C', 2);
  l.cell(28, 3, 'FACTURA', 'C', 2);

  l.line(ox + 74, 38, ox + 74, 45);

  l.setFont('B', 18);
  l.setXY(ox + 80, 12);
  l.cell(63.5, 10, 'REMITO', 'C', 1);

  l.setFont('', 14);
  l.setXY(ox + 80, 22);
  l.cell(63.5, 8, `Nº ${datos.numero}`, 'C', 1);

  l.setFont('', 9);
  l.setXY(ox + 80, 30);
  l.cell(63.5, 5, 'FECHA', 'C', 1);

  l.rect(ox + 90, 36, 12, 6);
  l.rect(ox + 104, 36, 12, 6);
  l.rect(ox + 118, 36, 16, 6);

  const [anio = '', mes = '', dia = ''] = datos.fecha.split('-');
  l.setFont('', 11);
  l.setXY(ox + 90, 36);
  l.cell(12, 6, dia.slice(0, 2), 'C');
  l.setXY(ox + 104, 36);
  l.cell(12, 6, mes.slice(0, 2), 'C');
  l.setXY(ox + 118, 36);
  l.cell(16, 6, anio.slice(0, 4), 'C');

  // Datos del cliente: la etiqueta en 9 y el dato en 11
  const ETIQUETA = 9;
  const DATO = 11;

  const par = (x: number, y: number, rotulo: string, valor: string) => {
    l.setXY(x, y);
    l.setFont('', ETIQUETA);
    l.cell(l.ancho(rotulo), 6, rotulo);
    l.setFont('', DATO);
    l.cell(0, 6, valor);
  };

  par(ox + 5, 47, ' Señor/a: ', datos.nombre);
  l.line(ox + 5, 54, ox + 143.5, 54);

  par(ox + 5, 55, ' CUIT: ', datos.cuit ?? '');
  par(ox + 5 + 69.25, 55, ' Teléfono: ', datos.telefono ?? '');
  l.line(ox + 5, 62, ox + 143.5, 62);

  const direccion = datos.direccion ?? '';
  const localidad = datos.localidad ?? '';
  par(ox + 5, 63, ' Domicilio: ', direccion + (localidad ? ` - ${localidad}` : ''));
  l.line(ox + 5, 70, ox + 143.5, 70);

  // Observaciones: la etiqueta se imprime siempre, el texto en hasta 3 lineas
  l.setFont('B', ETIQUETA);
  l.setXY(ox + 5, 71);
  l.cell(l.ancho(' Observaciones: '), 4, ' Observaciones: ');

  l.setFont('', 10);
  let yObs = 75.5;
  const observaciones = (datos.observaciones ?? '').slice(0, MAX_OBSERVACIONES);
  for (const linea of lineasObservaciones(l, observaciones, 133)) {
    l.setXY(ox + 6, yObs);
    l.cell(133, 2.8, linea, 'L');
    yObs += 2.8;
  }
  l.line(ox + 5, 84, ox + 143.5, 84);

  // Columnas CANT. | DETALLE | SUBTOTAL. Sin importes el detalle llega hasta el borde
  l.setFont('B', 9);
  l.setXY(ox + 5, 84);
  l.cell(17, 8, 'CANT.', 'C');
  l.setXY(ox + 22, 84);
  l.cell(datos.pago ? ANCHO_DETALLE : ANCHO_DETALLE_SOLO, 8, 'DETALLE', 'C');
  if (datos.pago) {
    l.setXY(ox + 108, 84);
    l.cell(35.5, 8, 'SUBTOTAL', 'C');
    l.line(ox + 108, 84, ox + 108, 193);
  }
  l.line(ox + 5, 92, ox + 143.5, 92);

  l.line(ox + 22, 84, ox + 22, 193);
}

function escribirFila(l: Lienzo, ox: number, y: number, fila: FilaRemito, conImportes: boolean) {
  l.setXY(ox + 5, y);
  l.setFont('', TAMANIO_FILA);
  l.achicarHasta(fila.cantidad, ANCHO_CANTIDAD);
  l.cell(ANCHO_CANTIDAD, ALTO_FILA, fila.cantidad, 'C');

  l.setFont('', TAMANIO_FILA);
  l.setXY(ox + 22, y);
  if (!conImportes) {
    l.cell(ANCHO_DETALLE_SOLO, ALTO_FILA, ` ${fila.detalle.slice(0, CHARS_DETALLE_SOLO)}`, 'L');
    return;
  }
  l.achicarHasta(` ${fila.detalle}`, ANCHO_DETALLE);
  l.cell(ANCHO_DETALLE, ALTO_FILA, ` ${fila.detalle}`, 'L');
  l.setFont('', TAMANIO_FILA);
  l.setXY(ox + 108, y);
  l.cell(34.5, ALTO_FILA, formatearPesos(fila.importe ?? 0), 'R');
}

function dibujarFirma(l: Lienzo, ox: number) {
  l.rect(ox + 5, 193, 40, 12, true);
  l.setFont('B', 7);
  l.setXY(ox + 5, 193.5);
  l.cell(40, 4, 'FIRMA', 'C');
}

/** Total, entrega y saldo en tres casillas, entre la firma y el borde derecho. */
function dibujarPago(l: Lienzo, ox: number, pago: NonNullable<DatosRemito['pago']>) {
  const ancho = 98.5 / 3;
  const casillas: [string, number][] = [
    ['TOTAL', pago.total],
    ['ENTREGADO', pago.entrega],
    ['SALDO', pago.saldo],
  ];
  for (const [indice, [etiqueta, monto]] of casillas.entries()) {
    const x = ox + 45 + ancho * indice;
    l.rect(x, 193, ancho, 12, true);
    l.setFont('B', 8);
    l.setXY(x, 194);
    l.cell(ancho, 4, etiqueta, 'C');
    const texto = formatearPesos(monto);
    l.setFont('B', TAMANIO_FILA);
    l.achicarHasta(texto, ancho);
    l.setXY(x, 198);
    l.cell(ancho, 5, texto, 'C');
  }
}

/** Arma el remito y devuelve los bytes del PDF. */
export async function generarRemito(datos: DatosRemito): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Remito ${datos.nombre}`);
  doc.setCreator('Southern Honey Group Scanner');
  const lienzo = new Lienzo(
    doc,
    await doc.embedFont(StandardFonts.Helvetica),
    await doc.embedFont(StandardFonts.HelveticaBold)
  );

  // Cada hoja repite el esqueleto de original y duplicado, como el header() de fpdf
  const hojas = Math.max(1, Math.ceil(datos.filas.length / FILAS_POR_HOJA));
  const conImportes = datos.pago !== undefined;
  for (let hoja = 1; hoja <= hojas; hoja += 1) {
    lienzo.nuevaPagina();
    dibujarEsqueleto(lienzo, datos, 0, 'ORIGINAL', hoja, hojas);
    dibujarEsqueleto(lienzo, datos, DESPLAZAMIENTO_DUPLICADO, 'DUPLICADO', hoja, hojas);
    lienzo.grosor = GROSOR_NORMAL;

    let y = INICIO_FILAS;
    for (const fila of datos.filas.slice((hoja - 1) * FILAS_POR_HOJA, hoja * FILAS_POR_HOJA)) {
      escribirFila(lienzo, 0, y, fila, conImportes);
      escribirFila(lienzo, DESPLAZAMIENTO_DUPLICADO, y, fila, conImportes);
      y += ALTO_FILA;
      lienzo.line(5, y, 143.5, y);
      lienzo.line(DESPLAZAMIENTO_DUPLICADO + 5, y, DESPLAZAMIENTO_DUPLICADO + 143.5, y);
    }
  }

  // El pie va solo en la ultima hoja
  for (const ox of [0, DESPLAZAMIENTO_DUPLICADO]) {
    dibujarFirma(lienzo, ox);
    if (datos.pago) dibujarPago(lienzo, ox, datos.pago);
  }

  return doc.save();
}
