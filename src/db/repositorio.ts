import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { CodigoCalidad } from '@/lib/calidades';
import { netoDe } from '@/lib/kilos';
import { formatearNumeroRemito, letrasDeNombre } from '@/lib/numero-remito';
import type { Precios } from '@/lib/precios';

export type TipoCarga = 'miel' | 'cera';

export type Carga = {
  id: string;
  fecha: string;
  cliente: string;
  tipo: TipoCarga;
  usuario: string;
  creada_en: string;
  /** Ultima exportacion a CSV (ISO). null si nunca se exporto o cambio despues. */
  exportada_en: string | null;
  /** 1: la calidad se cargo antes del analisis de laboratorio (por defecto). 0: ya analizada. */
  previo_analisis: number;
  /** Numero de remito de la app (ABC-00012), asignado al crearla. Ver src/lib/numero-remito.ts. */
  remito: string;
  /** Dinero entregado al cliente al hacer la carga. 0: no hubo entrega. null: no se indico. */
  entrega: number | null;
};

export type CargaResumen = Carga & {
  cantidad: number;
  bruto_total: number;
  tara_total: number;
};

/**
 * Un tambor de miel o una pesada de cera. La cera no lleva codigo de barras ni
 * tara: el codigo es el numero de pesada (1, 2, 3...) y bruto es el peso, con
 * tara 0, asi el neto y el CSV salen igual que en la miel.
 */
export type Tambor = {
  id: string;
  carga_id: string;
  codigo: string;
  /** null en los tambores cargados antes de la version 3: hay que completarla para exportar. */
  calidad: CodigoCalidad | null;
  bruto: number;
  tara: number;
  creado_en: string;
};

export class CodigoRepetidoError extends Error {
  constructor(codigo: string) {
    super(`El tambor ${codigo} ya está cargado en esta carga.`);
  }
}

/** Como se nombra un tambor en pantalla: la cera no tiene codigo, tiene numero de pesada. */
export function nombreTambor(tipo: TipoCarga, codigo: string) {
  return tipo === 'cera' ? `Pesada ${codigo}` : `Tambor ${codigo}`;
}

const ahora = () => new Date().toISOString();

/* ---- Usuario ---- */

export async function obtenerUsuario(db: SQLiteDatabase): Promise<string | null> {
  const fila = await db.getFirstAsync<{ valor: string }>(
    "SELECT valor FROM ajustes WHERE clave = 'usuario'"
  );
  return fila?.valor ?? null;
}

export async function guardarUsuario(db: SQLiteDatabase, nombre: string) {
  await db.runAsync(
    "INSERT INTO ajustes (clave, valor) VALUES ('usuario', ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor",
    nombre
  );
}

/* ---- Numeracion de remitos ---- */

/** Letras del telefono y proximo numero a asignar. letras es null si todavia no se numero nada. */
type Numeracion = { letras: string | null; proximo: number };

async function obtenerNumeracion(db: SQLiteDatabase): Promise<Numeracion> {
  const filas = await db.getAllAsync<{ clave: string; valor: string }>(
    "SELECT clave, valor FROM ajustes WHERE clave IN ('remito_letras', 'remito_proximo')"
  );
  const valor = (clave: string) => filas.find((fila) => fila.clave === clave)?.valor;
  return { letras: valor('remito_letras') ?? null, proximo: Number(valor('remito_proximo') ?? 1) };
}

async function guardarNumeracion(db: SQLiteDatabase, letras: string, proximo: number) {
  await db.runAsync(
    `INSERT INTO ajustes (clave, valor) VALUES ('remito_letras', ?), ('remito_proximo', ?)
     ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor`,
    letras,
    String(proximo)
  );
}

/**
 * Toma el proximo numero de remito y avanza el contador. Si el telefono
 * todavia no tiene letras, salen del nombre del usuario. Va dentro de la
 * transaccion que crea la carga.
 */
async function tomarNumeroRemito(db: SQLiteDatabase, usuario: string) {
  const { letras, proximo } = await obtenerNumeracion(db);
  const propias = letras ?? letrasDeNombre(usuario);
  await guardarNumeracion(db, propias, proximo + 1);
  return formatearNumeroRemito(propias, proximo);
}

/* ---- Cargas ---- */

const SELECT_RESUMEN = `
  SELECT c.*,
         COUNT(t.id) AS cantidad,
         COALESCE(SUM(t.bruto), 0) AS bruto_total,
         COALESCE(SUM(t.tara), 0) AS tara_total
  FROM cargas c
  LEFT JOIN tambores t ON t.carga_id = c.id
`;

export function listarCargas(db: SQLiteDatabase) {
  return db.getAllAsync<CargaResumen>(
    `${SELECT_RESUMEN} GROUP BY c.id ORDER BY c.fecha DESC, c.creada_en DESC`
  );
}

export function obtenerCarga(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<CargaResumen>(`${SELECT_RESUMEN} WHERE c.id = ? GROUP BY c.id`, id);
}

export async function crearCarga(
  db: SQLiteDatabase,
  datos: {
    fecha: string;
    cliente: string;
    tipo: TipoCarga;
    usuario: string;
    previo_analisis: number;
  }
): Promise<string> {
  const id = randomUUID();
  await db.withTransactionAsync(async () => {
    const remito = await tomarNumeroRemito(db, datos.usuario);
    await db.runAsync(
      'INSERT INTO cargas (id, fecha, cliente, tipo, usuario, previo_analisis, remito, creada_en) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      id,
      datos.fecha,
      datos.cliente,
      datos.tipo,
      datos.usuario,
      datos.previo_analisis,
      remito,
      ahora()
    );
  });
  return id;
}

/**
 * Cambia fecha, cliente y previo a analisis. El usuario queda el de quien creo
 * la carga, y el tipo (miel o cera) no se puede cambiar: de el dependen las
 * calidades, la tara y los precios.
 */
export async function actualizarCarga(
  db: SQLiteDatabase,
  id: string,
  datos: Pick<Carga, 'fecha' | 'cliente' | 'previo_analisis'>
) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE cargas SET fecha = ?, cliente = ?, previo_analisis = ? WHERE id = ?',
      datos.fecha,
      datos.cliente,
      datos.previo_analisis,
      id
    );
    await desmarcarExportada(db, id);
  });
}

/* ---- Precios y entrega de dinero ---- */

export async function obtenerPrecios(db: SQLiteDatabase, cargaId: string): Promise<Precios> {
  const filas = await db.getAllAsync<{ calidad: CodigoCalidad; precio: number }>(
    'SELECT calidad, precio FROM precios WHERE carga_id = ?',
    cargaId
  );
  return Object.fromEntries(filas.map((fila) => [fila.calidad, fila.precio]));
}

/** Guarda los precios por kilo de la carga (reemplaza los que tenia) y la entrega de dinero. */
export async function guardarPrecios(
  db: SQLiteDatabase,
  cargaId: string,
  precios: Precios,
  entrega: number | null
) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM precios WHERE carga_id = ?', cargaId);
    for (const [calidad, precio] of Object.entries(precios)) {
      await db.runAsync(
        'INSERT INTO precios (carga_id, calidad, precio) VALUES (?, ?, ?)',
        cargaId,
        calidad,
        precio
      );
    }
    await db.runAsync('UPDATE cargas SET entrega = ? WHERE id = ?', entrega, cargaId);
    await desmarcarExportada(db, cargaId);
  });
}

/* ---- Exportacion y borrado ---- */

/** Registra que la carga se acaba de exportar a CSV. */
export async function marcarExportada(db: SQLiteDatabase, id: string) {
  await db.runAsync('UPDATE cargas SET exportada_en = ? WHERE id = ?', ahora(), id);
}

/**
 * Cualquier cambio en la carga o en sus tambores deja la exportacion vieja
 * desactualizada: se borra la marca para que se vea que hay que volver a exportar.
 */
async function desmarcarExportada(db: SQLiteDatabase, cargaId: string) {
  await db.runAsync('UPDATE cargas SET exportada_en = NULL WHERE id = ?', cargaId);
}

export async function eliminarCarga(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM cargas WHERE id = ?', id);
}

/** Clientes usados en cargas anteriores, del mas reciente al mas viejo. */
export async function clientesUsados(db: SQLiteDatabase): Promise<string[]> {
  const filas = await db.getAllAsync<{ cliente: string }>(
    'SELECT cliente FROM cargas GROUP BY cliente ORDER BY MAX(creada_en) DESC LIMIT 50'
  );
  return filas.map((fila) => fila.cliente);
}

/* ---- Tambores ---- */

export function listarTambores(db: SQLiteDatabase, cargaId: string) {
  return db.getAllAsync<Tambor>(
    'SELECT * FROM tambores WHERE carga_id = ? ORDER BY creado_en ASC',
    cargaId
  );
}

export function obtenerTambor(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Tambor>('SELECT * FROM tambores WHERE id = ?', id);
}

async function codigoOcupado(
  db: SQLiteDatabase,
  cargaId: string,
  codigo: string,
  excepto?: string
) {
  const fila = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM tambores WHERE carga_id = ? AND codigo = ? AND id != ?',
    cargaId,
    codigo,
    excepto ?? ''
  );
  return fila !== null;
}

/**
 * Numero para la proxima pesada de cera: uno mas que el mayor numero ya usado
 * en la carga. Los codigos que no son numeros (cera cargada con codigo de
 * barras antes de la version 4) no cuentan.
 */
export async function siguientePesada(db: SQLiteDatabase, cargaId: string) {
  const fila = await db.getFirstAsync<{ maximo: number | null }>(
    "SELECT MAX(CAST(codigo AS INTEGER)) AS maximo FROM tambores WHERE carga_id = ? AND codigo NOT GLOB '*[^0-9]*' AND codigo != ''",
    cargaId
  );
  return String((fila?.maximo ?? 0) + 1);
}

/** Si el codigo ya fue cargado en la carga (para avisar al escanear). */
export function codigoYaCargado(db: SQLiteDatabase, cargaId: string, codigo: string) {
  return codigoOcupado(db, cargaId, codigo);
}

export async function agregarTambor(
  db: SQLiteDatabase,
  datos: { cargaId: string; codigo: string; calidad: CodigoCalidad; bruto: number; tara: number }
) {
  if (await codigoOcupado(db, datos.cargaId, datos.codigo)) {
    throw new CodigoRepetidoError(datos.codigo);
  }
  await db.runAsync(
    'INSERT INTO tambores (id, carga_id, codigo, calidad, bruto, tara, creado_en) VALUES (?, ?, ?, ?, ?, ?, ?)',
    randomUUID(),
    datos.cargaId,
    datos.codigo,
    datos.calidad,
    datos.bruto,
    datos.tara,
    ahora()
  );
  await desmarcarExportada(db, datos.cargaId);
}

export async function actualizarTambor(
  db: SQLiteDatabase,
  tambor: Pick<Tambor, 'id' | 'carga_id' | 'codigo' | 'bruto' | 'tara'> & { calidad: CodigoCalidad }
) {
  if (await codigoOcupado(db, tambor.carga_id, tambor.codigo, tambor.id)) {
    throw new CodigoRepetidoError(tambor.codigo);
  }
  await db.runAsync(
    'UPDATE tambores SET codigo = ?, calidad = ?, bruto = ?, tara = ? WHERE id = ?',
    tambor.codigo,
    tambor.calidad,
    tambor.bruto,
    tambor.tara,
    tambor.id
  );
  await desmarcarExportada(db, tambor.carga_id);
}

export async function eliminarTambor(db: SQLiteDatabase, id: string) {
  const tambor = await obtenerTambor(db, id);
  await db.runAsync('DELETE FROM tambores WHERE id = ?', id);
  if (tambor) await desmarcarExportada(db, tambor.carga_id);
}

export function netoTotal(carga: Pick<CargaResumen, 'bruto_total' | 'tara_total'>) {
  return netoDe(carga.bruto_total, carga.tara_total);
}
