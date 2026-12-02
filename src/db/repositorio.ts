import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { CodigoCalidad } from '@/lib/calidades';
import { netoDe } from '@/lib/kilos';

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
};

export type CargaResumen = Carga & {
  cantidad: number;
  bruto_total: number;
  tara_total: number;
};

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
  datos: { fecha: string; cliente: string; tipo: TipoCarga; usuario: string }
): Promise<string> {
  const id = randomUUID();
  await db.runAsync(
    'INSERT INTO cargas (id, fecha, cliente, tipo, usuario, creada_en) VALUES (?, ?, ?, ?, ?, ?)',
    id,
    datos.fecha,
    datos.cliente,
    datos.tipo,
    datos.usuario,
    ahora()
  );
  return id;
}

/**
 * Cambia fecha, cliente y tipo. El usuario queda el de quien creo la carga.
 * Si cambia el tipo, las calidades de los tambores dejan de valer (son de miel o
 * de cera) y se borran: hay que volver a elegirlas antes de exportar.
 */
export async function actualizarCarga(
  db: SQLiteDatabase,
  id: string,
  datos: Pick<Carga, 'fecha' | 'cliente' | 'tipo'>
) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE tambores SET calidad = NULL WHERE carga_id = ? AND (SELECT tipo FROM cargas WHERE id = ?) != ?',
      id,
      id,
      datos.tipo
    );
    await db.runAsync(
      'UPDATE cargas SET fecha = ?, cliente = ?, tipo = ? WHERE id = ?',
      datos.fecha,
      datos.cliente,
      datos.tipo,
      id
    );
    await desmarcarExportada(db, id);
  });
}

/** Cuantos tambores de la carga ya tienen calidad (para avisar antes de cambiar el tipo). */
export async function contarTamboresConCalidad(db: SQLiteDatabase, cargaId: string) {
  const fila = await db.getFirstAsync<{ cantidad: number }>(
    'SELECT COUNT(*) AS cantidad FROM tambores WHERE carga_id = ? AND calidad IS NOT NULL',
    cargaId
  );
  return fila?.cantidad ?? 0;
}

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
 * Calidad del ultimo tambor cargado en la carga, para proponerla en el
 * siguiente. null si todavia no hay tambores con calidad.
 */
export async function ultimaCalidad(db: SQLiteDatabase, cargaId: string) {
  const fila = await db.getFirstAsync<{ calidad: CodigoCalidad }>(
    'SELECT calidad FROM tambores WHERE carga_id = ? AND calidad IS NOT NULL ORDER BY creado_en DESC LIMIT 1',
    cargaId
  );
  return fila?.calidad ?? null;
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
