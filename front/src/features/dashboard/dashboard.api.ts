import { api } from "../../lib/api";

export interface DashboardTask {
  id: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface DashboardMeeting {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
}

export interface DashboardAgreement {
  id: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  completedAt: string | null;
}

export interface DashboardEvent {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
}

export interface DashboardNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface DashboardSummary {
  pendingTasks: DashboardTask[];
  overdueTasks: number;
  meetings: DashboardMeeting[];
  agreements: DashboardAgreement[];
  events: DashboardEvent[];
  notifications: DashboardNotification[];
  weekly: { created: number; completed: number };
}

/** Obtiene o calcula el valor asociado a dashboardsummary. */
export async function getDashboardSummary(): Promise<DashboardSummary> {
  const response = await api.get<{ data: DashboardSummary }>("/dashboard/summary");
  return response.data.data;
}
