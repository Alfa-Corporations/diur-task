ALTER TABLE "CalendarEvent"
  ADD COLUMN "category" TEXT NOT NULL DEFAULT 'PERSONAL',
  ADD COLUMN "repeatRule" TEXT,
  ADD COLUMN "reminderAt" TIMESTAMP(3),
  ADD COLUMN "meetingId" TEXT,
  ADD COLUMN "taskId" TEXT,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "deletedAt" TIMESTAMP(3);

CREATE TABLE "GoalStep" (
  "id" TEXT NOT NULL,
  "goalId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GoalStep_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GoalProgress" (
  "id" TEXT NOT NULL,
  "goalId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "value" DOUBLE PRECISION NOT NULL,
  "note" TEXT,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GoalProgress_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Habit" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "repeatRule" TEXT NOT NULL DEFAULT 'DAILY',
  "targetCount" INTEGER NOT NULL DEFAULT 1,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "version" INTEGER NOT NULL DEFAULT 1,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Habit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HabitLog" (
  "id" TEXT NOT NULL,
  "habitId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "note" TEXT,
  CONSTRAINT "HabitLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DiaryEntry" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT,
  "content" TEXT NOT NULL,
  "tags" TEXT[],
  "entryDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "version" INTEGER NOT NULL DEFAULT 1,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DiaryEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ScriptureStudy" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "title" TEXT,
  "notes" TEXT,
  "reflection" TEXT,
  "theme" TEXT,
  "goal" TEXT,
  "studiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "version" INTEGER NOT NULL DEFAULT 1,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ScriptureStudy_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LibraryItem" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "itemType" TEXT NOT NULL DEFAULT 'LINK',
  "category" TEXT,
  "tags" TEXT[],
  "url" TEXT,
  "author" TEXT,
  "notes" TEXT,
  "favorite" BOOLEAN NOT NULL DEFAULT false,
  "version" INTEGER NOT NULL DEFAULT 1,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LibraryItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SyncOperation" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "operationId" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "baseVersion" INTEGER,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "conflictJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "appliedAt" TIMESTAMP(3),
  CONSTRAINT "SyncOperation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IdempotencyRecord" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "operationKey" TEXT NOT NULL,
  "responseJson" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IdempotencyRecord_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "PersonalGoal"
  ADD COLUMN "category" TEXT NOT NULL DEFAULT 'PERSONAL',
  ADD COLUMN "targetValue" DOUBLE PRECISION,
  ADD COLUMN "currentValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "deletedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "SyncOperation_operationId_key" ON "SyncOperation"("operationId");
CREATE UNIQUE INDEX "IdempotencyRecord_userId_operationKey_key" ON "IdempotencyRecord"("userId", "operationKey");
CREATE INDEX "SyncOperation_userId_status_idx" ON "SyncOperation"("userId", "status");
CREATE INDEX "SyncOperation_entityType_entityId_idx" ON "SyncOperation"("entityType", "entityId");
CREATE INDEX "GoalStep_goalId_position_idx" ON "GoalStep"("goalId", "position");
CREATE INDEX "GoalStep_userId_idx" ON "GoalStep"("userId");
CREATE INDEX "GoalProgress_goalId_recordedAt_idx" ON "GoalProgress"("goalId", "recordedAt");
CREATE INDEX "GoalProgress_userId_idx" ON "GoalProgress"("userId");
CREATE INDEX "Habit_userId_active_idx" ON "Habit"("userId", "active");
CREATE INDEX "HabitLog_habitId_completedAt_idx" ON "HabitLog"("habitId", "completedAt");
CREATE INDEX "HabitLog_userId_idx" ON "HabitLog"("userId");
CREATE INDEX "DiaryEntry_userId_entryDate_idx" ON "DiaryEntry"("userId", "entryDate");
CREATE INDEX "ScriptureStudy_userId_studiedAt_idx" ON "ScriptureStudy"("userId", "studiedAt");
CREATE INDEX "LibraryItem_userId_favorite_idx" ON "LibraryItem"("userId", "favorite");
CREATE INDEX "LibraryItem_userId_category_idx" ON "LibraryItem"("userId", "category");

ALTER TABLE "GoalStep" ADD CONSTRAINT "GoalStep_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "PersonalGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GoalProgress" ADD CONSTRAINT "GoalProgress_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "PersonalGoal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HabitLog" ADD CONSTRAINT "HabitLog_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
