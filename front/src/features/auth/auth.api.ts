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

export const getCurrentUser = async (): Promise<User> => {
  const response = await api.get<UserResponse>("/auth/me");
  return response.data.data.user;
};

export const signIn = async (credentials: Credentials): Promise<User> => {
  const response = await api.post<UserResponse>("/auth/login", credentials);
  return response.data.data.user;
};

export const signUp = async (credentials: Credentials): Promise<User> => {
  await api.post("/auth/register", credentials);
  return signIn(credentials);
};

export const signOut = async (): Promise<void> => {
  await api.post("/auth/logout");
};

export const requestPasswordReset = async (email: string): Promise<void> => {
  await api.post("/auth/password/forgot", { email });
};

export const resetPassword = async (token: string, password: string): Promise<void> => {
  await api.post("/auth/password/reset", { token, password });
};
