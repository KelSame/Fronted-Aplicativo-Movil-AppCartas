import { openDatabaseAsync } from 'expo-sqlite';
import { getDatabase } from '../database/db';

export const venderCarta = async (usuarioId: number, cartaId: string): Promise<{
  mensaje: string;
  nuevaCantidad: number;
  montoActualizado: number;
  dolares: number;
} | null> => {
  try {
    const respuesta = await fetch('http://192.168.1.2:3000/api/vender-carta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuarioId, cartaId }),
    });

    const data = await respuesta.json();

    if (!respuesta.ok) {
      console.error('❌ Error al vender carta:', data?.mensaje || 'Error desconocido');
      return null;
    }

    const db = await getDatabase();

    await db.withTransactionAsync(async () => {
      if (data.nuevaCantidad === 0) {
        await db.runAsync('DELETE FROM cartas WHERE id = ? AND usuarioId = ?;', [cartaId, usuarioId]);
      } else {
        await db.runAsync(
          'UPDATE cartas SET cantidad = ? WHERE id = ? AND usuarioId = ?;',
          [data.nuevaCantidad, cartaId, usuarioId]
        );
      }

      await db.runAsync(
        'UPDATE monedas SET monto = ? WHERE usuarioId = ?;',
        [data.montoActualizado, usuarioId]
      );
    });

    console.log('✅ Carta vendida correctamente.');

    return {
      mensaje: data.mensaje,
      nuevaCantidad: data.nuevaCantidad,
      montoActualizado: data.montoActualizado,
      dolares: data.dolares,
    };

  } catch (error) {
    console.error('❌ Error al conectar con el backend:', error);
    return null;
  }
};