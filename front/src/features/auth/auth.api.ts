import { api } from "../../lib/api";

export interface User {
  id: string;
  email: string;
  displayName: string | null;
  createdAt: string;
}

interface UserResponse {
  data: { user: User };
}

export interface Credentials {
  email: string;
  password: string;
}

/** Obtiene o calcula el valor asociado a currentuser. */
export const getCurrentUser = async (): Promise<User> => {
  const response = await api.get<UserResponse>("/auth/me");
  return response.data.data.user;
};

/** Implementa la operación local denominada signIn. */
export const signIn = async (credentials: Credentials): Promise<User> => {
  const response = await api.post<UserResponse>("/auth/login", credentials);
  return response.data.data.user;
};

/** Implementa la operación local denominada signUp. */
export const signUp = async (credentials: Credentials): Promise<User> => {
  await api.post("/auth/register", credentials);
  return signIn(credentials);
};

/** Implementa la operación local denominada signOut. */
export const signOut = async (): Promise<void> => {
  await api.post("/auth/logout");
};

/** Solicita el envío seguro de un enlace de restablecimiento si existe la cuenta. */
export const requestPasswordReset = async (email: string): Promise<void> => {
  await api.post("/auth/password/forgot", { email });
};

/** Valida un token de recuperación y reemplaza la contraseña del usuario. */
export const resetPassword = async (token: string, password: string): Promise<void> => {
  await api.post("/auth/password/reset", { token, password });
};
