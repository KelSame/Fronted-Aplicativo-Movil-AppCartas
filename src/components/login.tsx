import React, { useState } from 'react';
import {
  View,
  TextInput,
  Button,
  Text,
  Alert,
  StyleSheet,
  TouchableOpacity
} from 'react-native';
import { openDatabaseAsync } from 'expo-sqlite';
import { guardarSesion } from '../utils/sesion';
import { descargarDatos } from '../utils/sync';
import axios from 'axios';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../utils/navigation';
import { Ionicons } from '@expo/vector-icons';
import { getDatabase } from '../database/db';

const Login = () => {
  const [identificador, setIdentificador] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const iniciarSesion = async () => {
    if (!identificador || !contrasena) {
      Alert.alert('Error', 'Completa todos los campos.');
      return;
    }

    try {
      const { data } = await axios.post('http://192.168.1.2:3000/api/login', {
        identificador,
        contrasena
      });

      const usuario = data.usuario;

      const db = await getDatabase();
      await db.runAsync('DELETE FROM usuarios;');
      await db.runAsync(
        `INSERT OR REPLACE INTO usuarios (id, usuario, correo, contrasena)
         VALUES (?, ?, ?, ?);`,
        [usuario._id, usuario.usuario, usuario.correo, contrasena]
      );
      await guardarSesion(usuario._id);
      await descargarDatos(usuario._id);

      Alert.alert('Éxito', `Bienvenido, ${usuario.usuario}!`);
      navigation.navigate('Tabs', { screen: 'Inicio' });
    } catch (error) {
      console.error('❌ Error al iniciar sesión:', error);
      Alert.alert('Error', 'Credenciales incorrectas o fallo de conexión.');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Iniciar Sesión</Text>

      <TextInput
        style={styles.input}
        placeholder="Correo o usuario"
        value={identificador}
        onChangeText={setIdentificador}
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

      <Button title="Iniciar sesión" onPress={iniciarSesion} />

      <TouchableOpacity onPress={() => navigation.navigate('Register' as never)}>
        <Text style={styles.enlace}>¿No tienes cuenta? Regístrate aquí</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20 },
  title: { fontSize: 24, marginBottom: 20, textAlign: 'center' },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 5,
    padding: 10,
    marginBottom: 10,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  enlace: {
    marginTop: 12,
    color: '#007bff',
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
});

export default Login;
