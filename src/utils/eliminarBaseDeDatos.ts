import * as FileSystem from 'expo-file-system';

const dbPath = `${FileSystem.documentDirectory}SQLite/cartas.db`;

export const eliminarBaseDeDatos = async () => {
  try {
    const existe = await FileSystem.getInfoAsync(dbPath);

    if (existe.exists) {
      await FileSystem.deleteAsync(dbPath);
      console.log('🗑️ Base de datos eliminada con éxito.');
    } else {
      console.log('⚠️ La base de datos no existe.');
    }
  } catch (error) {
    console.error('❌ Error al eliminar la base de datos:', error);
  }
};
