// Un usuario puede entrar en la aplicación y tener uno de estos roles.
export type UserRole = 'USER' | 'ADMIN' | 'STORE_HOST';
export type StoreHostStatus = 'none' | 'pending' | 'approved' | 'rejected';

// Datos de usuario que devuelve la API, sin incluir la contraseña.
export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  storeHostStatus?: StoreHostStatus;
  storeRequestNote?: string | null;
  deleted?: boolean;
  isBanned?: boolean;
  avatarUrl?: string;
  bio?: string;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
}

export interface UserInput {
  name: string;
  email: string;
  role: UserRole;
  password?: string;
  isBanned?: boolean;
}
