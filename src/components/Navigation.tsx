import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {eliminarBaseDeDatos} from '../utils/eliminarBaseDeDatos';
import Register from './register';
import Login from './login';
import Inicio from './inicio';
import Inventario from './inventario';
import Pokedex from './pokedex';
import Tienda from './tienda';
import Perfil from './perfil';
import Historial from './historial';
import PantallaAbrirSobre from './PantallaAbrirSobre';
import CambioMonedas from './CambioMonedas';

type Props = {
    pantallaInicial: 'Login' | 'Tabs';
};

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TabNavigator = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarIcon: ({ color, size }) => {
        let iconName: string = 'home';

        switch (route.name) {
          case 'Inicio':
            iconName = 'home-outline';
            break;
          case 'Inventario':
            iconName = 'albums-outline';
            break;
          case 'Pokedex':
            iconName = 'book-outline';
            break;
          case 'Tienda':
            iconName = 'cart-outline';
            break;
          case 'Perfil':
            iconName = 'person-outline';
            break;
          case 'CambioMonedas':
            iconName = 'cash-outline';
            break;
        }

        return <Ionicons name={iconName} size={size} color={color} />;
      },
      tabBarActiveTintColor: '#007bff',
      tabBarInactiveTintColor: 'gray',
    })}
  >
    <Tab.Screen name="Inicio" component={Inicio} />
    <Tab.Screen name="Inventario" component={Inventario} />
    <Tab.Screen name="Pokedex" component={Pokedex} />
    <Tab.Screen name="Tienda" component={Tienda} />
    <Tab.Screen name="Perfil" component={Perfil} />
    <Tab.Screen name="CambioMonedas" component={CambioMonedas} />
  </Tab.Navigator>
);

const Navigation = ({ pantallaInicial }: Props) => (
    
  <NavigationContainer>
    <Stack.Navigator initialRouteName={pantallaInicial} screenOptions={{ headerShown: false }}>
      <Stack.Screen
      name="AbrirSobre"
      component={PantallaAbrirSobre}
      options={{ headerShown: false }}
      />
      <Stack.Screen name="Register" component={Register} />
      <Stack.Screen name="Login" component={Login} />
      <Stack.Screen name="Tabs" component={TabNavigator} />
      <Stack.Screen name="Historial" component={Historial} />
    </Stack.Navigator>
  </NavigationContainer>
);



export default Navigation;
