export interface CartaConDetalles {
  _id: string;
  nombre: string;
  rareza: 'común' | 'raro' | 'épico' | 'legendario';
  tipos: string[];
  imagen: string;
  descripcion: string;
}

export interface CartaUsuarioLocal extends CartaConDetalles {
  alias: string;
  cantidad: number;
}

export interface Usuario {
  usuarioId: number;
  usuario: string;
  correo: string;
  contrasena: string;
  contrasenaBloqueo?: string;
  dolares?: number;
  monto?: number; // Añadido para soportar las monedas
}

export interface Sobres {
  basicos: number;
  raros: number;
  elites: number;
}

export interface EntradaHistorial {
  id: string;
  usuarioId: number;
  tipo: 'basico' | 'raro' | 'elite' | 'monedas_a_dolares' | 'retiro_dolares';
  precio: number;
  fecha: string;
}