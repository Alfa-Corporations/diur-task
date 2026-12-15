const test = require("node:test");
const assert = require("node:assert/strict");
const services = require("../src/services/CallingModuleServices");
const taskServices = require("../src/services/TaskServices");
const swaggerSpec = require("../swagger").spec;
require("../src/utils/initializeDatabase");
const db = require("../src/utils/database");
const {
  Calling,
  CallingActivity,
  CallingResponsibility,
  MemberCalling,
  MemberActivityHistory,
  Task,
} = require("../src/models");
const recurrence = require("../src/utils/recurrence");
const permissionServices = require("../src/services/CallingPermissionServices");
const reminderScheduler = require("../src/services/ReminderScheduler");

const originalMethods = {
  callingFindOne: Calling.findOne,
  callingFindByPk: Calling.findByPk,
  callingFindAll: Calling.findAll,
  memberCallingFindOne: MemberCalling.findOne,
  memberCallingFindOrCreate: MemberCalling.findOrCreate,
  activityFindOne: CallingActivity.findOne,
  responsibilityFindOne: CallingResponsibility.findOne,
  taskFindAll: Task.findAll,
  taskFindOne: Task.findOne,
  taskFindOrCreate: Task.findOrCreate,
  taskCreate: Task.create,
  notificationCreateOrFind: require("../src/models").Notification.findOrCreate,
  preferenceCreateOrFind: require("../src/models").NotificationPreference.findOrCreate,
  historyCreate: MemberActivityHistory.create,
  transaction: db.transaction,
};

test.afterEach(() => {
  Calling.findOne = originalMethods.callingFindOne;
  Calling.findByPk = originalMethods.callingFindByPk;
  Calling.findAll = originalMethods.callingFindAll;
  MemberCalling.findOne = originalMethods.memberCallingFindOne;
  MemberCalling.findOrCreate = originalMethods.memberCallingFindOrCreate;
  CallingActivity.findOne = originalMethods.activityFindOne;
  CallingResponsibility.findOne = originalMethods.responsibilityFindOne;
  Task.findAll = originalMethods.taskFindAll;
  Task.findOne = originalMethods.taskFindOne;
  Task.findOrCreate = originalMethods.taskFindOrCreate;
  Task.create = originalMethods.taskCreate;
  require("../src/models").Notification.findOrCreate = originalMethods.notificationCreateOrFind;
  require("../src/models").NotificationPreference.findOrCreate =
    originalMethods.preferenceCreateOrFind;
  MemberActivityHistory.create = originalMethods.historyCreate;
  db.transaction = originalMethods.transaction;
});

test("personal calling selection is scoped to the authenticated user and is idempotent", async () => {
  let lookup;
  Calling.findOne = async () => ({ id: "calling-1" });
  MemberCalling.findOrCreate = async (options) => {
    lookup = options.where;
    return [{ id: "member-calling-1", ...options.defaults }, false];
  };

  const result = await services.selectCalling("user-1", "calling-1");

  assert.deepEqual(lookup, {
    userId: "user-1",
    callingId: "calling-1",
    assignmentType: "PERSONAL_SELECTION",
  });
  assert.equal(result.assignmentType, "PERSONAL_SELECTION");
});

test("calling models initialize relationships to catalog, members, tasks, and references", () => {
  assert.ok(MemberCalling.associations.calling);
  assert.ok(MemberCalling.associations.user);
  assert.ok(CallingActivity.associations.responsibility);
  assert.ok(Task.associations.calling);
  assert.ok(Task.associations.callingActivity);
});

test("public catalog queries include only globally scoped editorial content", async () => {
  let query;
  Calling.findAll = async (options) => {
    query = options;
    return [];
  };

  await services.listCatalog({});

  assert.deepEqual(
    query.include.map((include) => include.where.organizationUnitId),
    [null, null, null],
  );
});

test("removing a calling cannot target another user or a formal assignment", async () => {
  let lookup;
  MemberCalling.findOne = async (options) => {
    lookup = options.where;
    return null;
  };

  await assert.rejects(
    services.removePersonalCalling("user-1", "member-calling-2"),
    (error) => error.status === 404,
  );
  assert.deepEqual(lookup, {
    id: "member-calling-2",
    userId: "user-1",
    assignmentType: "PERSONAL_SELECTION",
  });
});

test("converting a suggestion creates a private task without an unrequested recurrence", async () => {
  let created;
  let history;
  db.transaction = async (callback) => callback({});
  MemberCalling.findOne = async () => ({
    callingId: "calling-1",
    calling: { id: "calling-1", isActive: true },
  });
  CallingActivity.findOne = async (options) => {
    assert.deepEqual(options.where, {
      id: "activity-1",
      callingId: "calling-1",
      isActive: true,
    });
    return {
      id: "activity-1",
      title: "Preparar una reunión",
      description: "Organización personal",
    };
  };
  Task.create = async (input) => {
    created = input;
    return input;
  };
  MemberActivityHistory.create = async (input) => {
    history = input;
    return input;
  };

  await services.createTaskFromActivity("user-1", "member-calling-1", "activity-1");

  assert.equal(created.userId, "user-1");
  assert.equal(created.callingId, "calling-1");
  assert.equal(created.callingActivityId, "activity-1");
  assert.equal(created.repeatRule, null);
  assert.equal(history.userId, "user-1");
  assert.equal(history.action, "TASK_CREATED");
});

test("monthly recurrence clamps to the last day of shorter months", () => {
  const next = recurrence.nextOccurrence("2025-01-31T10:00:00.000Z", "MONTHLY");
  assert.equal(next.toISOString(), "2025-02-28T10:00:00.000Z");
  assert.equal(recurrence.parseRecurrenceRule("CUSTOM:0"), null);
  assert.throws(
    () => taskServices.validateRecurrence({ repeatRule: "MONTHLY", dueAt: null }),
    (error) => error.status === 400,
  );
});

test("completing a recurring calling task creates the next accepted occurrence", async () => {
  const dueAt = new Date("2025-01-31T10:00:00.000Z");
  let nextOccurrence;
  const task = {
    id: "task-1",
    userId: "user-1",
    title: "Preparar reunión",
    status: "PENDING",
    completedAt: null,
    repeatRule: "MONTHLY",
    dueAt,
    reminderAt: null,
    recurrenceSeriesId: null,
    callingId: "calling-1",
    callingActivityId: "activity-1",
    version: 1,
    update: async (changes) => Object.assign(task, changes),
  };
  db.transaction = async (callback) => callback({ LOCK: { UPDATE: "UPDATE" } });
  Task.findOne = async () => task;
  Task.findOrCreate = async (options) => {
    nextOccurrence = options;
    return [{ id: "task-2", ...options.defaults }, true];
  };
  MemberActivityHistory.create = async (input) => input;

  await taskServices.update("user-1", "task-1", { status: "COMPLETED" });

  assert.equal(nextOccurrence.defaults.dueAt.toISOString(), "2025-02-28T10:00:00.000Z");
  assert.equal(nextOccurrence.defaults.userId, "user-1");
  assert.equal(nextOccurrence.defaults.recurrenceKey, `task-1:2025-02-28T10:00:00.000Z`);
});

test("reminder delivery windows honor local and overnight hour ranges", () => {
  const date = new Date("2026-12-15T23:00:00.000Z");
  assert.equal(
    reminderScheduler.isWithinDeliveryWindow(date, {
      timeZone: "UTC",
      allowedStartHour: 22,
      allowedEndHour: 6,
    }),
    true,
  );
  assert.equal(
    reminderScheduler.isWithinDeliveryWindow(date, {
      timeZone: "UTC",
      allowedStartHour: 8,
      allowedEndHour: 21,
    }),
    false,
  );
});

test("due reminders create a private notification with a stable source key", async () => {
  const { Notification, NotificationPreference } = require("../src/models");
  const now = new Date("2026-12-15T10:00:00.000Z");
  let createdNotification;
  const row = {
    id: "task-1",
    userId: "user-1",
    title: "Preparar reunión",
    reminderAt: now,
    status: "PENDING",
    update: async (changes) => Object.assign(row, changes),
  };
  db.transaction = async (callback) => callback({ LOCK: { UPDATE: "UPDATE" } });
  Task.findAll = async () => [row];
  NotificationPreference.findOrCreate = async () => [
    {
      remindersEnabled: true,
      tasks: true,
      deadlines: true,
      allowedStartHour: 8,
      allowedEndHour: 21,
      timeZone: "UTC",
    },
  ];
  Notification.findOrCreate = async (options) => {
    createdNotification = options;
    return [{}, true];
  };

  const delivered = await reminderScheduler.processReminderSource(
    { Model: Task, kind: "task", preference: "tasks", startField: null },
    now,
  );

  assert.equal(delivered, 1);
  assert.equal(createdNotification.defaults.userId, "user-1");
  assert.equal(createdNotification.where.sourceKey, `reminder:task:task-1:${now.getTime()}`);
  assert.equal(row.reminderSentAt, now);
});

test("organization permissions reject a leader from an unrelated unit", async () => {
  const { OrganizationUnit, User, CallingPermission } = require("../src/models");
  const original = {
    unitFindOne: OrganizationUnit.findOne,
    unitFindAll: OrganizationUnit.findAll,
    userFindByPk: User.findByPk,
    permissionFindAll: CallingPermission.findAll,
  };
  try {
    OrganizationUnit.findOne = async ({ where }) => ({ id: where.id, isActive: true });
    OrganizationUnit.findAll = async ({ where }) =>
      where.parentId === "unit-a" ? [{ id: "unit-a-child" }] : [];
    User.findByPk = async () => ({ role: "MEMBER" });
    CallingPermission.findAll = async () => [
      { organizationUnitId: "unit-a", canManageContent: true },
    ];

    await assert.rejects(
      permissionServices.requireOrganizationCapability("leader-1", "unit-b", "canManageContent"),
      (error) => error.status === 403,
    );
    assert.equal(
      await permissionServices.requireOrganizationCapability(
        "leader-1",
        "unit-a-child",
        "canManageContent",
      ).then((unit) => unit.id),
      "unit-a-child",
    );
  } finally {
    OrganizationUnit.findOne = original.unitFindOne;
    OrganizationUnit.findAll = original.unitFindAll;
    User.findByPk = original.userFindByPk;
    CallingPermission.findAll = original.permissionFindAll;
  }
});

test("catalog content cannot be marked official without a source URL and verification date", async () => {
  Calling.findByPk = async () => ({
    contentStatus: "PENDING_REVIEW",
    sourceUrl: null,
    lastVerifiedAt: null,
    toJSON() {
      return {
        contentStatus: this.contentStatus,
        sourceUrl: this.sourceUrl,
        lastVerifiedAt: this.lastVerifiedAt,
      };
    },
  });

  await assert.rejects(
    services.updateCallingContent("admin-1", "calling-1", { contentStatus: "VERIFIED_OFFICIAL" }),
    (error) => error.status === 400,
  );
});

test("documented activities require a verified responsibility in the same scope", async () => {
  let lookup;
  CallingResponsibility.findOne = async (options) => {
    lookup = options.where;
    return {
      contentStatus: "VERIFIED_OFFICIAL",
      sourceUrl: "https://church.example/handbook/section",
      verifiedAt: new Date("2026-03-20T00:00:00.000Z"),
    };
  };

  const source = await services.getVerifiedResponsibilitySource(
    "responsibility-1",
    "calling-1",
    "unit-1",
  );
  assert.equal(source, "https://church.example/handbook/section");
  assert.equal(lookup.callingId, "calling-1");
  assert.deepEqual(lookup[require("sequelize").Op.or], [
    { organizationUnitId: null },
    { organizationUnitId: "unit-1" },
  ]);

  CallingResponsibility.findOne = async () => ({
    contentStatus: "PENDING_REVIEW",
    sourceUrl: null,
    verifiedAt: null,
  });
  await assert.rejects(
    services.getVerifiedResponsibilitySource("responsibility-2", "calling-1"),
    (error) => error.status === 400,
  );
});

test("ordinary task APIs reject calling links not selected or assigned to the owner", async () => {
  let lookup;
  MemberCalling.findOne = async (options) => {
    lookup = options.where;
    return null;
  };

  await assert.rejects(
    taskServices.create("user-1", { title: "Private task", callingId: "calling-2" }),
    (error) => error.status === 403,
  );
  assert.deepEqual(lookup, { userId: "user-1", callingId: "calling-2" });
});

test("new calling routes are documented with authentication and response definitions", () => {
  const paths = [
    "/callings",
    "/callings/{id}",
    "/my/callings",
    "/my/callings/{memberCallingId}",
    "/my/callings/{memberCallingId}/activities/{activityId}/tasks",
    "/admin/users/{userId}/callings",
    "/admin/users/{userId}/callings/{memberCallingId}",
    "/admin/callings/permissions",
    "/admin/callings/{callingId}/content",
    "/admin/callings/{callingId}/responsibilities",
    "/admin/callings/{callingId}/responsibilities/{responsibilityId}",
    "/admin/callings/{callingId}/activities",
    "/admin/callings/{callingId}/activities/{activityId}",
    "/admin/callings/{callingId}/history",
    "/leader/organizations/{organizationUnitId}/callings/{callingId}/history",
  ];

  for (const path of paths) {
    assert.ok(swaggerSpec.paths[path], `Missing OpenAPI path ${path}`);
    for (const operation of Object.values(swaggerSpec.paths[path])) {
      if (typeof operation !== "object" || !operation.tags) continue;
      assert.ok(operation.summary, `Missing summary for ${path}`);
      assert.ok(operation.responses, `Missing responses for ${path}`);
    }
  }
});
