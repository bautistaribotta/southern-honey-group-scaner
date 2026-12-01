import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { netoDe } from '@/lib/kilos';

export type TipoCarga = 'miel' | 'cera';

export type Carga = {
  id: string;
  fecha: string;
  cliente: string;
  tipo: TipoCarga;
  usuario: string;
  creada_en: string;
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

/** Cambia fecha, cliente y tipo. El usuario queda el de quien creo la carga. */
export async function actualizarCarga(
  db: SQLiteDatabase,
  id: string,
  datos: Pick<Carga, 'fecha' | 'cliente' | 'tipo'>
) {
  await db.runAsync(
    'UPDATE cargas SET fecha = ?, cliente = ?, tipo = ? WHERE id = ?',
    datos.fecha,
    datos.cliente,
    datos.tipo,
    id
  );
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

/** Si el codigo ya fue cargado en la carga (para avisar al escanear). */
export function codigoYaCargado(db: SQLiteDatabase, cargaId: string, codigo: string) {
  return codigoOcupado(db, cargaId, codigo);
}

export async function agregarTambor(
  db: SQLiteDatabase,
  datos: { cargaId: string; codigo: string; bruto: number; tara: number }
) {
  if (await codigoOcupado(db, datos.cargaId, datos.codigo)) {
    throw new CodigoRepetidoError(datos.codigo);
  }
  await db.runAsync(
    'INSERT INTO tambores (id, carga_id, codigo, bruto, tara, creado_en) VALUES (?, ?, ?, ?, ?, ?)',
    randomUUID(),
    datos.cargaId,
    datos.codigo,
    datos.bruto,
    datos.tara,
    ahora()
  );
}

export async function actualizarTambor(
  db: SQLiteDatabase,
  tambor: Pick<Tambor, 'id' | 'carga_id' | 'codigo' | 'bruto' | 'tara'>
) {
  if (await codigoOcupado(db, tambor.carga_id, tambor.codigo, tambor.id)) {
    throw new CodigoRepetidoError(tambor.codigo);
  }
  await db.runAsync(
    'UPDATE tambores SET codigo = ?, bruto = ?, tara = ? WHERE id = ?',
    tambor.codigo,
    tambor.bruto,
    tambor.tara,
    tambor.id
  );
}

export async function eliminarTambor(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM tambores WHERE id = ?', id);
}

export function netoTotal(carga: Pick<CargaResumen, 'bruto_total' | 'tara_total'>) {
  return netoDe(carga.bruto_total, carga.tara_total);
}
