CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');
CREATE TYPE "TaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
CREATE TYPE "MeetingStatus" AS ENUM ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

ALTER TABLE "Task"
  ADD COLUMN "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
  ADD COLUMN "category" TEXT,
  ADD COLUMN "status" "TaskStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "reminderAt" TIMESTAMP(3),
  ADD COLUMN "repeatRule" TEXT,
  ADD COLUMN "meetingId" TEXT,
  ADD COLUMN "agreementId" TEXT;

ALTER TABLE "Meeting"
  ADD COLUMN "location" TEXT,
  ADD COLUMN "status" "MeetingStatus" NOT NULL DEFAULT 'SCHEDULED',
  ADD COLUMN "durationMinutes" INTEGER NOT NULL DEFAULT 60,
  ADD COLUMN "participants" JSONB NOT NULL DEFAULT '[]';

ALTER TABLE "Agreement"
  ADD COLUMN "responsible" TEXT,
  ADD COLUMN "observations" TEXT,
  ADD COLUMN "meetingId" TEXT;

CREATE TABLE "Subtask" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Subtask_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AgendaItem" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "meetingId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "notes" TEXT,
  "conclusion" TEXT,
  "responsible" TEXT,
  "position" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AgendaItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MeetingMinutes" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "meetingId" TEXT NOT NULL,
  "title" TEXT,
  "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MeetingMinutes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ServiceActivity" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "kind" TEXT NOT NULL,
  "location" TEXT,
  "responsible" TEXT,
  "materials" TEXT[],
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'PLANNED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ServiceActivity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Subtask_taskId_idx" ON "Subtask"("taskId");
CREATE INDEX "Subtask_userId_idx" ON "Subtask"("userId");
CREATE INDEX "AgendaItem_meetingId_position_idx" ON "AgendaItem"("meetingId", "position");
CREATE INDEX "AgendaItem_userId_idx" ON "AgendaItem"("userId");
CREATE UNIQUE INDEX "MeetingMinutes_meetingId_key" ON "MeetingMinutes"("meetingId");
CREATE INDEX "MeetingMinutes_userId_idx" ON "MeetingMinutes"("userId");
CREATE INDEX "ServiceActivity_userId_startsAt_idx" ON "ServiceActivity"("userId", "startsAt");
CREATE INDEX "ServiceActivity_userId_status_idx" ON "ServiceActivity"("userId", "status");

ALTER TABLE "Task" ADD CONSTRAINT "Task_meetingId_fkey"
  FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Task" ADD CONSTRAINT "Task_agreementId_fkey"
  FOREIGN KEY ("agreementId") REFERENCES "Agreement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_meetingId_fkey"
  FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Subtask" ADD CONSTRAINT "Subtask_taskId_fkey"
  FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgendaItem" ADD CONSTRAINT "AgendaItem_meetingId_fkey"
  FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AgendaItem" ADD CONSTRAINT "AgendaItem_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MeetingMinutes" ADD CONSTRAINT "MeetingMinutes_meetingId_fkey"
  FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ServiceActivity" ADD CONSTRAINT "ServiceActivity_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
