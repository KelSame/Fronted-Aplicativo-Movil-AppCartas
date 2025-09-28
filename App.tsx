import React, { useEffect, useState } from 'react';
import Splash from './src/components/splash';
import { iniciarBaseDeDatos } from './src/database/initDB';
import { obtenerSesion } from './src/utils/sesion';
import Navigation from './src/components/Navigation';
import { RootSiblingParent } from 'react-native-root-siblings';

export default function App() {
  const [cargando, setCargando] = useState(true);
  const [pantallaInicial, setPantallaInicial] = useState<'Login' | 'Tabs'>('Login');

  useEffect(() => {
    const init = async () => {
      await iniciarBaseDeDatos();
      const sesion = await obtenerSesion();
      setPantallaInicial(sesion ? 'Tabs' : 'Login');
      setCargando(false);
    };
    init();
  }, []);

  if (cargando) return <Splash />;
  return (
    <RootSiblingParent>
      <Navigation pantallaInicial={pantallaInicial} />
    </RootSiblingParent>
  );
}
