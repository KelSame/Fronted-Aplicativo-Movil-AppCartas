import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { obtenerSesion, cerrarSesion, eliminarSesion } from '../utils/sesion';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getDatabase } from '../database/db';
import Header from './Header';

type RootStackParamList = {
  Login: undefined;
  Tabs: undefined;
};

const requisitos = [
  { texto: 'Tu contraseña debe contener al menos 6 caracteres', test: (c: string) => c.length >= 6 },
  { texto: 'Tu contraseña debe contener al menos una letra mayúscula', test: (c: string) => /[A-Z]/.test(c) },
  { texto: 'Tu contraseña debe contener al menos un número', test: (c: string) => /[0-9]/.test(c) },
  { texto: 'Tu contraseña debe contener al menos un caracter especial o símbolo', test: (c: string) => /[^A-Za-z0-9]/.test(c) },
];

const validarUsuario = (texto: string) =>
  /[a-zA-Z]/.test(texto) && /^[a-zA-Z0-9._-]+$/.test(texto);

const validarCorreo = (texto: string) => {
  const partes = texto.toLowerCase().split('@');
  return (
    partes.length === 2 &&
    /[a-zA-Z]/.test(partes[0]) &&
    /^[a-zA-Z0-9._-]+$/.test(partes[0]) &&
    partes[1] === 'gmail.com'
  );
};

const Perfil = () => {
  const [usuarioId, setUsuarioId] = useState<number | null>(null);
  const [usuario, setUsuario] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasenaActual, setContrasenaActual] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mostrarContrasenaActual, setMostrarContrasenaActual] = useState(false);
  const [mostrarContrasena, setMostrarContrasena] = useState(false);

  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  useEffect(() => {
    const cargarPerfil = async () => {
      const id = await obtenerSesion();
      if (!id) return;
      setUsuarioId(id);

      const db = await getDatabase();
      const datos = await db.getFirstAsync<{ usuario: string; correo: string }>(
        'SELECT usuario, correo FROM usuarios WHERE id = ?;',
        [id]
      );
      if (datos) {
        setUsuario(datos.usuario);
        setCorreo(datos.correo);
      }
    };
    cargarPerfil();
  }, []);

  const actualizarPerfil = async () => {
    if (!usuario.trim() || !correo.trim()) {
      Alert.alert('Error', 'Completa los campos obligatorios.');
      return;
    }

    if (!validarUsuario(usuario)) {
      Alert.alert('Error', 'Nombre de usuario inválido.');
      return;
    }

    if (!validarCorreo(correo)) {
      Alert.alert('Error', 'Correo inválido. Debe ser @gmail.com');
      return;
    }

    try {
      const db = await getDatabase();

      // 🔄 Actualizar en SQLite local
      await db.runAsync(
        'UPDATE usuarios SET usuario = ?, correo = ? WHERE id = ?;',
        [usuario, correo.toLowerCase(), usuarioId]
      );

      // 🔄 Sincronizar con backend y verificar respuesta
      const res = await fetch('http://192.168.1.2:3000/api/updateUser', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuarioId, usuario, correo: correo.toLowerCase() }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Error desconocido');
      }

      Alert.alert('✅ Perfil actualizado correctamente');
    } catch (error) {
      console.error('❌ Error al actualizar perfil:', error);
      Alert.alert('Error', 'No se pudo actualizar el perfil.');
    }
  };

  const actualizarContrasena = async () => {
    if (!contrasenaActual.trim() || !contrasena.trim()) {
      Alert.alert('Error', 'Ingresa la contraseña actual y la nueva contraseña.');
      return;
    }

    if (/\s/.test(contrasena)) {
      Alert.alert('Error', 'La nueva contraseña no puede contener espacios.');
      return;
    }

    for (const req of requisitos) {
      if (!req.test(contrasena)) {
        Alert.alert('Error', req.texto);
        return;
      }
    }

    try {
      const db = await getDatabase();

      // Verificar la contraseña actual
      const usuarioData = await db.getFirstAsync<{ contrasena: string }>(
        'SELECT contrasena FROM usuarios WHERE id = ?;',
        [usuarioId]
      );

      if (!usuarioData) {
        Alert.alert('Error', 'No se encontró el usuario.');
        return;
      }

      if (usuarioData.contrasena !== contrasenaActual) {
        Alert.alert('Error', 'La contraseña actual es incorrecta.');
        return;
      }

      // Verificar que la nueva contraseña no sea igual a la actual
      if (contrasena === usuarioData.contrasena) {
        Alert.alert('Error', 'La nueva contraseña debe ser diferente a la actual.');
        return;
      }

      // Actualizar la contraseña en SQLite
      await db.runAsync(
        'UPDATE usuarios SET contrasena = ? WHERE id = ?;',
        [contrasena, usuarioId]
      );

      // Sincronizar con el backend
      const res = await fetch('http://192.168.1.2:3000/api/updateUser', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuarioId, contrasena }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Error desconocido');
      }

      Alert.alert('✅ Contraseña actualizada correctamente');
      setContrasenaActual('');
      setContrasena('');
      setMostrarContrasenaActual(false);
      setMostrarContrasena(false);
    } catch (error) {
      console.error('❌ Error al actualizar contraseña:', error);
      Alert.alert('Error', 'No se pudo actualizar la contraseña.');
    }
  };

  const eliminarCuenta = async () => {
    Alert.alert('Eliminar cuenta', 'Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            const db = await getDatabase();
            await db.withTransactionAsync(async () => {
              await db.runAsync('DELETE FROM usuarios WHERE id = ?;', [usuarioId]);
              await db.runAsync('DELETE FROM cartas WHERE usuarioId = ?;', [usuarioId]);
              await db.runAsync('DELETE FROM sobres WHERE usuarioId = ?;', [usuarioId]);
              await db.runAsync('DELETE FROM monedas WHERE usuarioId = ?;', [usuarioId]);
              await db.runAsync('DELETE FROM historial WHERE usuarioId = ?;', [usuarioId]);
            });
            await fetch('http://192.168.1.2:3000/api/deleteUser', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ usuarioId }),
            });
            await eliminarSesion();
            Alert.alert('✅ Cuenta eliminada');
            navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
          } catch (error) {
            console.error('❌ Error al eliminar cuenta:', error);
            Alert.alert('Error', 'No se pudo eliminar la cuenta.');
          }
        },
      },
    ]);
  };

  const cerrarSesionUsuario = async () => {
    await cerrarSesion();
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  return (
    <>
      <Header />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container}>
          <Text style={styles.title}>Perfil</Text>

          <TextInput
            style={styles.input}
            value={usuario}
            onChangeText={setUsuario}
            placeholder="Nombre de usuario"
            autoCapitalize="none"
          />
          <TextInput
            style={styles.input}
            value={correo}
            onChangeText={setCorreo}
            placeholder="Correo"
            autoCapitalize="none"
          />
          <TouchableOpacity style={styles.buttonContainer} onPress={actualizarPerfil}>
            <View style={styles.boton}>
              <Text style={styles.botonTexto}>Actualizar Perfil</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.passwordContainer}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Contraseña actual"
              value={contrasenaActual}
              onChangeText={setContrasenaActual}
              secureTextEntry={!mostrarContrasenaActual}
            />
            <TouchableOpacity onPress={() => setMostrarContrasenaActual((prev) => !prev)}>
              <Ionicons
                name={mostrarContrasenaActual ? 'eye' : 'eye-off'}
                size={24}
                color="#333"
                style={{ marginLeft: 10 }}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.passwordContainer}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Nueva contraseña"
              value={contrasena}
              onChangeText={setContrasena}
              secureTextEntry={!mostrarContrasena}
            />
            <TouchableOpacity onPress={() => setMostrarContrasena((prev) => !prev)}>
              <Ionicons
                name={mostrarContrasena ? 'eye' : 'eye-off'}
                size={24}
                color="#333"
                style={{ marginLeft: 10 }}
              />
            </TouchableOpacity>
          </View>

          {requisitos.map((req, idx) => {
            const cumplido = req.test(contrasena);
            const color = contrasena.length === 0 ? '#777' : cumplido ? '#4CAF50' : '#FF3B30';
            const icon = cumplido ? 'checkmark-circle' : 'close-circle';
            return (
              <View key={idx} style={styles.requisitoItem}>
                <Ionicons name={icon} size={16} color={color} />
                <Text style={[styles.requisitoTexto, { color }]}>{req.texto}</Text>
              </View>
            );
          })}

          <TouchableOpacity style={styles.buttonContainer} onPress={actualizarContrasena}>
            <View style={styles.boton}>
              <Text style={styles.botonTexto}>Actualizar Contraseña</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.buttonContainer} onPress={eliminarCuenta}>
            <View style={[styles.boton, styles.botonEliminar]}>
              <Text style={styles.botonTexto}>Eliminar Cuenta</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={styles.buttonContainer} onPress={cerrarSesionUsuario}>
            <View style={[styles.boton, styles.botonCerrarSesion]}>
              <Text style={styles.botonTexto}>Cerrar Sesión</Text>
            </View>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    flexGrow: 1,
    backgroundColor: '#F5F7FA', // Soft blue matching other components
    alignItems: 'center', // Center content
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 16,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 14,
    alignSelf: 'stretch', // Full width
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    alignSelf: 'stretch',
  },
  requisitoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    alignSelf: 'stretch', // Full width for left-aligned text
  },
  requisitoTexto: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '500',
  },
  buttonContainer: {
    marginBottom: 12,
    alignSelf: 'stretch', // Full width for centering
  },
  boton: {
    backgroundColor: '#007AFF', // Blue for primary actions
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  botonEliminar: {
    backgroundColor: '#FF3B30', // Red for destructive action
  },
  botonCerrarSesion: {
    backgroundColor: '#B0BEC5', // Grey for logout
  },
  botonTexto: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default Perfil;