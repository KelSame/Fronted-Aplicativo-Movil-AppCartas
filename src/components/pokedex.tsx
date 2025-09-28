import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Image,
  TextInput,
} from 'react-native';
import { openDatabaseAsync } from 'expo-sqlite';
import { obtenerSesion } from '../utils/sesion';
import { descargarDatos } from '../utils/sync';
import { getDatabase } from '../database/db';
import Header from './Header';

interface Tipo {
  nombre: string;
  imagen: string;
}

interface CartaExistente {
  nombre: string;
  rareza: string;
  imagen: string;
  descripcion: string;
  tipos: Tipo[];
}

const Pokedex = () => {
  const [cartas, setCartas] = useState<CartaExistente[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [filtradas, setFiltradas] = useState<CartaExistente[]>([]);

  useEffect(() => {
    const cargarPokedex = async () => {
      const usuarioId = await obtenerSesion();
      if (!usuarioId) return;
      await descargarDatos(usuarioId);

      const db = await getDatabase();
      const resultados = await db.getAllAsync<any>(
        'SELECT * FROM cartasExistentes;'
      );

      const cartasParseadas: CartaExistente[] = resultados.map((carta: any) => ({
        ...carta,
        tipos: JSON.parse(carta.tipos || '[]'),
      }));

      setCartas(cartasParseadas);
      setFiltradas(cartasParseadas);
    };

    cargarPokedex();
  }, []);

  useEffect(() => {
    const texto = busqueda.toLowerCase();
    if (texto === '') {
      setFiltradas(cartas);
    } else {
      const resultado = cartas.filter((carta) =>
        carta.nombre.toLowerCase().includes(texto)
      );
      setFiltradas(resultado);
    }
  }, [busqueda, cartas]);

  return (
    <>
      <Header />
      <ScrollView style={styles.container}>
        <Text style={styles.titulo}>Pokédex</Text>

        <TextInput
          style={styles.buscador}
          placeholder="🔍 Buscar Pokémon por su nombre"
          value={busqueda}
          onChangeText={setBusqueda}
        />

        {filtradas.length === 0 ? (
          <Text style={styles.texto}>No hay cartas disponibles.</Text>
        ) : (
          filtradas.map((carta, index) => (
            <View key={index} style={styles.carta}>
              <Image source={{ uri: carta.imagen }} style={styles.imagen} />
              <Text style={styles.nombre}>{carta.nombre}</Text>
              <Text style={styles.rareza}>Rareza: {carta.rareza}</Text>
              <View style={styles.tiposContainer}>
                {carta.tipos.map((tipo, idx) => (
                  <Image
                    key={idx}
                    source={{ uri: tipo.imagen }}
                    style={styles.tipoImagen}
                  />
                ))}
              </View>
              <Text style={styles.descripcion}>{carta.descripcion}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#F5F7FA', // Soft blue matching Inicio.tsx and Inventario.tsx
  },
  titulo: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 10,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  buscador: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  texto: {
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: '#555',
    marginTop: 20,
  },
  carta: {
    backgroundColor: '#FFFFFF',
    padding: 12, // Reduced from 16
    borderRadius: 16,
    marginBottom: 12, // Reduced from 16
    alignItems: 'center', // Center all child elements
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
  },
  imagen: {
    width: 120, // Increased from 110
    height: 120, // Increased from 110
    borderRadius: 8,
    marginBottom: 4, // Reduced from 10
  },
  nombre: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4, // Reduced from 10
    textAlign: 'center',
  },
  rareza: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4, // Reduced from 6
    textAlign: 'center',
  },
  tiposContainer: {
    flexDirection: 'row',
    justifyContent: 'center', // Center tipo images
    marginVertical: 4, // Reduced from 6
  },
  tipoImagen: {
    width: 24, // Reduced from 26
    height: 24, // Reduced from 26
    marginHorizontal: 6, // Adjusted from 4
  },
  descripcion: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginTop: 8, // Reduced from 10
    textAlign: 'center',
  },
});

export default Pokedex;