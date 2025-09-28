import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY_USUARIO_ID = 'usuario_id';

export const guardarSesion = async (usuarioId: number) => {
  try {
    await AsyncStorage.setItem(KEY_USUARIO_ID, usuarioId.toString());
    console.log('✅ Sesión guardada:', usuarioId);
  } catch (error) {
    console.error('❌ Error al guardar sesión:', error);
  }
};

export const obtenerSesion = async (): Promise<number | null> => {
  try {
    const id = await AsyncStorage.getItem(KEY_USUARIO_ID);
    return id ? parseInt(id, 10) : null;
  } catch (error) {
    console.error('❌ Error al obtener sesión:', error);
    return null;
  }
};

export const cerrarSesion = async () => {
  try {
    await AsyncStorage.removeItem(KEY_USUARIO_ID);
    console.log('🔒 Sesión cerrada');
  } catch (error) {
    console.error('❌ Error al cerrar sesión:', error);
  }
};

export const eliminarSesion = async () => {
  try {
    await AsyncStorage.clear();
    console.log('🗑️ Sesión y datos eliminados de AsyncStorage');
  } catch (error) {
    console.error('❌ Error al eliminar la sesión:', error);
  }
};