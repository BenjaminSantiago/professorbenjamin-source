ALTER TABLE "ClassOffering" ADD COLUMN "gradesInProgress" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ClassOffering" ADD COLUMN "gradesInProgressMessage" TEXT;
ALTER TABLE "ClassOffering" ADD COLUMN "attendanceStartDate" DATETIME;
ALTER TABLE "ClassOffering" ADD COLUMN "attendanceEndDate" DATETIME;
ALTER TABLE "ClassOffering" ADD COLUMN "attendanceMeetingDays" TEXT;

ALTER TABLE "Project" ADD COLUMN "slug" TEXT;
ALTER TABLE "Project" ADD COLUMN "pageSlug" TEXT;
ALTER TABLE "Project" ADD COLUMN "published" BOOLEAN NOT NULL DEFAULT true;
CREATE UNIQUE INDEX "Project_offeringId_slug_key" ON "Project"("offeringId", "slug");

CREATE TABLE "ProjectMilestone" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "projectId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    CONSTRAINT "ProjectMilestone_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ProjectMilestone_projectId_date_idx" ON "ProjectMilestone"("projectId", "date");

CREATE TABLE "ClassLink" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "offeringId" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ClassLink_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "ClassOffering" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ClassLink_offeringId_sortOrder_idx" ON "ClassLink"("offeringId", "sortOrder");

CREATE TABLE "AttendanceMeeting" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "offeringId" INTEGER NOT NULL,
    "date" DATETIME NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'CLASS',
    "note" TEXT,
    CONSTRAINT "AttendanceMeeting_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "ClassOffering" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AttendanceMeeting_offeringId_date_key" ON "AttendanceMeeting"("offeringId", "date");
CREATE INDEX "AttendanceMeeting_offeringId_date_idx" ON "AttendanceMeeting"("offeringId", "date");

CREATE TABLE "AttendanceRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "meetingId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    CONSTRAINT "AttendanceRecord_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "AttendanceMeeting" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AttendanceRecord_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AttendanceRecord_meetingId_studentId_key" ON "AttendanceRecord"("meetingId", "studentId");
CREATE INDEX "AttendanceRecord_studentId_idx" ON "AttendanceRecord"("studentId");
