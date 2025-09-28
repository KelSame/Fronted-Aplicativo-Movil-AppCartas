import React, { useState } from 'react';
import {
  View,
  TextInput,
  Button,
  Text,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity
} from 'react-native';
import { openDatabaseAsync } from 'expo-sqlite';
import { useNavigation } from '@react-navigation/native';
import { sincronizarConServidor } from '../utils/sync';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../database/db';

const requisitos: { texto: string; test: (c: string) => boolean }[] = [
  { texto: 'Tu contraseña debe contener al menos 6 caracteres', test: (c: string) => c.length >= 6 },
  { texto: 'Tu contraseña debe contener al menos una letra mayúscula', test: (c: string) => /[A-Z]/.test(c) },
  { texto: 'Tu contraseña debe contener al menos un número', test: (c: string) => /[0-9]/.test(c) },
  { texto: 'Tu contraseña debe contener al menos un caracter especial o símbolo', test: (c: string) => /[^A-Za-z0-9]/.test(c) }
];

const Register = () => {
  const [usuario, setUsuario] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const navigation = useNavigation();

  const validarUsuario = (texto: string): boolean => {
    if (!/[a-zA-Z]/.test(texto)) return false;
    return /^[a-zA-Z0-9._-]+$/.test(texto);
  };

  const validarCorreo = (texto: string): boolean => {
    const correoLimpio = texto.toLowerCase();
    const partes = correoLimpio.split('@');
    if (partes.length !== 2) return false;
    if (!/[a-zA-Z]/.test(partes[0])) return false;
    if (!/^[a-zA-Z0-9._-]+$/.test(partes[0])) return false;
    return partes[1] === 'gmail.com';
  };

  const registrar = async () => {
    if (!usuario.trim() || !correo.trim() || !contrasena.trim()) {
      Alert.alert('Error', 'Por favor, completa todos los campos.');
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

    const correoFinal = correo.split('@')[0] + '@gmail.com';

    if (/\s/.test(contrasena)) {
      Alert.alert('Error', 'La contraseña no puede contener espacios en blanco.');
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

      await db.withTransactionAsync(async () => {
        const existente = await db.getFirstAsync(
          'SELECT * FROM usuarios WHERE usuario = ? OR correo = ?;',
          [usuario, correoFinal]
        );

        if (existente) {
          Alert.alert('Error', 'El nombre de usuario o correo ya está en uso.');
          return;
        }

        await db.runAsync(
          'INSERT INTO usuarios (usuario, correo, contrasena) VALUES (?, ?, ?);',
          [usuario, correoFinal, contrasena]
        );

        const resultado = await db.getFirstAsync<{ id: number }>(
          'SELECT last_insert_rowid() as id;'
        );
        
        if (!resultado) {
          throw new Error('No se pudo obtener el ID del nuevo usuario');
        }

        const nuevoUsuario = await db.getFirstAsync<{
          id: number;
          usuario: string;
          correo: string;
        }>(
          'SELECT * FROM usuarios WHERE id = ?;',
          [resultado.id]
        );

        if (nuevoUsuario) {
          await sincronizarConServidor(
            {
              usuarioId: nuevoUsuario.id,
              usuario: nuevoUsuario.usuario,
              correo: nuevoUsuario.correo,
              contrasena,
            },
            [],
            { basicos: 0, raros: 0, elites: 0 },
            []
          );
        }

        Alert.alert('Registro exitoso', 'Ahora inicia sesión.');
        navigation.navigate('Login' as never);
      });
    } catch (error) {
      console.error('Error en el registro:', error);
      Alert.alert('Error', 'Ocurrió un error al registrar.');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Registro</Text>

        <TextInput
          style={styles.input}
          placeholder="Nombre de usuario"
          value={usuario}
          onChangeText={setUsuario}
          autoCapitalize="none"
        />

        <TextInput
          style={styles.input}
          placeholder="Correo (@gmail.com)"
          value={correo}
          onChangeText={setCorreo}
          autoCapitalize="none"
        />

        <View style={styles.passwordContainer}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Contraseña"
            value={contrasena}
            onChangeText={setContrasena}
            secureTextEntry={!mostrarContrasena}
          />
          <TouchableOpacity onPress={() => setMostrarContrasena((prev) => !prev)}>
            <Ionicons
              name={mostrarContrasena ? 'eye' : 'eye-off'}
              size={24}
              color="gray"
              style={{ marginLeft: 10 }}
            />
          </TouchableOpacity>
        </View>

        {requisitos.map((req, idx) => {
          const cumplido = req.test(contrasena);
          const color = contrasena.length === 0 ? '#777' : cumplido ? 'green' : 'red';
          const icon = cumplido ? 'checkmark-circle' : 'close-circle';

          return (
            <View key={idx} style={styles.requisitoItem}>
              <Ionicons name={icon} size={18} color={color} />
              <Text style={{ marginLeft: 6, color }}>{req.texto}</Text>
            </View>
          );
        })}

        <View style={styles.buttonContainer}>
          <Button title="Registrarse" onPress={registrar} />
        </View>
        <Button
          title="¿Ya tienes cuenta? Iniciar sesión"
          onPress={() => navigation.navigate('Login' as never)}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20, flexGrow: 1, justifyContent: 'center' },
  title: { fontSize: 24, marginBottom: 20, textAlign: 'center' },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 5,
    padding: 10,
    marginBottom: 15,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  requisitoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  buttonContainer: {
    marginBottom: 15,
  },
});

export default Register;
