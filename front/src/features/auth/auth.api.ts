import { api } from "../../lib/api";

export interface User {
  id: string;
  email: string;
  displayName: string | null;
  createdAt: string;
  calling?: string | null;
  unitId?: string | null;
  isPlatformAdmin?: boolean;
  membershipStatus?: "PENDING" | "APPROVED" | "REJECTED";
}

interface UserResponse {
  data: { user: User };
}

export interface Credentials {
  email: string;
  password: string;
}

export interface RegistrationInput extends Credentials {
  calling: string;
  unitId: string;
}

export interface OrganizationUnitOption {
  id: string;
  name: string;
  type: "STAKE" | "DISTRICT" | "WARD" | "BRANCH";
  parentId: string | null;
}

export type CallingLevel =
  "GENERAL" | "AREA" | "STAKE" | "DISTRICT" | "WARD" | "BRANCH" | "MISSION" | "TEMPLE";

export interface CallingOption {
  id: string;
  name: string;
  level: CallingLevel;
  isActive: boolean;
}

export const callingLevelLabels: Record<CallingLevel, string> = {
  GENERAL: "General",
  AREA: "Área",
  STAKE: "Estaca",
  DISTRICT: "Distrito",
  WARD: "Barrio",
  BRANCH: "Rama",
  MISSION: "Misión",
  TEMPLE: "Templo",
};

/** Obtiene las unidades activas que un nuevo miembro puede elegir al registrarse. */
export const getActiveUnits = async (): Promise<OrganizationUnitOption[]> => {
  const response = await api.get<{ data: { units: OrganizationUnitOption[] } }>("/units/active");
  return response.data.data.units;
};

/** Obtiene los llamamientos activos del catálogo público de registro. */
export const getActiveCallings = async (): Promise<CallingOption[]> => {
  const response = await api.get<{ data: { callings: CallingOption[] } }>("/callings/active");
  return response.data.data.callings;
};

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
export const signUp = async (input: RegistrationInput): Promise<void> => {
  await api.post("/auth/register", input);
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
