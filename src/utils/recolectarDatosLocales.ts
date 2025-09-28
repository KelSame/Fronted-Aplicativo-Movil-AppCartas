import { openDatabaseAsync } from 'expo-sqlite';
import { getDatabase } from '../database/db';

export const recolectarDatosLocales = async () => {
  const db = await getDatabase();

  const usuario = await db.getFirstAsync<{
    id: number;
    usuario: string;
    correo: string;
    contrasena: string;
  }>('SELECT * FROM usuarios LIMIT 1;');

  if (!usuario) {
    throw new Error('No se encontró ningún usuario en la base de datos local.');
  }

  const cartas = await db.getAllAsync<{
    nombre: string;
    alias: string;
    rareza: string;
    cantidad: number;
    imagen: string;
    tipoNombre: string;
    tipoImagen: string;
  }>(
    'SELECT nombre, alias, rareza, cantidad, imagen, tipoNombre, tipoImagen FROM cartas WHERE usuarioId = ?;',
    [usuario.id]
  );

  const sobresTotales = await db.getFirstAsync<{
    basicos: number;
    raros: number;
    elites: number;
  }>(
    'SELECT basicos, raros, elites FROM sobres WHERE usuarioId = ?;',
    [usuario.id]
  );

  const sobres = {
    basicos: sobresTotales?.basicos ?? 0,
    raros: sobresTotales?.raros ?? 0,
    elites: sobresTotales?.elites ?? 0,
  };

  const historial = await db.getAllAsync<{
    id: string;
    usuarioId: number;
    tipo: string;
    precio: number;
    fecha: string;
  }>(
    'SELECT id, usuarioId, tipo, precio, fecha FROM historial WHERE usuarioId = ?;',
    [usuario.id]
  );

  return {
    usuario: {
      usuarioId: usuario.id,
      usuario: usuario.usuario,
      correo: usuario.correo,
      contrasena: usuario.contrasena,
    },
    cartas,
    sobres,
    historial,
  };
};
