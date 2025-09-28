import React, { useEffect, useState } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import LottieView from 'lottie-react-native';

interface CartaConDetalles {
  _id: string;
  nombre: string;
  rareza: string;
  tipos: string[];
  imagen: string;
  descripcion: string;
}

const PantallaAbrirSobre: React.FC = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const { cartas } = route.params as { cartas: CartaConDetalles[] };

  const [indice, setIndice] = useState(0);


  const cartaActual = cartas[indice];

  const siguienteCarta = () => {
    if (indice + 1 < cartas.length) {
      setIndice(indice + 1);
    } else {
      DeviceEventEmitter.emit('actualizarInicio'); // 🔥 actualiza Inicio dinámicamente
      navigation.goBack();
    }
  };


  return (
    <TouchableOpacity style={styles.container} onPress={siguienteCarta}>
      <Image source={{ uri: cartaActual.imagen }} style={styles.imagen} />
      <Text style={styles.nombre}>{cartaActual.nombre}</Text>
      <Text style={styles.descripcion}>{cartaActual.descripcion}</Text>
      <Text style={styles.rareza}>Rareza: {cartaActual.rareza}</Text>
      <Text style={styles.tip}>Toca para ver la siguiente carta</Text>
    </TouchableOpacity>
  );
};

export default PantallaAbrirSobre;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  imagen: {
    width: 250,
    height: 250,
    resizeMode: 'contain',
    marginBottom: 20,
  },
  nombre: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 10,
  },
  descripcion: {
    fontSize: 16,
    color: '#ccc',
    marginBottom: 10,
    textAlign: 'center',
  },
  rareza: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffa500',
    marginBottom: 20,
  },
  tip: {
    fontSize: 14,
    color: '#888',
    marginTop: 30,
  },
});
