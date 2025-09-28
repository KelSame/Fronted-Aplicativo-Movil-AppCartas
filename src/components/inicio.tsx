import React, { useEffect, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Image,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { obtenerSesion } from '../utils/sesion';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../utils/navigation';
import { abrirSobre as abrirSobreDesdeHelper } from '../funciones/abrirSobre';
import Header from './Header';

interface Sobre {
  tipo: 'basico' | 'raro' | 'elite';
  imagen: string;
  cantidad: number;
}

const Inicio = () => {
  const [cartasTotales, setCartasTotales] = useState(0);
  const [sobres, setSobres] = useState<Sobre[]>([]);
  const [indexSeleccionado, setIndexSeleccionado] = useState(0);
  const [cargando, setCargando] = useState(true);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const cargarDatos = async () => {
    try {
      const usuarioId = await obtenerSesion();
      if (!usuarioId) throw new Error('No hay sesión activa');

      const [infoRes, sobresRes] = await Promise.all([
        fetch(`http://192.168.1.2:3000/api/download?usuarioId=${usuarioId}`),
        fetch(`http://192.168.1.2:3000/api/sobres/${usuarioId}`),
      ]);

      if (!infoRes.ok || !sobresRes.ok) {
        const errores = [
          !infoRes.ok && `❌ /download: ${infoRes.status}`,
          !sobresRes.ok && `❌ /sobres: ${sobresRes.status}`,
        ]
          .filter(Boolean)
          .join(' | ');
        throw new Error(errores);
      }

      const infoData = await infoRes.json();
      const sobresData = await sobresRes.json();

      const totalCartas = infoData.cartas?.reduce((sum: number, c: any) => sum + c.cantidad, 0) || 0;

      setCartasTotales(totalCartas);
      setSobres(sobresData);
    } catch (error) {
      console.error('❌ Error al cargar datos en Inicio:', error);
      Alert.alert('Error', 'No se pudieron cargar los datos');
    } finally {
      setCargando(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargarDatos();
    }, [])
  );

  useEffect(() => {
    cargarDatos();

    const listener = DeviceEventEmitter.addListener('actualizarInicio', () => {
      cargarDatos();
    });

    return () => {
      listener.remove();
    };
  }, []);

  const abrirSobre = async () => {
    try {
      const sobre = sobres[indexSeleccionado];
      if (!sobre || sobre.cantidad <= 0) {
        Alert.alert('Sin sobres', 'No tienes sobres disponibles de este tipo.');
        return;
      }
      const cartasObtenidas = await abrirSobreDesdeHelper(sobre.tipo);
      navigation.navigate('AbrirSobre', {
        cartas: cartasObtenidas,
      });
    } catch (error) {
      console.error('❌ Error al abrir sobre:', error);
      Alert.alert('Error', (error as Error).message || 'No se pudo abrir el sobre');
    }
  };

  const sobreActual = sobres[indexSeleccionado];

  if (cargando) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <>
      <Header />
      <View style={styles.container}>
        <Text style={styles.subTitle}>Tus Sobres</Text>

        {sobres.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.label}>No tienes sobres disponibles</Text>
            <TouchableOpacity
              style={styles.irTienda}
              onPress={() => navigation.navigate('Tabs', { screen: 'Tienda' })}
            >
              <View style={styles.button}>
                <Text style={styles.irTiendaTexto}>Ir a la Tienda</Text>
              </View>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <FlatList
              horizontal
              data={sobres}
              keyExtractor={(item) => item.tipo}
              initialNumToRender={sobres.length}
              renderItem={({ item, index }) => (
                <TouchableOpacity
                  style={[
                    styles.sobreContainer,
                    index === indexSeleccionado && styles.sobreActivo,
                  ]}
                  onPress={() => setIndexSeleccionado(index)}
                >
                  <Image
                    source={{ uri: item.imagen }}
                    style={styles.imagenSobre}
                  />
                  <Text style={styles.tipoTexto}>
                    {item.tipo.toUpperCase()} ({item.cantidad})
                  </Text>
                </TouchableOpacity>
              )}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.flatList}
            />

            {sobreActual?.cantidad > 0 && (
              <TouchableOpacity style={styles.abrirBtn} onPress={abrirSobre}>
                <View style={styles.button}>
                  <Text style={styles.abrirTexto}>Abrir Sobre</Text>
                </View>
              </TouchableOpacity>
            )}
          </>
        )}

        <View style={styles.stats}>
          <Text style={styles.statTexto}>Cartas Totales: {cartasTotales}</Text>
        </View>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#F5F7FA',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F7FA',
  },
  subTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
    marginVertical: 12,
    letterSpacing: 0.5,
  },
  sobreContainer: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 6, // Reducido de 10 a 6 para menos espacio vertical
    marginHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
    transform: [{ scale: 1 }],
  },
  sobreActivo: {
    transform: [{ scale: 1.05 }],
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  imagenSobre: {
    width: 140,
    height: 200,
    resizeMode: 'contain',
    borderRadius: 12,
  },
  tipoTexto: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginTop: 4, // Reducido de 8 a 4 para menos espacio debajo de la imagen
    textAlign: 'center',
  },
  flatList: {
    paddingVertical: 82,
  },
  abrirBtn: {
    marginTop: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  button: {
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  abrirTexto: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  irTienda: {
    marginTop: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  irTiendaTexto: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  card: {
    width: '90%',
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    marginTop: 20,
  },
  label: {
    fontSize: 16,
    color: '#555',
    marginBottom: 12,
    textAlign: 'center',
  },
  stats: {
    marginTop: 24,
    alignItems: 'center',
  },
  statTexto: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
    marginVertical: 6,
  },
});

export default Inicio;