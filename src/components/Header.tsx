import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, DeviceEventEmitter, SafeAreaView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { obtenerSesion } from '../utils/sesion';
import { getDatabase } from '../database/db';
import { RootStackParamList } from '../utils/navigation';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const Header = () => {
  const [usuario, setUsuario] = useState('Cargando...');
  const [monedas, setMonedas] = useState(0);
  const navigation = useNavigation<NavigationProp>();

  const cargarDatos = async () => {
    const usuarioId = await obtenerSesion();
    if (!usuarioId) return;

    try {
      // Obtener nombre de usuario y monedas desde la base de datos local
      const db = await getDatabase();
      const usuarioData = await db.getFirstAsync<{ usuario: string }>(
        'SELECT usuario FROM usuarios WHERE id = ?;',
        [usuarioId]
      );
      setUsuario(usuarioData?.usuario || 'Usuario');

      const monedasData = await db.getFirstAsync<{ monto: number }>(
        'SELECT monto FROM monedas WHERE usuarioId = ?;',
        [usuarioId]
      );
      setMonedas(monedasData?.monto || 0);

      // Obtener datos del backend como respaldo
      const infoRes = await fetch(`http://192.168.1.2:3000/api/download?usuarioId=${usuarioId}`);
      if (infoRes.ok) {
        const infoData = await infoRes.json();
        if (infoData.usuario?.usuario && !usuarioData?.usuario) {
          setUsuario(infoData.usuario.usuario);
        }
        if (infoData.monedas?.monto && !monedasData?.monto) {
          setMonedas(infoData.monedas.monto);
        }
      }
    } catch (error) {
      console.error('Error al cargar datos del header:', error);
    }
  };

  useEffect(() => {
    cargarDatos();

    // Escuchar eventos para actualizar monedas
    const listener = DeviceEventEmitter.addListener('actualizarInicio', cargarDatos);

    return () => {
      listener.remove();
    };
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.usuario}>👤 {usuario}</Text>
        <View style={styles.monedasContainer}>
          <Text style={styles.monedas}>🪙 {monedas}</Text>
          <TouchableOpacity
            style={styles.botonTienda}
            onPress={() => navigation.navigate('Tabs', { screen: 'Tienda' })}
          >
            <Text style={styles.botonTexto}>+</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: 'white',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 10,
    marginTop:22,
  },
  usuario: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  monedasContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  monedas: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFD700',
    marginRight: 10,
  },
  botonTienda: {
    backgroundColor: '#4CAF50',
    width: 28, // Reduje ligeramente el tamaño para mejor proporción
    height: 28,
    borderRadius: 14, // Ajustado para mantener el círculo
    justifyContent: 'center',
    alignItems: 'center',
  },
  botonTexto: {
    color: '#fff',
    fontSize: 18, // Reduje el tamaño de fuente para mejor centrado
    fontWeight: 'bold',
    lineHeight: 18, // Ajusta la altura de línea para centrado vertical
  },
});

export default Header;