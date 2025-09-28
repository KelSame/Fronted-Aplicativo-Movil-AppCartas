import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Alert,
  DeviceEventEmitter,
  FlatList,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/FontAwesome';
import { getDatabase } from '../database/db';
import { obtenerSesion } from '../utils/sesion';
import { RootStackParamList } from '../utils/navigation';
import { sincronizarConServidor, descargarDatos } from '../utils/sync';
import { Sobres, EntradaHistorial, Usuario } from '../utils/types';
import Header from './Header';

// Definir el tipo para los elementos del historial
interface HistorialItem {
  id: string;
  usuarioId: number;
  tipo: 'monedas_a_dolares' | 'retiro_dolares';
  precio: number;
  fecha: string;
}

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const CambioMonedas = () => {
  const navigation = useNavigation<NavigationProp>();
  const [saldoDolares, setSaldoDolares] = useState(0);
  const [monedas, setMonedas] = useState(0);
  const [montoRetiro, setMontoRetiro] = useState('');
  const [numeroCelular, setNumeroCelular] = useState('');
  const [loading, setLoading] = useState(false);
  const [retiroStatus, setRetiroStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [retiroMessage, setRetiroMessage] = useState('');
  const [selectedHistoryType, setSelectedHistoryType] = useState<'monedas_a_dolares' | 'retiro_dolares'>('monedas_a_dolares');
  const [historial, setHistorial] = useState<HistorialItem[]>([]);
  const [usuarioId, setUsuarioId] = useState<number>(0);

  const opcionesCambio = [1, 5, 10, 15, 20];
  const tasaCambio = 100000;

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    const id = await obtenerSesion();
    if (!id) {
      console.error('❌ No se encontró la sesión del usuario');
      Alert.alert('Error', 'No se encontró la sesión del usuario');
      return;
    }
    const parsedId = Number(id);
    setUsuarioId(parsedId);
    console.log('🔍 Iniciando carga de datos para usuarioId:', parsedId);

    try {
      setLoading(true);
      await descargarDatos(
        parsedId,
        () => console.log('⏳ Iniciando sincronización de datos...'),
        () => console.log('✅ Datos sincronizados desde el servidor'),
        (error) => {
          console.error('❌ Error al sincronizar datos:', error);
          Alert.alert('Error', 'No se pudieron sincronizar los datos con el servidor');
        }
      );

      const db = await getDatabase();
      const monedasData = await db.getFirstAsync<{ monto: number }>(
        'SELECT monto FROM monedas WHERE usuarioId = ?',
        [parsedId]
      );
      const dolaresData = await db.getFirstAsync<{ dolares: number }>(
        'SELECT dolares FROM usuarios WHERE id = ?',
        [parsedId]
      );
      const historialData = await db.getAllAsync<HistorialItem>(
        'SELECT * FROM historial WHERE usuarioId = ? AND (tipo = ? OR tipo = ?) ORDER BY fecha DESC',
        [parsedId, 'monedas_a_dolares', 'retiro_dolares']
      );

      console.log('📊 Datos cargados localmente:', {
        monedas: monedasData?.monto ?? 0,
        dolares: dolaresData?.dolares ?? 0,
        historial: historialData
      });

      setMonedas(monedasData?.monto ?? 0);
      setSaldoDolares(dolaresData?.dolares ?? 0);
      setHistorial(historialData || []);
    } catch (error) {
      console.error('❌ Error al cargar datos:', error);
      Alert.alert('Error', 'No se pudieron cargar los datos');
    } finally {
      setLoading(false);
    }
  };

  const obtenerSobres = async (): Promise<Sobres> => {
    const db = await getDatabase();
    const sobresData = await db.getFirstAsync<Sobres>(
      'SELECT basicos, raros, elites FROM sobres WHERE usuarioId = ?',
      [usuarioId]
    );
    console.log('📦 Sobres obtenidos:', sobresData);
    return sobresData || { basicos: 0, raros: 0, elites: 0 };
  };

  const handleCambioMonedas = async (dolares: number) => {
    if (monedas < dolares * tasaCambio) {
      Alert.alert('Error', 'No tienes suficientes monedas');
      return;
    }

    Alert.alert(
      'Confirmar Cambio',
      `¿Deseas cambiar ${(dolares * tasaCambio).toLocaleString('es-PE')} monedas por ${dolares} dólar${dolares > 1 ? 'es' : ''}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar',
          onPress: async () => {
            setLoading(true);
            try {
              const db = await getDatabase();
              const historialId = `${usuarioId}-${Date.now()}`;
              console.log('🔄 Iniciando cambio de monedas:', { dolares, monedasARestar: dolares * tasaCambio });

              await db.withTransactionAsync(async () => {
                await db.runAsync(
                  'UPDATE monedas SET monto = monto - ? WHERE usuarioId = ?',
                  [dolares * tasaCambio, usuarioId]
                );
                await db.runAsync(
                  'UPDATE usuarios SET dolares = dolares + ? WHERE id = ?',
                  [dolares, usuarioId]
                );
                await db.runAsync(
                  'INSERT INTO historial (id, usuarioId, tipo, precio, fecha) VALUES (?, ?, ?, ?, ?)',
                  [historialId, usuarioId, 'monedas_a_dolares', dolares, new Date().toISOString()]
                );
              });

              const monedasData = await db.getFirstAsync<{ monto: number }>(
                'SELECT monto FROM monedas WHERE usuarioId = ?',
                [usuarioId]
              );
              const usuarioData = await db.getFirstAsync<{
                usuario: string;
                correo: string;
                contrasena: string;
                dolares: number;
              }>(
                'SELECT usuario, correo, contrasena, dolares FROM usuarios WHERE id = ?',
                [usuarioId]
              );
              if (!usuarioData || !monedasData) {
                throw new Error('No se encontró el usuario o las monedas');
              }
              console.log('📍 Estado local después de actualizar:', {
                monedas: monedasData.monto,
                dolares: usuarioData.dolares
              });

              const usuario: Usuario = {
                usuarioId,
                usuario: usuarioData.usuario,
                correo: usuarioData.correo,
                contrasena: usuarioData.contrasena,
                dolares: usuarioData.dolares,
                monto: monedasData.monto
              };
              const sobres = await obtenerSobres();
              console.log('📤 Enviando datos al servidor:', usuario);

              await sincronizarConServidor(
                usuario,
                [],
                sobres,
                [{ id: historialId, usuarioId, tipo: 'monedas_a_dolares', precio: dolares, fecha: new Date().toISOString() }]
              );

              await cargarDatos();
              DeviceEventEmitter.emit('actualizarInicio');
              console.log('✅ Cambio de monedas completado, evento "actualizarInicio" emitido');
              Alert.alert('Éxito', `Se cambiaron ${(dolares * tasaCambio).toLocaleString('es-PE')} monedas por ${dolares} dólar${dolares > 1 ? 'es' : ''}`);
            } catch (error) {
              console.error('❌ Error al cambiar monedas:', error);
              Alert.alert('Error', 'No se pudo realizar el cambio');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const handleRetiro = async () => {
    const monto = parseFloat(montoRetiro);
    if (!monto || monto <= 0 || monto > saldoDolares) {
      setRetiroStatus('error');
      setRetiroMessage('El monto debe ser un número positivo menor o igual a tu saldo disponible');
      return;
    }
    if (!numeroCelular || !/^\d{9}$/.test(numeroCelular)) {
      setRetiroStatus('error');
      setRetiroMessage('El número de celular debe tener exactamente 9 dígitos');
      return;
    }

    setRetiroStatus('loading');
    setRetiroMessage('');
    setLoading(true);

    setTimeout(async () => {
      try {
        const db = await getDatabase();
        const historialId = `${usuarioId}-${Date.now()}`;
        console.log('🔄 Iniciando retiro de dólares:', { monto });

        await db.withTransactionAsync(async () => {
          await db.runAsync(
            'UPDATE usuarios SET dolares = dolares - ? WHERE id = ?',
            [monto, usuarioId]
          );
          await db.runAsync(
            'INSERT INTO historial (id, usuarioId, tipo, precio, fecha) VALUES (?, ?, ?, ?, ?)',
            [historialId, usuarioId, 'retiro_dolares', monto, new Date().toISOString()]
          );
        });

        const monedasData = await db.getFirstAsync<{ monto: number }>(
          'SELECT monto FROM monedas WHERE usuarioId = ?',
          [usuarioId]
        );
        const usuarioData = await db.getFirstAsync<{
          usuario: string;
          correo: string;
          contrasena: string;
          dolares: number;
        }>(
          'SELECT usuario, correo, contrasena, dolares FROM usuarios WHERE id = ?',
          [usuarioId]
        );
        if (!usuarioData || !monedasData) {
          throw new Error('No se encontró el usuario o las monedas');
        }
        console.log('📍 Estado local después de actualizar:', {
          monedas: monedasData.monto,
          dolares: usuarioData.dolares
        });

        const usuario: Usuario = {
          usuarioId,
          usuario: usuarioData.usuario,
          correo: usuarioData.correo,
          contrasena: usuarioData.contrasena,
          dolares: usuarioData.dolares,
          monto: monedasData.monto
        };
        const sobres = await obtenerSobres();
        console.log('📤 Enviando datos al servidor:', usuario);

        await sincronizarConServidor(
          usuario,
          [],
          sobres,
          [{ id: historialId, usuarioId, tipo: 'retiro_dolares', precio: monto, fecha: new Date().toISOString() }]
        );

        await cargarDatos();
        DeviceEventEmitter.emit('actualizarInicio');
        console.log('✅ Retiro completado, evento "actualizarInicio" emitido');
        setRetiroStatus('success');
        setRetiroMessage('Dinero retirado exitosamente. Se te enviará vía Yape en 1-24 horas.');
        setMontoRetiro('');
        setNumeroCelular('');
      } catch (error) {
        console.error('❌ Error al realizar retiro:', error);
        setRetiroStatus('error');
        setRetiroMessage('No se pudo realizar el retiro');
      } finally {
        setLoading(false);
        // Resetear el estado después de 5 segundos para ocultar el mensaje
        setTimeout(() => {
          setRetiroStatus('idle');
          setRetiroMessage('');
        }, 5000);
      }
    }, 2000);
  };

  // Validar el monto para permitir solo hasta dos decimales
  const handleMontoChange = (text: string) => {
    if (text === '' || /^\d*\.?\d{0,2}$/.test(text)) {
      setMontoRetiro(text);
      setRetiroStatus('idle');
      setRetiroMessage('');
    } else {
      setRetiroStatus('error');
      setRetiroMessage('El monto no puede tener más de dos decimales');
      // No actualizamos el monto para evitar entradas inválidas
    }
  };

  // Definir los datos para el FlatList
  const secciones = [
    {
      id: 'saldo',
      render: () => (
        <View style={styles.saldoContainer}>
          <Text style={styles.saldoText}>Saldo actual: ${saldoDolares.toFixed(2)}</Text>
        </View>
      ),
    },
    {
      id: 'cambio',
      render: () => (
        <View style={styles.cambioContainer}>
          <Text style={styles.sectionTitle}>Cambiar monedas a dólares</Text>
          <Text style={styles.monedasText}>Monedas disponibles: {monedas.toLocaleString('es-PE')}</Text>
          <View style={styles.botonesContainer}>
            {opcionesCambio.map((dolares) => (
              <TouchableOpacity
                key={dolares}
                style={[styles.botonCambio, monedas < dolares * tasaCambio && styles.botonDeshabilitado]}
                onPress={() => handleCambioMonedas(dolares)}
                disabled={monedas < dolares * tasaCambio || loading}
              >
                <Text style={styles.botonCambioText}>
                  ${dolares} ({(dolares * tasaCambio).toLocaleString('es-PE')} monedas)
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ),
    },
    {
      id: 'retiro',
      render: () => (
        <View style={styles.retiroContainer}>
          <Text style={styles.sectionTitle}>Retirar dólares</Text>
          <Text style={styles.infoText}>Ingresa un monto positivo menor o igual a tu saldo (ejemplo: 10.00)</Text>
          <TextInput
            style={styles.input}
            placeholder="Ejemplo: 10.00"
            keyboardType="numeric"
            value={montoRetiro}
            onChangeText={handleMontoChange}
            editable={!loading}
          />
          <Text style={styles.infoText}>Ingresa un número de celular de 9 dígitos (ejemplo: 912345678)</Text>
          <TextInput
            style={styles.input}
            placeholder="Ejemplo: 912345678"
            keyboardType="phone-pad"
            value={numeroCelular}
            onChangeText={setNumeroCelular}
            editable={!loading}
            maxLength={9}
          />
          {retiroStatus === 'loading' && (
            <View style={styles.statusContainer}>
              <ActivityIndicator size="large" color="#007bff" />
            </View>
          )}
          {retiroStatus === 'success' && (
            <View style={styles.statusContainer}>
              <Icon name="check-circle" size={50} color="#4CAF50" />
              <Text style={styles.successMessage}>{retiroMessage}</Text>
            </View>
          )}
          {retiroStatus === 'error' && (
            <View style={styles.statusContainer}>
              <Text style={styles.errorMessage}>{retiroMessage}</Text>
            </View>
          )}
          <TouchableOpacity
            style={[styles.botonRetiro, loading && styles.botonDeshabilitado]}
            onPress={handleRetiro}
            disabled={loading}
          >
            <Text style={styles.botonRetiroText}>Confirmar Retiro</Text>
          </TouchableOpacity>
        </View>
      ),
    },
    {
      id: 'historial',
      render: () => (
        <View style={styles.historialContainer}>
          <Text style={styles.sectionTitle}>Movimientos</Text>
          <Picker
            selectedValue={selectedHistoryType}
            style={styles.picker}
            onValueChange={(value: 'monedas_a_dolares' | 'retiro_dolares') => setSelectedHistoryType(value)}
            enabled={!loading}
          >
            <Picker.Item label="Monedas a Dólares" value="monedas_a_dolares" />
            <Picker.Item label="Retiros de Dólares" value="retiro_dolares" />
          </Picker>
        </View>
      ),
    },
    ...historial
      .filter((h) => h.tipo === selectedHistoryType)
      .map((item) => ({
        id: item.id,
        render: () => (
          <View style={styles.historialItem}>
            <Text>{item.tipo === 'monedas_a_dolares' ? `Cambio: ${item.precio} USD` : `Retiro: ${item.precio} USD`}</Text>
            <Text>{new Date(item.fecha).toLocaleString()}</Text>
          </View>
        ),
      })),
  ];

  return (
    <>
      <Header />
      <View style={styles.container}>
        {loading && (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#007bff" />
          </View>
        )}
        <FlatList
          data={secciones}
          renderItem={({ item }) => item.render()}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.contentContainer}
        />
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingTop: 60,
  },
  contentContainer: {
    padding: 20,
  },
  saldoContainer: {
    marginBottom: 20,
    alignItems: 'center',
  },
  saldoText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  cambioContainer: {
    width: '100%',
    marginBottom: 20,
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 10,
    color: '#333',
  },
  monedasText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 10,
  },
  botonesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  botonCambio: {
    backgroundColor: '#007bff',
    padding: 10,
    borderRadius: 5,
    margin: 5,
    minWidth: 120,
    alignItems: 'center',
  },
  botonCambioText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  botonDeshabilitado: {
    backgroundColor: '#ccc',
  },
  retiroContainer: {
    width: '100%',
    marginBottom: 20,
    alignItems: 'center',
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    padding: 10,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 5,
    marginBottom: 10,
    backgroundColor: '#fff',
  },
  statusContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    minHeight: 60,
  },
  successMessage: {
    fontSize: 16,
    color: '#4CAF50',
    textAlign: 'center',
    marginTop: 5,
  },
  errorMessage: {
    fontSize: 16,
    color: '#D32F2F',
    textAlign: 'center',
    marginTop: 5,
  },
  botonRetiro: {
    backgroundColor: '#4CAF50',
    padding: 15,
    borderRadius: 5,
    width: '100%',
    alignItems: 'center',
  },
  botonRetiroText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  loaderContainer: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -25 }, { translateY: -25 }],
    zIndex: 1,
  },
  historialContainer: {
    width: '100%',
    alignItems: 'center',
  },
  picker: {
    width: '100%',
    marginBottom: 10,
  },
  historialItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
});

export default CambioMonedas;