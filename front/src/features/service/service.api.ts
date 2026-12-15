import { api } from "../../lib/api";
import type { CallingLevel } from "../auth/auth.api";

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
  callingId?: string | null;
  callingActivityId?: string | null;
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
  reminderAt?: string | null;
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
  reminderAt?: string | null;
  status: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
};

export type CallingContentStatus =
  | "VERIFIED_OFFICIAL"
  | "PRACTICAL_GUIDE"
  | "ORGANIZATIONAL_SUGGESTION"
  | "PENDING_REVIEW";

export type CallingFrequency =
  | "DAILY"
  | "WEEKLY"
  | "BIWEEKLY"
  | "MONTHLY"
  | "QUARTERLY"
  | "YEARLY"
  | "CUSTOM"
  | "NONE";

export type CallingResponsibilityRecord = {
  id: string;
  callingId: string;
  title: string;
  description?: string | null;
  contentStatus: CallingContentStatus;
  sourceName?: string | null;
  sourceUrl?: string | null;
  sourceSection?: string | null;
  verifiedAt?: string | null;
  isActive: boolean;
};

export type CallingActivityRecord = {
  id: string;
  callingId: string;
  responsibilityId?: string | null;
  title: string;
  description?: string | null;
  activityType: "DOCUMENTED_RESPONSIBILITY" | "USUAL_GUIDE" | "ORGANIZATION_SUGGESTION";
  frequency: CallingFrequency;
  customFrequency?: string | null;
  sourceUrl?: string | null;
  isActive: boolean;
};

export type CallingResourceRecord = {
  id: string;
  callingId: string;
  organizationUnitId?: string | null;
  title: string;
  description?: string | null;
  url: string;
  resourceType: "TRAINING" | "OFFICIAL_REFERENCE" | "SUPPLEMENTAL";
  contentStatus: CallingContentStatus;
  verifiedAt?: string | null;
  isActive: boolean;
};

export type CallingAdminScope = {
  id: string;
  organizationUnitId?: string;
  canManageContent?: boolean;
  canAssignCallings?: boolean;
  organizationUnit?: { id: string; name: string; type: string };
  name?: string;
  type?: string;
};

export type CallingEditableContent = {
  responsibilities: CallingResponsibilityRecord[];
  activities: CallingActivityRecord[];
  resources: CallingResourceRecord[];
};

export type CallingAdminContentInput = {
  title?: string;
  description?: string | null;
  contentStatus?: CallingContentStatus;
  sourceName?: string | null;
  sourceUrl?: string | null;
  sourceSection?: string | null;
  verifiedAt?: string | null;
  activityType?: CallingActivityRecord["activityType"];
  frequency?: CallingFrequency;
  customFrequency?: string | null;
  responsibilityId?: string | null;
  resourceType?: CallingResourceRecord["resourceType"];
  url?: string;
  isActive?: boolean;
};

export type CallingHistoryRecord = {
  id: string;
  callingId?: string | null;
  taskId?: string | null;
  activityId?: string | null;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
};

export type CallingNextSuggestion = {
  kind: "TASK" | "EVENT" | "ACTIVITY";
  title: string;
  reason: string;
  dueAt?: string;
  callingId?: string;
  taskId?: string;
  eventId?: string;
  memberCallingId?: string;
  activityId?: string;
  activityType?: CallingActivityRecord["activityType"];
};

export type CallingRecord = {
  id: string;
  name: string;
  level: CallingLevel;
  description?: string | null;
  purpose?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  sourceSection?: string | null;
  contentStatus: CallingContentStatus;
  lastVerifiedAt?: string | null;
  responsibilities: CallingResponsibilityRecord[];
  activities: CallingActivityRecord[];
  resources: CallingResourceRecord[];
};

export type MemberCallingRecord = {
  id: string;
  userId: string;
  callingId: string;
  assignmentType: "PERSONAL_SELECTION" | "FORMAL_ASSIGNMENT";
  isPrimary?: boolean;
  startedAt?: string | null;
  assignedBy?: string | null;
  organizationUnitId?: string | null;
  calling: CallingRecord;
};

/** Implementa la operación local denominada unwrap. */
const unwrap = async <T>(path: string, key: string): Promise<T[]> => {
  const response = await api.get<{ data: Record<string, T[]> }>(path);
  return response.data.data[key];
};

export const serviceApi = {
  callings: {
    catalog: async (filters: { search?: string; level?: CallingLevel } = {}) =>
      (await api.get<{ data: { callings: CallingRecord[] } }>("/callings", {
        params: {
          ...(filters.search ? { search: filters.search } : {}),
          ...(filters.level ? { level: filters.level } : {}),
        },
      })).data.data.callings,
    mine: async () =>
      (await api.get<{ data: { callings: MemberCallingRecord[] } }>("/my/callings"))
        .data.data.callings,
    select: (callingId: string) => api.post("/my/callings", { callingId }),
    removePersonal: (memberCallingId: string) =>
      api.delete(`/my/callings/${memberCallingId}`),
    createTask: (
      memberCallingId: string,
      activityId: string,
      input: {
        title?: string;
        description?: string;
        dueAt?: string;
        reminderAt?: string;
        calendarStartsAt?: string;
        calendarEndsAt?: string;
        calendarReminderAt?: string;
        meetingId?: string;
        priority: "LOW" | "MEDIUM" | "HIGH";
        frequency: CallingFrequency;
        customFrequency?: string;
        customIntervalDays?: number;
      },
    ) =>
      api.post(
        `/my/callings/${memberCallingId}/activities/${activityId}/tasks`,
        input,
      ),
    adminScopes: async () =>
      (await api.get<{ data: { scopes: CallingAdminScope[] } }>("/my/callings/admin-scopes"))
        .data.data.scopes,
    editableContent: async (callingId: string, organizationUnitId?: string) =>
      (await api.get<{ data: { content: CallingEditableContent } }>(
        organizationUnitId
          ? `/leader/organizations/${organizationUnitId}/callings/${callingId}/content`
          : `/admin/callings/${callingId}/content`,
      )).data.data.content,
    createResponsibility: (
      callingId: string,
      organizationUnitId: string | null,
      input: CallingAdminContentInput,
    ) =>
      api.post(
        organizationUnitId
          ? `/leader/organizations/${organizationUnitId}/callings/${callingId}/responsibilities`
          : `/admin/callings/${callingId}/responsibilities`,
        input,
      ),
    updateResponsibility: (
      callingId: string,
      responsibilityId: string,
      organizationUnitId: string | null,
      input: CallingAdminContentInput,
    ) =>
      api.patch(
        organizationUnitId
          ? `/leader/organizations/${organizationUnitId}/callings/${callingId}/responsibilities/${responsibilityId}`
          : `/admin/callings/${callingId}/responsibilities/${responsibilityId}`,
        input,
      ),
    createActivity: (
      callingId: string,
      organizationUnitId: string | null,
      input: CallingAdminContentInput,
    ) =>
      api.post(
        organizationUnitId
          ? `/leader/organizations/${organizationUnitId}/callings/${callingId}/activities`
          : `/admin/callings/${callingId}/activities`,
        input,
      ),
    updateActivity: (
      callingId: string,
      activityId: string,
      organizationUnitId: string | null,
      input: CallingAdminContentInput,
    ) =>
      api.patch(
        organizationUnitId
          ? `/leader/organizations/${organizationUnitId}/callings/${callingId}/activities/${activityId}`
          : `/admin/callings/${callingId}/activities/${activityId}`,
        input,
      ),
    createResource: (
      callingId: string,
      organizationUnitId: string | null,
      input: CallingAdminContentInput,
    ) =>
      api.post(
        organizationUnitId
          ? `/leader/organizations/${organizationUnitId}/callings/${callingId}/resources`
          : `/admin/callings/${callingId}/resources`,
        input,
      ),
    updateResource: (
      callingId: string,
      resourceId: string,
      organizationUnitId: string | null,
      input: CallingAdminContentInput,
    ) =>
      api.patch(
        organizationUnitId
          ? `/leader/organizations/${organizationUnitId}/callings/${callingId}/resources/${resourceId}`
          : `/admin/callings/${callingId}/resources/${resourceId}`,
        input,
      ),
    history: async (callingId?: string) =>
      (await api.get<{ data: { history: CallingHistoryRecord[] } }>("/my/callings/history", {
        params: callingId ? { callingId } : undefined,
      })).data.data.history,
    nextSuggestion: async () =>
      (await api.get<{ data: { suggestion: CallingNextSuggestion | null } }>(
        "/my/callings/next-suggestion",
      )).data.data.suggestion,
  },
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
