import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { openDatabaseAsync } from 'expo-sqlite';
import { obtenerSesion } from '../utils/sesion';
import { getDatabase } from '../database/db';

type HistorialItem = {
  usuarioId: number;
  tipo: string;
  precio: number;
  fecha: string;
};

const Historial = () => {
  const [historial, setHistorial] = useState<HistorialItem[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const cargarHistorial = async () => {
      try {
        const usuarioId = await obtenerSesion();
        if (!usuarioId) throw new Error('No hay sesión activa');

        const db = await getDatabase();
        const historialDB = await db.getAllAsync<HistorialItem>(
          'SELECT usuarioId, tipo, precio, fecha FROM historial WHERE usuarioId = ? ORDER BY fecha DESC;',
          [usuarioId]
        );

        setHistorial(historialDB);
      } catch (error) {
        console.error('❌ Error al cargar historial:', error);
      } finally {
        setCargando(false);
      }
    };

    cargarHistorial();
  }, []);

  if (cargando) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#000" />
      </View>
    );
  }

  if (historial.length === 0) {
    return (
      <View style={styles.centered}>
        <Text style={styles.emptyText}>Aún no tienes historial de compras.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={historial}
      keyExtractor={(_, index) => index.toString()}
      contentContainerStyle={styles.listContainer}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.label}>Usuario ID: <Text style={styles.value}>{item.usuarioId}</Text></Text>
          <Text style={styles.label}>Tipo de sobre: <Text style={styles.value}>{item.tipo}</Text></Text>
          <Text style={styles.label}>Precio: <Text style={styles.value}>S/ {item.precio}</Text></Text>
          <Text style={styles.label}>Fecha: <Text style={styles.value}>{new Date(item.fecha).toLocaleString()}</Text></Text>
        </View>
      )}
    />
  );
};

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#555',
  },
  listContainer: {
    padding: 16,
  },
  card: {
    backgroundColor: '#f4f4f4',
    padding: 16,
    borderRadius: 10,
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  value: {
    fontWeight: 'normal',
    color: '#333',
  },
});

export default Historial;
