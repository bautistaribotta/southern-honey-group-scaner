import type { SQLiteDatabase } from 'expo-sqlite';

import { formatearNumeroRemito, letrasDeNombre } from '@/lib/numero-remito';

const VERSION_ACTUAL = 6;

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

  if (version === 3) {
    /*
     * Previo a analisis de laboratorio: por carga, marcado por defecto (1).
     * La cera se pesa directo, sin tara: las cargas de cera existentes pasan a
     * llevar el neto como peso (bruto) y tara 0, y conservan su codigo como
     * numero de pesada.
     */
    await db.execAsync(`
      ALTER TABLE cargas ADD COLUMN previo_analisis INTEGER NOT NULL DEFAULT 1;
      UPDATE tambores SET bruto = ROUND(bruto - tara, 2), tara = 0
        WHERE tara != 0 AND carga_id IN (SELECT id FROM cargas WHERE tipo = 'cera');
    `);
    version = 4;
  }

  if (version === 4) {
    await migrarNumeroRemito(db);
    version = 5;
  }

  if (version === 5) {
    await migrarPrecios(db);
    version = 6;
  }

  await db.execAsync(`PRAGMA user_version = ${VERSION_ACTUAL}`);
}

/**
 * Version 5: numero de remito de la app en cada carga (src/lib/numero-remito.ts).
 * Las cargas que ya estaban en el telefono se numeran en el orden en que se
 * crearon, con las letras del usuario guardado, y el contador queda en el
 * siguiente. Va en una transaccion junto con el cambio de version: si la app
 * se cierra a la mitad, la proxima vez se hace todo de nuevo.
 */
async function migrarNumeroRemito(db: SQLiteDatabase) {
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      ALTER TABLE cargas ADD COLUMN remito TEXT;
      CREATE UNIQUE INDEX cargas_por_remito ON cargas (remito);
    `);

    const cargas = await db.getAllAsync<{ id: string; usuario: string }>(
      'SELECT id, usuario FROM cargas ORDER BY creada_en ASC, id ASC'
    );
    const usuario = await db.getFirstAsync<{ valor: string }>(
      "SELECT valor FROM ajustes WHERE clave = 'usuario'"
    );
    // Sin usuario ni cargas (app recien instalada) las letras se definen con la primera carga
    const nombre = usuario?.valor ?? cargas[0]?.usuario;
    if (nombre === undefined) {
      await db.execAsync('PRAGMA user_version = 5');
      return;
    }

    const letras = letrasDeNombre(nombre);
    for (const [indice, carga] of cargas.entries()) {
      await db.runAsync(
        'UPDATE cargas SET remito = ? WHERE id = ?',
        formatearNumeroRemito(letras, indice + 1),
        carga.id
      );
    }
    await db.runAsync(
      `INSERT INTO ajustes (clave, valor) VALUES ('remito_letras', ?), ('remito_proximo', ?)
       ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor`,
      letras,
      String(cargas.length + 1)
    );
    await db.execAsync('PRAGMA user_version = 5');
  });
}

/**
 * Version 6: precio por kilo de cada calidad de la carga y dinero entregado
 * (src/lib/precios.ts). Los dos opcionales: sin fila en precios o con entrega
 * NULL, no se cargo. En una transaccion junto con el cambio de version, porque
 * ALTER TABLE fallaria si se repitiera despues de un corte.
 */
async function migrarPrecios(db: SQLiteDatabase) {
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      ALTER TABLE cargas ADD COLUMN entrega REAL;

      CREATE TABLE precios (
        carga_id TEXT NOT NULL REFERENCES cargas (id) ON DELETE CASCADE,
        calidad TEXT NOT NULL,
        precio REAL NOT NULL,
        PRIMARY KEY (carga_id, calidad)
      );

      PRAGMA user_version = 6;
    `);
  });
}
