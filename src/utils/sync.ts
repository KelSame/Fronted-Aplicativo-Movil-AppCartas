import { openDatabaseAsync } from "expo-sqlite";
import { getDatabase } from "../database/db";
import { Sobres, EntradaHistorial } from "../utils/types";

export const sincronizarConServidor = async (
  usuario: { usuarioId: number; usuario: string; correo: string; contrasena: string; contrasenaBloqueo?: string; monto?: number; dolares?: number },
  cartas: { nombre: string; alias: string; rareza: string; cantidad: number; bloqueada: boolean }[],
  sobres: Sobres,
  historial: EntradaHistorial[] = []
) => {
  try {
    const respuesta = await fetch('http://192.168.1.2:3000/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usuario,
        cartas,
        sobres,
        historial,
      }),
    });

    const data = await respuesta.json();
    console.log('✅ Sincronización completada:', data);
  } catch (error) {
    console.error('❌ Error al sincronizar:', error);
  }
};

export const descargarDatos = async (
  usuarioId: number,
  onStart?: () => void,
  onSuccess?: () => void,
  onError?: (error: any) => void
) => {
  try {
    if (onStart) onStart();

    const db = await getDatabase();
    // Obtener monto desde la tabla monedas
    const monedasLocal = await db.getFirstAsync<{ monto: number }>(
      'SELECT monto FROM monedas WHERE usuarioId = ?;',
      [usuarioId]
    );
    // Obtener dolares desde la tabla usuarios
    const usuarioLocal = await db.getFirstAsync<{ dolares: number }>(
      'SELECT dolares FROM usuarios WHERE id = ?;',
      [usuarioId]
    );

    const respuesta = await fetch(`http://192.168.1.2:3000/api/download?usuarioId=${usuarioId}`);
    if (!respuesta.ok) {
      throw new Error(`❌ Respuesta inválida del servidor: ${respuesta.status}`);
    }

    const data = await respuesta.json();
    console.log('📥 Datos recibidos desde backend:', data);

    await db.withTransactionAsync(async () => {
      // Actualizar monedas y dólares
      if (data.usuario) {
        const monto = data.usuario.monto !== undefined ? data.usuario.monto : (monedasLocal?.monto || 0);
        const dolares = data.usuario.dolares !== undefined ? data.usuario.dolares : (usuarioLocal?.dolares || 0);
        await db.runAsync(
          'UPDATE usuarios SET contrasenaBloqueo = ?, dolares = ? WHERE id = ?;',
          [data.usuario.contrasenaBloqueo || null, dolares, usuarioId]
        );
        await db.runAsync(
          'INSERT OR REPLACE INTO monedas (usuarioId, monto) VALUES (?, ?);',
          [usuarioId, monto]
        );
      }

      // Eliminar datos antiguos
      await db.runAsync('DELETE FROM cartas WHERE usuarioId = ?;', [usuarioId]);
      await db.runAsync('DELETE FROM sobres WHERE usuarioId = ?;', [usuarioId]);
      await db.runAsync('DELETE FROM historial WHERE usuarioId = ?;', [usuarioId]);
      await db.runAsync('DELETE FROM cartasExistentes;');

      // Insertar cartas
      for (const carta of data.cartas || []) {
        console.log('📥 Carta recibida desde backend:', {
          id: carta._id,
          usuarioId,
          nombre: carta.nombre,
          alias: carta.alias,
          rareza: carta.rareza,
          cantidad: carta.cantidad,
          bloqueada: carta.bloqueada,
          imagen: carta.imagen,
          tipoNombre: carta.tipoNombre,
          tipoImagen: carta.tipoImagen,
        });

        await db.runAsync(
          `INSERT INTO cartas 
            (id, usuarioId, nombre, alias, rareza, cantidad, modificado, imagen, tipoNombre, tipoImagen, bloqueada, cartaExistenteId) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            carta._id,
            usuarioId,
            carta.nombre,
            carta.alias,
            carta.rareza,
            carta.cantidad,
            0,
            carta.imagen,
            carta.tipoNombre || '',
            carta.tipoImagen || '',
            carta.bloqueada ? 1 : 0,
            carta._id
          ]
        );
      }

      // Insertar sobres
      if (data.sobres) {
        await db.runAsync(
          'INSERT INTO sobres (usuarioId, basicos, raros, elites) VALUES (?, ?, ?, ?);',
          [
            usuarioId,
            data.sobres.basicos ?? 0,
            data.sobres.raros ?? 0,
            data.sobres.elites ?? 0
          ]
        );
      }

      // Insertar historial
      for (const h of data.historial || []) {
        await db.runAsync(
          'INSERT INTO historial (id, usuarioId, tipo, precio, fecha) VALUES (?, ?, ?, ?, ?);',
          [h._id, usuarioId, h.tipo, h.precio, h.fecha]
        );
      }

      // Insertar cartas existentes
      for (const c of data.cartasExistentes || []) {
        await db.runAsync(
          `INSERT INTO cartasExistentes 
            (_id, nombre, rareza, imagen, tipoNombre, tipoImagen, descripcion, tipos) 
          VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            c._id,
            c.nombre,
            c.rareza,
            c.imagen,
            c.tipoNombre || '',
            c.tipoImagen || '',
            c.descripcion || '',
            JSON.stringify(c.tipos || [])
          ]
        );
      }
    });

    console.log('✅ Datos descargados y sincronizados localmente.');
    if (onSuccess) onSuccess();
  } catch (error) {
    console.error('❌ Error al descargar datos:', error);
    if (onError) onError(error);
  }
};