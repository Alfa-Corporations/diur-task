import { api } from "../../lib/api";

export type TaskRecord = {
  id: string;
  title: string;
  description?: string | null;
  priority?: "LOW" | "MEDIUM" | "HIGH";
  category?: string | null;
  status?: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  dueAt?: string | null;
  reminderAt?: string | null;
  repeatRule?: string | null;
  meetingId?: string | null;
  agreementId?: string | null;
  completedAt?: string | null;
  createdAt: string;
};

export type MeetingRecord = {
  id: string;
  userId: string;
  category: "WARD_COUNCIL" | "BISHOPRIC" | "OTHER";
  title: string;
  description?: string | null;
  location?: string | null;
  startsAt: string;
  endsAt?: string | null;
  durationMinutes: number;
  status: "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  participants?: Array<{ name: string; note?: string }>;
  agenda?: MeetingAgenda;
  isOwner: boolean;
  sharePermission: "VIEW" | "EDIT" | null;
  ownerName?: string | null;
};

export type MeetingShareUser = {
  id: string;
  displayName: string | null;
  email: string;
  calling: string | null;
  unitId: string;
  unit?: { name: string; type: string };
};

export type MeetingShareRecord = {
  id: string;
  userId: string;
  permission: "VIEW" | "EDIT";
  sharedWithUser: MeetingShareUser;
};

export type MeetingAgenda = {
  councilPoints?: string[];
  wardMatters?: string[];
  sacramentMeeting?: {
    wardName?: string;
    date?: string;
    time?: string;
    presiding?: string;
    conducting?: string;
    welcome?: string;
    openingHymn?: string;
    openingPrayer?: string;
    announcements?: string[];
    wardBusiness?: string[];
    newMemberConfirmations?: string;
    sacramentHymn?: string;
    sacramentBlessing?: string;
    sacramentDistribution?: string;
    speakers?: Array<{ name?: string; topic?: string; minutes?: string }>;
    specialHymn?: string;
    acknowledgments?: string[];
    closingHymn?: string;
    closingPrayer?: string;
    postlude?: string;
    attendance?: string;
    endedAt?: string;
    absentFamilies?: string[];
    observations?: string;
  };
};

export type AgreementRecord = {
  id: string;
  title: string;
  description?: string | null;
  responsible?: string | null;
  observations?: string | null;
  dueAt?: string | null;
  meetingId?: string | null;
  completedAt?: string | null;
};

export type ActivityRecord = {
  id: string;
  title: string;
  description?: string | null;
  kind: "SERVICE" | "FELLOWSHIP" | "MEETING_PREP" | "ASSIGNMENT" | "ADMINISTRATIVE";
  location?: string | null;
  responsible?: string | null;
  materials?: string[];
  startsAt: string;
  endsAt?: string | null;
  status: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
};

/** Implementa la operación local denominada unwrap. */
const unwrap = async <T>(path: string, key: string): Promise<T[]> => {
  const response = await api.get<{ data: Record<string, T[]> }>(path);
  return response.data.data[key];
};

export const serviceApi = {
  tasks: {
    list: () => unwrap<TaskRecord>("/tasks", "tasks"),
    create: (input: Partial<TaskRecord>) =>
      api.post<{ data: { task: TaskRecord } }>("/tasks", input),
    update: (id: string, input: Partial<TaskRecord>) =>
      api.patch<{ data: { task: TaskRecord } }>(`/tasks/${id}`, input),
    remove: (id: string) => api.delete(`/tasks/${id}`),
  },
  meetings: {
    list: () => unwrap<MeetingRecord>("/meetings", "meetings"),
    create: (input: Partial<MeetingRecord>) =>
      api.post<{ data: { meeting: MeetingRecord } }>("/meetings", input),
    update: (id: string, input: Partial<MeetingRecord>) =>
      api.patch<{ data: { meeting: MeetingRecord } }>(`/meetings/${id}`, input),
    remove: (id: string) => api.delete(`/meetings/${id}`),
    shareableUsers: async (id: string, search = "") =>
      (await api.get<{ data: { users: MeetingShareUser[] } }>(
        `/meetings/${id}/shareable-users`,
        { params: search ? { search } : undefined },
      )).data.data.users,
    shares: async (id: string) =>
      (await api.get<{ data: { shares: MeetingShareRecord[] } }>(`/meetings/${id}/shares`))
        .data.data.shares,
    share: (id: string, userId: string, permission: "VIEW" | "EDIT") =>
      api.post(`/meetings/${id}/shares`, { userId, permission }),
    revokeShare: (id: string, userId: string) =>
      api.delete(`/meetings/${id}/shares/${userId}`),
  },
  agreements: {
    list: () => unwrap<AgreementRecord>("/agreements", "agreements"),
    create: (input: Partial<AgreementRecord>) =>
      api.post<{ data: { agreement: AgreementRecord } }>("/agreements", input),
    update: (id: string, input: Partial<AgreementRecord>) =>
      api.patch<{ data: { agreement: AgreementRecord } }>(`/agreements/${id}`, input),
    remove: (id: string) => api.delete(`/agreements/${id}`),
  },
  activities: {
    list: () => unwrap<ActivityRecord>("/activities", "activities"),
    create: (input: Partial<ActivityRecord>) =>
      api.post<{ data: { activity: ActivityRecord } }>("/activities", input),
    update: (id: string, input: Partial<ActivityRecord>) =>
      api.patch<{ data: { activity: ActivityRecord } }>(`/activities/${id}`, input),
    remove: (id: string) => api.delete(`/activities/${id}`),
  },
};
