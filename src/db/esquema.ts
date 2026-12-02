import type { SQLiteDatabase } from 'expo-sqlite';

const VERSION_ACTUAL = 3;

/**
 * Crea o actualiza las tablas usando PRAGMA user_version como numero de
 * version. Para cambiar el esquema se agrega un bloque nuevo al final, nunca se
 * edita uno existente: los telefonos que ya tienen datos solo corren lo que les
 * falta.
 */
export async function migrarBase(db: SQLiteDatabase) {
  // Las claves foraneas se activan por conexion, no quedan guardadas en la base
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = fila?.user_version ?? 0;
  if (version >= VERSION_ACTUAL) return;

  if (version === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = 'wal';

      CREATE TABLE ajustes (
        clave TEXT PRIMARY KEY NOT NULL,
        valor TEXT NOT NULL
      );

      CREATE TABLE cargas (
        id TEXT PRIMARY KEY NOT NULL,
        fecha TEXT NOT NULL,
        cliente TEXT NOT NULL,
        tipo TEXT NOT NULL CHECK (tipo IN ('miel', 'cera')),
        usuario TEXT NOT NULL,
        creada_en TEXT NOT NULL
      );

      CREATE TABLE tambores (
        id TEXT PRIMARY KEY NOT NULL,
        carga_id TEXT NOT NULL REFERENCES cargas (id) ON DELETE CASCADE,
        codigo TEXT NOT NULL,
        bruto REAL NOT NULL,
        tara REAL NOT NULL,
        creado_en TEXT NOT NULL,
        UNIQUE (carga_id, codigo)
      );

      CREATE INDEX tambores_por_carga ON tambores (carga_id, creado_en);
    `);
    version = 1;
  }

  if (version === 1) {
    // Fecha y hora de la ultima exportacion a CSV. NULL: nunca se exporto, o
    // se modifico despues de exportarla.
    await db.execAsync('ALTER TABLE cargas ADD COLUMN exportada_en TEXT;');
    version = 2;
  }

  if (version === 2) {
    // Calidad de cada tambor (codigos de src/lib/calidades.ts). NULL en los
    // tambores cargados antes de esta version: hay que completarla para exportar.
    await db.execAsync('ALTER TABLE tambores ADD COLUMN calidad TEXT;');
    version = 3;
  }

  await db.execAsync(`PRAGMA user_version = ${VERSION_ACTUAL}`);
}
