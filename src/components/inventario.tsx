import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, Image, TouchableOpacity, Alert, TextInput, DeviceEventEmitter } from 'react-native';
import { getDatabase } from '../database/db';
import { descargarDatos, sincronizarConServidor } from '../utils/sync';
import { venderCarta } from '../funciones/venderCarta';
import { useFocusEffect } from '@react-navigation/native';
import axios from 'axios';
import Toast from 'react-native-root-toast';
import { Ionicons } from '@expo/vector-icons';
import Modal from 'react-native-modal';
import Header from './Header';

type Carta = {
  id: string;
  nombre: string;
  alias: string;
  rareza: string;
  cantidad: number;
  imagen: string;
  tipoNombre: string;
  tipoImagen: string;
  bloqueada: boolean;
  cartaExistenteId: string;
};

const Inventario = () => {
  const [cartas, setCartas] = useState<Carta[]>([]);
  const [filtradas, setFiltradas] = useState<Carta[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [usuarioId, setUsuarioId] = useState<number | null>(null);
  const [mostrarModalContrasena, setMostrarModalContrasena] = useState(false);
  const [mostrarModalValidarContrasena, setMostrarModalValidarContrasena] = useState(false);
  const [contrasenaBloqueo, setContrasenaBloqueo] = useState('');
  const [mostrarContrasenaBloqueo, setMostrarContrasenaBloqueo] = useState(false);
  const [contrasenaValidar, setContrasenaValidar] = useState('');
  const [accionPendiente, setAccionPendiente] = useState<null | ((contrasena: string) => void)>(null);
  const [cartaSeleccionada, setCartaSeleccionada] = useState<Carta | null>(null);

  const valoresPorRareza: Record<string, number> = {
    común: 5,
    raro: 10,
    épico: 20,
    legendario: 50,
  };

  useFocusEffect(
    useCallback(() => {
      cargarCartas();
    }, [])
  );

  useEffect(() => {
    const texto = busqueda.toLowerCase();
    if (texto === '') {
      setFiltradas(cartas);
    } else {
      const resultado = cartas.filter(
        (carta) =>
          carta.nombre.toLowerCase().includes(texto) ||
          carta.alias.toLowerCase().includes(texto)
      );
      setFiltradas(resultado);
    }
  }, [busqueda, cartas]);

  const mostrarToast = (mensaje: string, esExito: boolean) => {
    Toast.show(mensaje, {
      duration: Toast.durations.LONG,
      position: Toast.positions.TOP,
      shadow: true,
      animation: true,
      hideOnPress: true,
      backgroundColor: esExito ? '#4CAF50' : '#FF3B30',
      textColor: '#fff',
    });
  };

  const cargarCartas = async () => {
    const db = await getDatabase();

    // Obtener el usuario desde la tabla usuarios
    const usuario = await db.getFirstAsync<{ id: number; dolares: number }>(
      'SELECT id, dolares FROM usuarios LIMIT 1;'
    );

    if (!usuario) {
      console.log('❌ No hay usuario en SQLite');
      mostrarToast('❌ No hay usuario logueado', false);
      return;
    }

    // Obtener monto desde la tabla monedas
    const monedas = await db.getFirstAsync<{ monto: number }>(
      'SELECT monto FROM monedas WHERE usuarioId = ?;',
      [usuario.id]
    );

    const monto = monedas?.monto || 0;

    console.log('📌 Usuario ID:', usuario.id, 'Monto:', monto, 'Dólares:', usuario.dolares);
    setUsuarioId(usuario.id);

    try {
      await descargarDatos(
        usuario.id,
        () => console.log('📥 Iniciando descarga de datos...'),
        () => console.log('✅ Descarga de datos completada'),
        (error) => {
          console.error('❌ Error en descargarDatos:', error);
          mostrarToast('❌ Error al descargar datos', false);
        }
      );
    } catch (error) {
      console.error('❌ Error al llamar a descargarDatos:', error);
      mostrarToast('❌ Error al descargar datos', false);
      return;
    }

    const cartasLocales = await db.getAllAsync<Carta>(
      'SELECT * FROM cartas WHERE usuarioId = ?;',
      [usuario.id]
    );

    const cartasConBooleanos = cartasLocales.map(carta => ({
      ...carta,
      bloqueada: !!carta.bloqueada,
    }));

    console.log('🧩 Cartas encontradas en SQLite:', JSON.stringify(cartasConBooleanos, null, 2));
    setCartas(cartasConBooleanos);
    setFiltradas(cartasConBooleanos);

    if (cartasConBooleanos.length === 0) {
      mostrarToast('⚠️ No se encontraron cartas en el inventario', false);
    }
  };

  const establecerContrasenaBloqueo = async () => {
    if (!usuarioId || !contrasenaBloqueo.trim()) {
      mostrarToast('❌ Ingresa una contraseña válida', false);
      return;
    }

    try {
      const db = await getDatabase();
      const usuarioData = await db.getFirstAsync<{ usuario: string; correo: string; contrasena: string; contrasenaBloqueo: string | null; dolares: number }>(
        'SELECT usuario, correo, contrasena, contrasenaBloqueo, dolares FROM usuarios WHERE id = ?;',
        [usuarioId]
      );

      if (!usuarioData) {
        mostrarToast('❌ Error al obtener datos del usuario', false);
        return;
      }

      // Obtener monto desde la tabla monedas
      const monedas = await db.getFirstAsync<{ monto: number }>(
        'SELECT monto FROM monedas WHERE usuarioId = ?;',
        [usuarioId]
      );

      const monto = monedas?.monto || 0;

      await db.runAsync(
        'UPDATE usuarios SET contrasenaBloqueo = ? WHERE id = ?;',
        [contrasenaBloqueo, usuarioId]
      );

      await axios.post('http://192.168.1.2:3000/api/establecer-contrasena-bloqueo', {
        usuarioId,
        contrasenaBloqueo,
      });

      await sincronizarConServidor(
        { usuarioId, usuario: usuarioData.usuario, correo: usuarioData.correo, contrasena: usuarioData.contrasena, contrasenaBloqueo: contrasenaBloqueo, monto, dolares: usuarioData.dolares },
        [], // No enviamos cartas, solo la contraseña
        { basicos: 0, raros: 0, elites: 0 }
      );

      setMostrarModalContrasena(false);
      setContrasenaBloqueo('');
      mostrarToast('✅ Contraseña de bloqueo establecida', true);

      if (cartaSeleccionada) {
        await manejarBloqueo(cartaSeleccionada, true);
      }
    } catch (error) {
      console.error('❌ Error al establecer contraseña de bloqueo:', error);
      mostrarToast('❌ Error al establecer contraseña', false);
    }
  };

  const validarContrasenaBloqueo = async (contrasena: string, callback: () => void) => {
    if (!usuarioId) return;

    try {
      const res = await axios.post('http://192.168.1.2:3000/api/validar-contrasena-bloqueo', {
        usuarioId,
        contrasena,
      });

      if (res.data.valida) {
        setMostrarModalValidarContrasena(false);
        setContrasenaValidar('');
        setAccionPendiente(null);
        callback();
      } else {
        setContrasenaValidar('');
        mostrarToast('❌ Contraseña incorrecta', false);
      }
    } catch (error) {
      console.error('❌ Error al validar contraseña:', error);
      mostrarToast('❌ Error al validar contraseña', false);
    }
  };

  const manejarBloqueo = async (carta: Carta, bloquear: boolean) => {
    if (!usuarioId) {
      mostrarToast('❌ No hay usuario logueado', false);
      return;
    }

    const db = await getDatabase();
    const usuario = await db.getFirstAsync<{ contrasenaBloqueo: string | null }>(
      'SELECT contrasenaBloqueo FROM usuarios WHERE id = ?;',
      [usuarioId]
    );

    if (!usuario) {
      mostrarToast('❌ Error al obtener datos del usuario', false);
      return;
    }

    if (bloquear && !usuario.contrasenaBloqueo) {
      setCartaSeleccionada(carta);
      setMostrarModalContrasena(true);
      return;
    }

    if (!bloquear && carta.bloqueada) {
      setCartaSeleccionada(carta);
      setAccionPendiente(() => (contrasena: string) => {
        validarContrasenaBloqueo(contrasena, async () => {
          await actualizarCartaBloqueo(carta, false);
        });
      });
      setMostrarModalValidarContrasena(true);
      return;
    }

    await actualizarCartaBloqueo(carta, bloquear);
  };

  const actualizarCartaBloqueo = async (carta: Carta, bloquear: boolean) => {
    if (!usuarioId) return;

    try {
      const db = await getDatabase();
      await db.runAsync(
        'UPDATE cartas SET bloqueada = ? WHERE id = ? AND usuarioId = ?;',
        [bloquear ? 1 : 0, carta.id, usuarioId]
      );

      await axios.post('http://192.168.1.2:3000/api/bloquear-carta', {
        usuarioId,
        cartaId: carta.cartaExistenteId,
        bloqueada: bloquear,
      });

      // Actualizar el estado local
      setCartas(prevCartas =>
        prevCartas.map(c =>
          c.id === carta.id ? { ...c, bloqueada: bloquear } : c
        )
      );
      setFiltradas(prevFiltradas =>
        prevFiltradas.map(c =>
          c.id === carta.id ? { ...c, bloqueada: bloquear } : c
        )
      );

      // Obtener datos del usuario para sincronización
      const usuarioData = await db.getFirstAsync<{ usuario: string; correo: string; contrasena: string; contrasenaBloqueo: string | null; dolares: number }>(
        'SELECT usuario, correo, contrasena, contrasenaBloqueo, dolares FROM usuarios WHERE id = ?;',
        [usuarioId]
      );

      if (!usuarioData) {
        mostrarToast('❌ Error al obtener datos del usuario para sincronización', false);
        return;
      }

      // Obtener monto desde la tabla monedas
      const monedas = await db.getFirstAsync<{ monto: number }>(
        'SELECT monto FROM monedas WHERE usuarioId = ?;',
        [usuarioId]
      );

      const monto = monedas?.monto || 0;

      console.log(`📤 Sincronizando carta: ${carta.nombre}, cantidad: ${carta.cantidad}, bloqueada: ${bloquear}`);
      await sincronizarConServidor(
        { usuarioId, usuario: usuarioData.usuario, correo: usuarioData.correo, contrasena: usuarioData.contrasena, contrasenaBloqueo: usuarioData.contrasenaBloqueo || undefined, monto, dolares: usuarioData.dolares },
        [{ nombre: carta.nombre, alias: carta.alias, rareza: carta.rareza, cantidad: carta.cantidad, bloqueada: bloquear }],
        { basicos: 0, raros: 0, elites: 0 }
      );

      mostrarToast(`✅ Carta ${bloquear ? 'bloqueada' : 'desbloqueada'} exitosamente`, true);
    } catch (error) {
      console.error(`❌ Error al ${bloquear ? 'bloquear' : 'desbloquear'} carta:`, error);
      mostrarToast(`❌ Error al ${bloquear ? 'bloquear' : 'desbloquear'} carta`, false);
    }
  };

  const cambiarAlias = async (id: string, nuevoAlias: string) => {
    if (!usuarioId) {
      mostrarToast('❌ No hay usuario logueado', false);
      return;
    }

    const db = await getDatabase();

    const carta = await db.getFirstAsync<Carta>(
      'SELECT * FROM cartas WHERE id = ? AND usuarioId = ?;',
      [id, usuarioId]
    );

    if (!carta) {
      mostrarToast('❌ Carta no encontrada', false);
      return;
    }

    try {
      await axios.post('http://192.168.1.2:3000/api/actualizar-alias', {
        usuarioId,
        cartaId: carta.cartaExistenteId,
        nuevoAlias,
      });

      await db.runAsync(
        'UPDATE cartas SET alias = ? WHERE id = ? AND usuarioId = ?;',
        [nuevoAlias, id, usuarioId]
      );

      // Actualizar el estado local
      setCartas(prevCartas =>
        prevCartas.map(c =>
          c.id === id ? { ...c, alias: nuevoAlias } : c
        )
      );
      setFiltradas(prevFiltradas =>
        prevFiltradas.map(c =>
          c.id === id ? { ...c, alias: nuevoAlias } : c
        )
      );

      // Obtener datos del usuario para sincronización
      const usuarioData = await db.getFirstAsync<{ usuario: string; correo: string; contrasena: string; contrasenaBloqueo: string | null; dolares: number }>(
        'SELECT usuario, correo, contrasena, contrasenaBloqueo, dolares FROM usuarios WHERE id = ?;',
        [usuarioId]
      );

      if (!usuarioData) {
        mostrarToast('❌ Error al obtener datos del usuario para sincronización', false);
        return;
      }

      // Obtener monto desde la tabla monedas
      const monedas = await db.getFirstAsync<{ monto: number }>(
        'SELECT monto FROM monedas WHERE usuarioId = ?;',
        [usuarioId]
      );

      const monto = monedas?.monto || 0;

      await sincronizarConServidor(
        { usuarioId, usuario: usuarioData.usuario, correo: usuarioData.correo, contrasena: usuarioData.contrasena, contrasenaBloqueo: usuarioData.contrasenaBloqueo || undefined, monto, dolares: usuarioData.dolares },
        [{ nombre: carta.nombre, alias: nuevoAlias, rareza: carta.rareza, cantidad: carta.cantidad, bloqueada: carta.bloqueada }],
        { basicos: 0, raros: 0, elites: 0 }
      );

      mostrarToast('✅ Alias actualizado exitosamente', true);
    } catch (error) {
      console.error('❌ Error al actualizar alias en backend:', error);
      mostrarToast('❌ Error al actualizar alias', false);
    }
  };

  const confirmarVenta = async (id: string) => {
    const db = await getDatabase();
    const usuario = await db.getFirstAsync<{ id: number; dolares: number }>(
      'SELECT id, dolares FROM usuarios LIMIT 1;'
    );

    if (!usuario) {
      mostrarToast('❌ No hay usuario logueado', false);
      return;
    }

    const carta = await db.getFirstAsync<Carta>(
      'SELECT * FROM cartas WHERE id = ? AND usuarioId = ?;',
      [id, usuario.id]
    );

    if (!carta) {
      mostrarToast('❌ Carta no encontrada para vender', false);
      return;
    }

    if (carta.bloqueada) {
      mostrarToast('❌ La carta está bloqueada y no se puede vender', false);
      return;
    }

    Alert.alert('¿Estás seguro?', '¿Quieres vender esta carta?', [
      { text: 'Cancelar' },
      {
        text: 'Vender',
        onPress: async () => {
          try {
            const response = await venderCarta(usuario.id, carta.cartaExistenteId);
            if (!response) {
              throw new Error('Respuesta nula de venderCarta');
            }
            const { nuevaCantidad, montoActualizado } = response;

            // Actualizar la base de datos local
            if (nuevaCantidad <= 0) {
              await db.runAsync(
                'DELETE FROM cartas WHERE id = ? AND usuarioId = ?;',
                [id, usuario.id]
              );
              setCartas(prevCartas => prevCartas.filter(c => c.id !== id));
              setFiltradas(prevFiltradas => prevFiltradas.filter(c => c.id !== id));
            } else {
              await db.runAsync(
                'UPDATE cartas SET cantidad = ? WHERE id = ? AND usuarioId = ?;',
                [nuevaCantidad, id, usuario.id]
              );
              setCartas(prevCartas =>
                prevCartas.map(c =>
                  c.id === id ? { ...c, cantidad: nuevaCantidad } : c
                )
              );
              setFiltradas(prevFiltradas =>
                prevFiltradas.map(c =>
                  c.id === id ? { ...c, cantidad: nuevaCantidad } : c
                )
              );
            }

            // Actualizar monedas y dólares en la base de datos local
            await db.runAsync(
              'UPDATE usuarios SET dolares = ? WHERE id = ?;',
              [usuario.dolares, usuario.id]
            );
            await db.runAsync(
              'INSERT OR REPLACE INTO monedas (usuarioId, monto) VALUES (?, ?);',
              [usuario.id, montoActualizado]
            );

            // Obtener datos del usuario para sincronización
            const usuarioData = await db.getFirstAsync<{ usuario: string; correo: string; contrasena: string; contrasenaBloqueo: string | null; dolares: number }>(
              'SELECT usuario, correo, contrasena, contrasenaBloqueo, dolares FROM usuarios WHERE id = ?;',
              [usuario.id]
            );

            if (!usuarioData) {
              mostrarToast('❌ Error al obtener datos del usuario para sincronización', false);
              return;
            }

            await sincronizarConServidor(
              { usuarioId: usuario.id, usuario: usuarioData.usuario, correo: usuarioData.correo, contrasena: usuarioData.contrasena, contrasenaBloqueo: usuarioData.contrasenaBloqueo || undefined, monto: montoActualizado, dolares: usuarioData.dolares },
              nuevaCantidad > 0 ? [{ nombre: carta.nombre, alias: carta.alias, rareza: carta.rareza, cantidad: nuevaCantidad, bloqueada: carta.bloqueada }] : [],
              { basicos: 0, raros: 0, elites: 0 }
            );

            DeviceEventEmitter.emit('actualizarInicio');
            mostrarToast(`✅ Carta vendida exitosamente por ${valoresPorRareza[carta.rareza] || '?'} 🪙`, true);
          } catch (error) {
            console.error('❌ Error al vender carta:', error);
            mostrarToast('❌ Error al vender carta', false);
          }
        },
      },
    ]);
  };

  const CartaItem = ({ item, onAliasChange, onVender }: {
    item: Carta;
    onAliasChange: (id: string, alias: string) => void;
    onVender: (id: string) => void;
  }) => {
    const [nuevoAlias, setNuevoAlias] = useState(item.alias);

    return (
      <View style={styles.carta}>
        <View style={styles.lockContainer}>
          <TouchableOpacity onPress={() => manejarBloqueo(item, !item.bloqueada)}>
            <Ionicons
              name={item.bloqueada ? 'lock-closed' : 'lock-open'}
              size={24}
              color={item.bloqueada ? '#FF3B30' : '#4CAF50'}
            />
          </TouchableOpacity>
        </View>
        <Text style={styles.nombre}>{item.nombre}</Text>
        <Image source={{ uri: item.imagen }} style={styles.monstruo} />
        <Text style={styles.textoSecundario}>Alias: {item.alias}</Text>
        <Text style={styles.textoSecundario}>Rareza: {item.rareza}</Text>
        <Text style={styles.textoSecundario}>Cantidad: {item.cantidad}</Text>
        <View style={styles.tipo}>
          <Image source={{ uri: item.tipoImagen }} style={styles.tipoImagen} />
          <Text style={styles.textoSecundario}>{item.tipoNombre}</Text>
        </View>
        <TextInput
          value={nuevoAlias}
          onChangeText={setNuevoAlias}
          placeholder="Nuevo alias"
          style={styles.input}
        />
        <TouchableOpacity onPress={() => onAliasChange(item.id, nuevoAlias)}>
          <View style={styles.boton}>
            <Text style={styles.botonTexto}>Cambiar Alias</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.venderContainer, item.bloqueada ? styles.botonVenderDeshabilitado : null]}
          onPress={() => onVender(item.id)}
          disabled={item.bloqueada}
        >
          <View style={[styles.botonVender, item.bloqueada ? styles.botonVenderDeshabilitado : null]}>
            <Text style={styles.botonTexto}>{`Vender por ${valoresPorRareza[item.rareza] || '?'} 🪙`}</Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <>
      <Header />
      <View style={styles.container}>
        <Text style={styles.titulo}>Inventario de Cartas</Text>

        <TextInput
          style={styles.buscador}
          placeholder="🔍 Buscar por nombre o alias"
          value={busqueda}
          onChangeText={setBusqueda}
        />

        <FlatList
          data={filtradas}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <CartaItem
              item={item}
              onAliasChange={cambiarAlias}
              onVender={confirmarVenta}
            />
          )}
          ListEmptyComponent={
            <Text style={styles.textoVacio}>No hay cartas que coincidan con la búsqueda.</Text>
          }
        />

        <Modal isVisible={mostrarModalContrasena}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitulo}>Añade una contraseña de bloqueo de carta</Text>
            <View style={styles.modalInputContainer}>
              <TextInput
                style={styles.modalInput}
                value={contrasenaBloqueo}
                onChangeText={setContrasenaBloqueo}
                placeholder="Contraseña"
                secureTextEntry={!mostrarContrasenaBloqueo}
              />
              <TouchableOpacity onPress={() => setMostrarContrasenaBloqueo(!mostrarContrasenaBloqueo)}>
                <Ionicons
                  name={mostrarContrasenaBloqueo ? 'eye' : 'eye-off'}
                  size={24}
                  color="#333"
                  style={styles.modalIcon}
                />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBotones}>
              <TouchableOpacity onPress={() => {
                setMostrarModalContrasena(false);
                setContrasenaBloqueo('');
              }}>
                <View style={[styles.modalBoton, styles.modalBotonCancelar]}>
                  <Text style={styles.modalBotonTexto}>Cancelar</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={establecerContrasenaBloqueo}>
                <View style={styles.modalBoton}>
                  <Text style={styles.modalBotonTexto}>Confirmar</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal isVisible={mostrarModalValidarContrasena}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitulo}>Ingresa la contraseña de bloqueo</Text>
            <View style={styles.modalInputContainer}>
              <TextInput
                style={styles.modalInput}
                value={contrasenaValidar}
                onChangeText={setContrasenaValidar}
                placeholder="Contraseña"
                secureTextEntry={!mostrarContrasenaBloqueo}
              />
              <TouchableOpacity onPress={() => setMostrarContrasenaBloqueo(!mostrarContrasenaBloqueo)}>
                <Ionicons
                  name={mostrarContrasenaBloqueo ? 'eye' : 'eye-off'}
                  size={24}
                  color="#333"
                  style={styles.modalIcon}
                />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBotones}>
              <TouchableOpacity onPress={() => {
                setMostrarModalValidarContrasena(false);
                setContrasenaValidar('');
                setAccionPendiente(null);
              }}>
                <View style={[styles.modalBoton, styles.modalBotonCancelar]}>
                  <Text style={styles.modalBotonTexto}>Cancelar</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => accionPendiente && accionPendiente(contrasenaValidar)}>
                <View style={styles.modalBoton}>
                  <Text style={styles.modalBotonTexto}>Confirmar</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#F5F7FA',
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
  textoVacio: {
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
    color: '#555',
    marginTop: 20,
  },
  carta: {
    padding: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 5,
    alignItems: 'center',
    position: 'relative',
  },
  lockContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  nombre: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
    textAlign: 'center',
  },
  monstruo: {
    width: 120,
    height: 120,
    borderRadius: 8,
    marginBottom: 4,
  },
  textoSecundario: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 4,
    textAlign: 'center',
  },
  tipo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  tipoImagen: {
    width: 24,
    height: 24,
    marginRight: 8,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    padding: 8,
    borderRadius: 8,
    marginVertical: 4,
    fontSize: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    alignSelf: 'stretch',
  },
  boton: {
    backgroundColor: '#007AFF',
    paddingVertical: 10,
    paddingHorizontal: 26,
    marginTop: 7,
    borderRadius: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  botonVender: {
    backgroundColor: '#FF3B30',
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
  botonVenderDeshabilitado: {
    backgroundColor: '#B0BEC5',
    opacity: 0.6,
  },
  venderContainer: {
    marginTop: 7,
  },
  botonTexto: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    minHeight: 200,
    width: '90%',
    alignSelf: 'center',
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 16,
    textAlign: 'center',
  },
  modalInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    alignSelf: 'stretch',
  },
  modalInput: {
    flex: 1,
    backgroundColor: '#F5F7FA',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
  },
  modalIcon: {
    marginLeft: 10,
  },
  modalBotones: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 10,
  },
  modalBoton: {
    backgroundColor: '#007AFF',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    marginHorizontal: 5,
    minHeight: 50,
  },
  modalBotonCancelar: {
    backgroundColor: '#B0BEC5',
  },
  modalBotonTexto: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default Inventario;