import { CartaConDetalles } from "./types";
import { NavigatorScreenParams } from '@react-navigation/native';

export type TabsParamList = {
  Inicio: undefined;
  Inventario: undefined;
  Pokedex: undefined;
  Tienda: undefined;
  Perfil: undefined;
  CambioMonedas: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabsParamList>;
  Login: undefined;
  Register: undefined;
  AbrirSobre: { cartas: CartaConDetalles[] };
  Historial: undefined;
};