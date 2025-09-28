import { openDatabaseAsync } from 'expo-sqlite';
import axios from 'axios';
import { CartaConDetalles } from '../utils/types';
import { obtenerSesion } from '../utils/sesion';
import { getDatabase } from '../database/db';

export const abrirSobre = async (
  rareza: 'basico' | 'raro' | 'elite'
): Promise<CartaConDetalles[]> => {
  try {
    const usuarioId = await obtenerSesion();
    if (!usuarioId) throw new Error('No hay sesión activa');

    const { data } = await axios.post('http://192.168.1.2:3000/api/abrir-sobre', {
      usuarioId,
      tipo: rareza,
    });

    const cartasObtenidas: CartaConDetalles[] = data.cartas;
    const db = await getDatabase();

    await db.withTransactionAsync(async () => {
      for (const carta of cartasObtenidas) {
        const idCarta = carta._id;

        const existente = await db.getFirstAsync<{ cantidad: number }>(
          'SELECT cantidad FROM cartas WHERE usuarioId = ? AND id = ?;',
          [usuarioId, idCarta]
        );

        if (existente) {
          await db.runAsync(
            'UPDATE cartas SET cantidad = cantidad + 1 WHERE usuarioId = ? AND id = ?;',
            [usuarioId, idCarta]
          );
        } else {
          await db.runAsync(
            `INSERT INTO cartas (id, usuarioId, nombre, alias, rareza, cantidad)
             VALUES (?, ?, ?, ?, ?, ?);`,
            [
              idCarta,
              usuarioId,
              carta.nombre,
              carta.nombre, // alias inicial
              carta.rareza,
              1,
            ]
          );
        }
      }

      // 🔻 Actualizar la tabla de sobres (SQLite)
      const columna = rareza + 's'; // basico → basicos
      const sobres = await db.getFirstAsync<{ [key: string]: number }>(
        `SELECT ${columna} FROM sobres WHERE usuarioId = ?;`,
        [usuarioId]
      );

      const nuevos = Math.max((sobres?.[columna] ?? 1) - 1, 0);
      await db.runAsync(
        `UPDATE sobres SET ${columna} = ? WHERE usuarioId = ?;`,
        [nuevos, usuarioId]
      );
    });

    return cartasObtenidas;
  } catch (error) {
    console.error('❌ Error al abrir sobre:', error);
    throw error;
  }
};
