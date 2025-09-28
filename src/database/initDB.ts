import { openDatabaseAsync } from 'expo-sqlite';
import { getDatabase } from './db';

export const iniciarBaseDeDatos = async () => {
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS cartas (
        id TEXT,
        usuarioId INTEGER,
        nombre TEXT,
        alias TEXT,
        rareza TEXT,
        cantidad INTEGER,
        modificado INTEGER DEFAULT 0,
        imagen TEXT,
        tipoNombre TEXT,
        tipoImagen TEXT,
        bloqueada INTEGER DEFAULT 0,
        PRIMARY KEY (usuarioId, id)
      );
    `);

    try {
      await db.execAsync(`ALTER TABLE cartas ADD COLUMN cartaExistenteId TEXT;`);
      console.log(`✅ Columna 'cartaExistenteId' agregada a cartas`);
    } catch (error) {
      console.log('ℹ️ La columna "cartaExistenteId" ya existe o no se pudo agregar:', String(error));
    }

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS cartasExistentes (
        _id TEXT PRIMARY KEY,
        nombre TEXT,
        rareza TEXT,
        imagen TEXT,
        tipoNombre TEXT,
        tipoImagen TEXT,
        descripcion TEXT,
        tipos TEXT
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario TEXT UNIQUE,
        correo TEXT UNIQUE,
        contrasena TEXT,
        contrasenaBloqueo TEXT,
        dolares REAL DEFAULT 0
      );
    `);

    try {
      await db.execAsync(`ALTER TABLE usuarios ADD COLUMN rol TEXT DEFAULT 'usuario';`);
    } catch (error) {
      console.log('ℹ️ La columna "rol" ya existe o no se pudo agregar:', String(error));
    }

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS monedas (
        usuarioId INTEGER PRIMARY KEY,
        monto INTEGER
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS sobres (
        usuarioId INTEGER PRIMARY KEY
      );
    `);

    const columnasSobres = ['basicos', 'raros', 'elites'];
    for (const columna of columnasSobres) {
      try {
        await db.execAsync(`ALTER TABLE sobres ADD COLUMN ${columna} INTEGER DEFAULT 0;`);
        console.log(`✅ Columna '${columna}' agregada a sobres`);
      } catch (error) {
        console.log(`ℹ️ La columna '${columna}' ya existe en sobres o no se pudo agregar`);
      }
    }

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS historial (
        id TEXT PRIMARY KEY,
        usuarioId INTEGER,
        tipo TEXT,
        precio REAL,
        fecha TEXT
      );
    `);
    try {
      await db.execAsync(`ALTER TABLE historial ADD COLUMN tipo TEXT;`);
      console.log(`✅ Columna 'tipo' agregada a historial`);
    } catch (error) {
      console.log(`ℹ️ La columna 'tipo' ya existe en historial o no se pudo agregar:`, String(error));
    }
  });

  console.log('✅ Base de datos inicializada correctamente');
};