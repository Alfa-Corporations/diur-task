const db = require('./database');
const initModels = require('../models/initModels');
const { seedCallings } = require('../seeders/callingSeeder');
const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  Calling,
  MemberCalling,
  User,
} = require('../models');

initModels();

/** Conecta, crea tablas nuevas y agrega de forma segura las columnas recientes. */
async function initializeDatabase() {
  await db.authenticate();
  await db.sync({ force: false });

  const migrations = [
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "calling" VARCHAR(120)`,
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "unitId" UUID`,
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "role" VARCHAR(30) NOT NULL DEFAULT 'MEMBER'`,
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "membershipStatus" VARCHAR(30) NOT NULL DEFAULT 'APPROVED'`,
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT TRUE`,
    `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "sessionVersion" INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "category" VARCHAR(40) NOT NULL DEFAULT 'OTHER'`,
    `ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "agenda" JSONB NOT NULL DEFAULT '{}'::jsonb`,
    `ALTER TABLE "callings" ADD COLUMN IF NOT EXISTS "description" TEXT`,
    `ALTER TABLE "callings" ADD COLUMN IF NOT EXISTS "purpose" TEXT`,
    `ALTER TABLE "callings" ADD COLUMN IF NOT EXISTS "sourceName" VARCHAR(160)`,
    `ALTER TABLE "callings" ADD COLUMN IF NOT EXISTS "sourceUrl" VARCHAR(1000)`,
    `ALTER TABLE "callings" ADD COLUMN IF NOT EXISTS "sourceSection" VARCHAR(240)`,
    `ALTER TABLE "callings" ADD COLUMN IF NOT EXISTS "lastVerifiedAt" TIMESTAMPTZ`,
    `ALTER TABLE "callings" ADD COLUMN IF NOT EXISTS "contentStatus" VARCHAR(32) NOT NULL DEFAULT 'PENDING_REVIEW'`,
    `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "callingId" UUID`,
    `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "callingActivityId" UUID`,
    `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "calendarEventId" UUID`,
    `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "recurrenceSeriesId" UUID`,
    `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "recurrenceKey" VARCHAR(240)`,
    `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "reminderSentAt" TIMESTAMPTZ`,
    `ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "reminderSentAt" TIMESTAMPTZ`,
    `ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "callingId" UUID`,
    `ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "callingActivityId" UUID`,
    `ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "reminderAt" TIMESTAMPTZ`,
    `ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "reminderSentAt" TIMESTAMPTZ`,
    `ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "callingId" UUID`,
    `ALTER TABLE "meetings" ADD COLUMN IF NOT EXISTS "callingActivityId" UUID`,
    `ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "reminderAt" TIMESTAMPTZ`,
    `ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "reminderSentAt" TIMESTAMPTZ`,
    `ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "callingId" UUID`,
    `ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "callingActivityId" UUID`,
    `ALTER TABLE "calling_responsibilities" ADD COLUMN IF NOT EXISTS "organizationUnitId" UUID`,
    `ALTER TABLE "calling_responsibilities" ADD COLUMN IF NOT EXISTS "seedKey" VARCHAR(180)`,
    `ALTER TABLE "calling_activities" ADD COLUMN IF NOT EXISTS "organizationUnitId" UUID`,
    `ALTER TABLE "calling_activities" ADD COLUMN IF NOT EXISTS "seedKey" VARCHAR(180)`,
    `ALTER TABLE "calling_resources" ADD COLUMN IF NOT EXISTS "seedKey" VARCHAR(180)`,
    `ALTER TABLE "calling_content_history" ADD COLUMN IF NOT EXISTS "organizationUnitId" UUID`,
    `ALTER TABLE "notification_preferences" ADD COLUMN IF NOT EXISTS "remindersEnabled" BOOLEAN NOT NULL DEFAULT TRUE`,
    `ALTER TABLE "notification_preferences" ADD COLUMN IF NOT EXISTS "allowedStartHour" INTEGER NOT NULL DEFAULT 8`,
    `ALTER TABLE "notification_preferences" ADD COLUMN IF NOT EXISTS "allowedEndHour" INTEGER NOT NULL DEFAULT 21`,
    `ALTER TABLE "notification_preferences" ADD COLUMN IF NOT EXISTS "timeZone" VARCHAR(80) NOT NULL DEFAULT 'UTC'`,
    `ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "sourceKey" VARCHAR(240)`,
    `ALTER TABLE "member_callings" ADD COLUMN IF NOT EXISTS "isPrimary" BOOLEAN NOT NULL DEFAULT FALSE`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "tasks_recurrenceKey_uq" ON "tasks" ("recurrenceKey") WHERE "recurrenceKey" IS NOT NULL`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "notifications_sourceKey_uq" ON "notifications" ("sourceKey") WHERE "sourceKey" IS NOT NULL`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "calling_responsibilities_seedKey_uq" ON "calling_responsibilities" ("seedKey") WHERE "seedKey" IS NOT NULL`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "calling_activities_seedKey_uq" ON "calling_activities" ("seedKey") WHERE "seedKey" IS NOT NULL`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "calling_resources_seedKey_uq" ON "calling_resources" ("seedKey") WHERE "seedKey" IS NOT NULL`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "calling_permissions_active_uq" ON "calling_permissions" ("userId", "organizationUnitId") WHERE "revokedAt" IS NULL`,
    `DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_callingId_fkey') THEN
        ALTER TABLE "tasks" ADD CONSTRAINT "tasks_callingId_fkey"
          FOREIGN KEY ("callingId") REFERENCES "callings" ("id") ON DELETE SET NULL;
      END IF;
    END $$`,
    `DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_callingActivityId_fkey') THEN
        ALTER TABLE "tasks" ADD CONSTRAINT "tasks_callingActivityId_fkey"
          FOREIGN KEY ("callingActivityId") REFERENCES "calling_activities" ("id") ON DELETE SET NULL;
      END IF;
    END $$`,
    `DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_calendarEventId_fkey') THEN
        ALTER TABLE "tasks" ADD CONSTRAINT "tasks_calendarEventId_fkey"
          FOREIGN KEY ("calendarEventId") REFERENCES "calendar_events" ("id") ON DELETE SET NULL;
      END IF;
    END $$`,
    ...["calendar_events", "meetings", "activities"].flatMap(table => [
      `DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${table}_callingId_fkey') THEN
          ALTER TABLE "${table}" ADD CONSTRAINT "${table}_callingId_fkey"
            FOREIGN KEY ("callingId") REFERENCES "callings" ("id") ON DELETE SET NULL;
        END IF;
      END $$`,
      `DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${table}_callingActivityId_fkey') THEN
          ALTER TABLE "${table}" ADD CONSTRAINT "${table}_callingActivityId_fkey"
            FOREIGN KEY ("callingActivityId") REFERENCES "calling_activities" ("id") ON DELETE SET NULL;
        END IF;
      END $$`,
    ]),
    ...["calling_responsibilities", "calling_activities"].map(table => `
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${table}_organizationUnitId_fkey') THEN
          ALTER TABLE "${table}" ADD CONSTRAINT "${table}_organizationUnitId_fkey"
            FOREIGN KEY ("organizationUnitId") REFERENCES "organization_units" ("id") ON DELETE SET NULL;
        END IF;
      END $$`),
  ];
  for (const migration of migrations) await db.query(migration);
  await seedCallings();
  const { seedCallingContent } = require('../seeders/callingContentSeeder');
  await seedCallingContent();
  await backfillPrimaryCallings();
}

/** Migra llamamientos aprobados existentes a asignaciones formales sin duplicar registros. */
async function backfillPrimaryCallings() {
  const [users, callings] = await Promise.all([
    User.findAll({
      where: {
        calling: { [Op.not]: null },
        membershipStatus: 'APPROVED',
        isActive: true,
      },
      attributes: ['id', 'calling', 'unitId'],
    }),
    Calling.findAll({ attributes: ['id', 'name'] }),
  ]);
  const callingByName = new Map(callings.map(calling => [calling.name.trim().toLocaleLowerCase(), calling.id]));
  const assignments = users.flatMap(user => {
    const callingId = callingByName.get(user.calling.trim().toLocaleLowerCase());
    if (!callingId) return [];
    return [{
      id: crypto.randomUUID(),
      userId: user.id,
      callingId,
      assignmentType: 'FORMAL_ASSIGNMENT',
      isPrimary: true,
      organizationUnitId: user.unitId,
    }];
  });
  if (assignments.length) await MemberCalling.bulkCreate(assignments, { ignoreDuplicates: true });
}

module.exports = initializeDatabase;
