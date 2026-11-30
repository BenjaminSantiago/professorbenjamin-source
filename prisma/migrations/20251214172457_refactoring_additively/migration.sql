-- AlterTable
ALTER TABLE "ClassOffering" ADD COLUMN "gradingType" TEXT;

-- AlterTable
ALTER TABLE "join__STUDENTandOFFERING" ADD COLUMN "finalComment" TEXT;
ALTER TABLE "join__STUDENTandOFFERING" ADD COLUMN "finalGrade" REAL;

-- CreateTable
CREATE TABLE "ProjectModifier" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "projectId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "points" REAL NOT NULL,
    "reason" TEXT,
    CONSTRAINT "ProjectModifier_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProjectModifier_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Exercise" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "maxScore" REAL NOT NULL DEFAULT 100,
    "offeringId" INTEGER NOT NULL,
    CONSTRAINT "Exercise_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "ClassOffering" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExerciseGrade" (
    "exerciseId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "score" REAL NOT NULL,
    "comment" TEXT,

    PRIMARY KEY ("exerciseId", "studentId"),
    CONSTRAINT "ExerciseGrade_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ExerciseGrade_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExerciseModifier" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "exerciseId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "points" REAL NOT NULL,
    "reason" TEXT,
    CONSTRAINT "ExerciseModifier_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ExerciseModifier_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ClassModifier" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "enrollmentId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "points" REAL NOT NULL,
    "reason" TEXT,
    "date" DATETIME,
    CONSTRAINT "ClassModifier_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "join__STUDENTandOFFERING" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GradingWeight" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "offeringId" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "weight" REAL NOT NULL,
    CONSTRAINT "GradingWeight_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "ClassOffering" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "GradingWeight_offeringId_category_key" ON "GradingWeight"("offeringId", "category");
