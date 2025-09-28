import React, { useEffect, useState } from 'react';
import { View, Text, Image, FlatList, TouchableOpacity, StyleSheet, Alert, ScrollView, DeviceEventEmitter } from 'react-native';
import axios from 'axios';
import { openDatabaseAsync } from 'expo-sqlite';
import { obtenerSesion } from '../utils/sesion';
import { Video, ResizeMode } from 'expo-av';
import Modal from 'react-native-modal';
import { getDatabase } from '../database/db';
import Header from './Header';

const Tienda = () => {
  const [monedas, setMonedas] = useState(0);
  const [usuarioId, setUsuarioId] = useState<number | null>(null);
  const [sobres, setSobres] = useState<any[]>([]);
  const [intentos, setIntentos] = useState({ paquete150: 0, paquete300: 0, paquete600: 0 });
  const [mostrarVideoModal, setMostrarVideoModal] = useState(false);
  const [callbackVideo, setCallbackVideo] = useState<() => void>(() => {});
  const [tiempoRestante, setTiempoRestante] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      const id = await obtenerSesion();
      if (!id) return;
      setUsuarioId(id);

      const db = await getDatabase();
      const resultado = await db.getFirstAsync<{ monto: number }>(
        'SELECT monto FROM monedas WHERE usuarioId = ?;',
        [id]
      );
      setMonedas(resultado?.monto || 0);

      const sobresRes = await axios.get(`http://192.168.1.2:3000/api/sobres/${id}`);
      setSobres(sobresRes.data);

      const intentosRes = await axios.get(`http://192.168.1.2:3000/api/intentos/${id}`).catch(() => null);
      if (intentosRes?.data) {
        setIntentos(intentosRes.data);
      }
  
      if (intentosRes?.data?.intentosRestantes) {
        setIntentos(intentosRes.data.intentosRestantes);
      }
    };
    fetchData();

    if (!usuarioId) return;

    const intervalo = setInterval(async () => {
      const ahora = new Date();
      const siguienteReinicio = new Date(Math.ceil(ahora.getTime() / (5 * 60 * 1000)) * (5 * 60 * 1000));
      const msRestantes = siguienteReinicio.getTime() - ahora.getTime();

      const minutos = Math.floor(msRestantes / 60000);
      const segundos = Math.floor((msRestantes % 60000) / 1000);

      const hora = siguienteReinicio.toLocaleTimeString('es-PE', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

      setTiempoRestante(`${minutos}m ${segundos}s (⏰ ${hora})`);

      try {
        const res = await axios.get(`http://192.168.1.2:3000/api/intentos/${usuarioId}`);
        if (res?.data) {
          setIntentos(res.data);
        }
      } catch (_) {}
    }, 5000);

    return () => clearInterval(intervalo);
  }, [usuarioId]);

  const comprarSobre = async (tipo: string) => {
    if (!usuarioId) return;
    try {
      const res = await axios.post('http://192.168.1.2:3000/api/comprar-sobre', {
        usuarioId,
        tipo,
      });
      setMonedas(res.data.nuevoMonto);
      DeviceEventEmitter.emit('actualizarInicio');
      Alert.alert('✅ Sobre comprado exitosamente');
    } catch (error: any) {
      Alert.alert('❌ No se pudo comprar el sobre', error?.response?.data?.mensaje || 'Error');
    }
  };

  const mostrarVideo = (callback: () => void) => {
    setCallbackVideo(() => callback);
    setMostrarVideoModal(true);
  };

  const canjearConAnuncio = (cantidad: number) => {
    Alert.alert(
      'Recompensa por anuncio',
      '¿Quieres ver un anuncio para recibir las monedas?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Sí',
          onPress: () => {
            mostrarVideo(() => {
              canjearMonedas(cantidad);
            });
          },
        },
      ]
    );
  };
  
  const canjearMonedas = async (cantidad: number) => {
    if (!usuarioId) return;
    try {
      const res = await axios.post('http://192.168.1.2:3000/api/canjear-monedas', {
        usuarioId,
        cantidad,
      });
      setMonedas(res.data.nuevoMonto);
      setIntentos(res.data.intentosRestantes);
      DeviceEventEmitter.emit('actualizarInicio');
      Alert.alert(`✅ Has recibido ${cantidad} monedas`);
    } catch (e: any) {
      Alert.alert('❌ Error', e?.response?.data?.mensaje || 'Error');
    }
  };

  return (
    <>
      <Header />
      <View style={styles.container}>
        <Text style={styles.titulo}>🛒 Tienda</Text>

        <Text style={styles.subtitulo}>Sobres disponibles</Text>
        <FlatList
          data={sobres}
          horizontal
          keyExtractor={(item) => item.tipo}
          renderItem={({ item }) => (
            <View style={styles.sobreContainer}>
              <Image source={{ uri: item.imagen }} style={styles.sobreImagen} />
              <Text style={styles.nombreSobre}>{item.tipo.toUpperCase()}</Text>
              <TouchableOpacity onPress={() => comprarSobre(item.tipo)}>
                <View style={styles.boton}>
                  <Text style={styles.botonTexto}>
                    {`Comprar (${item.tipo === 'basico' ? 100 : item.tipo === 'raro' ? 250 : 550} 🪙)`}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          )}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sobreList}
        />

        <Text style={styles.subtitulo}>Comprar monedas</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.paquetesMonedas}
        >
          {[150, 300, 600].map((cantidad) => (
            <View key={cantidad} style={styles.paquete}>
              <Text style={styles.paqueteTexto}>+{cantidad} 🪙</Text>
              <TouchableOpacity
                onPress={() => canjearConAnuncio(cantidad)}
                disabled={(intentos as any)[`paquete${cantidad}`] <= 0}
              >
                <View style={[styles.boton, (intentos as any)[`paquete${cantidad}`] <= 0 && styles.botonDeshabilitado]}>
                  <Text style={styles.botonTexto}>Obtener</Text>
                </View>
              </TouchableOpacity>
              <Text style={styles.intentosTexto}>
                Intentos restantes: {(intentos as any)[`paquete${cantidad}`]}
              </Text>
              <Text style={styles.tiempoTexto}>
                Reintentos en: {tiempoRestante}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>

      <Modal isVisible={mostrarVideoModal}>
        <View style={styles.modalContainer}>
          <Video
            source={require('../../assets/anuncio2.mp4')}
            rate={1.0}
            volume={1.0}
            isMuted={false}
            resizeMode={ResizeMode.CONTAIN}
            shouldPlay
            useNativeControls
            onPlaybackStatusUpdate={(status) => {
              if (status.isLoaded && status.didJustFinish) {
                setMostrarVideoModal(false);
                callbackVideo();
              }
            }}
            style={styles.video}
          />
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#F5F7FA', // Soft blue matching other components
  },
  titulo: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
    color: '#1A1A1A',
    letterSpacing: 0.5,
  },
  subtitulo: {
    fontSize: 20,
    fontWeight: '700',
    marginVertical: 10,
    color: '#1A1A1A',
  },
  sobreList: {
    paddingVertical: 10,
  },
  sobreContainer: {
    marginRight: 8, // Reduced from 12
    alignItems: 'center', // Center content
    width: 140, // Increased from 120
    backgroundColor: '#FFFFFF',
    borderRadius: 16, // Increased from 12
    padding: 8, // Reduced from 10
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  sobreImagen: {
    width: 120, // Increased from 100
    height: 140, // Increased from 120
    borderRadius: 8,
    marginBottom: 4, // Reduced from 8
  },
  nombreSobre: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4, // Reduced from 8
    textAlign: 'center',
  },
  paquetesMonedas: {
    paddingVertical: 10,
    paddingHorizontal: 5,
  },
  paquete: {
    alignItems: 'center', // Center content
    backgroundColor: '#FFFFFF',
    borderRadius: 16, // Increased from 12
    padding: 12, // Reduced from 15
    marginRight: 8, // Reduced from 12
    width: 140,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  paqueteTexto: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333', // Changed from #FFD700
    marginBottom: 4, // Reduced from 8
    textAlign: 'center',
  },
  intentosTexto: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333', // Changed from #555
    marginTop: 4, // Reduced from 5
    textAlign: 'center',
  },
  tiempoTexto: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333', // Changed from #888
    marginTop: 4, // Reduced from 5
    textAlign: 'center',
  },
  boton: {
    backgroundColor: '#007AFF', // Blue for primary action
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
  botonDeshabilitado: {
    backgroundColor: '#B0BEC5', // Grey for disabled state
    opacity: 0.6,
  },
  botonTexto: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF', // Changed from black
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    overflow: 'hidden',
  },
  video: {
    width: '100%',
    height: 280, // Adjusted from 300
    borderRadius: 10,
  },
});

export default Tienda;