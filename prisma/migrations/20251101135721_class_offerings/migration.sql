/*
  Warnings:

  - You are about to drop the `StudentOnClass` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "StudentOnClass";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "Semester" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "year" INTEGER NOT NULL,
    "season" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "ClassOffering" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "classId" INTEGER NOT NULL,
    "semesterId" INTEGER NOT NULL,
    CONSTRAINT "ClassOffering_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ClassOffering_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "Semester" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "join__STUDENTandOFFERING" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "studentId" INTEGER NOT NULL,
    "offeringId" INTEGER NOT NULL,
    CONSTRAINT "join__STUDENTandOFFERING_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "join__STUDENTandOFFERING_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "ClassOffering" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ClassOffering_classId_semesterId_key" ON "ClassOffering"("classId", "semesterId");

-- CreateIndex
CREATE UNIQUE INDEX "join__STUDENTandOFFERING_studentId_offeringId_key" ON "join__STUDENTandOFFERING"("studentId", "offeringId");
