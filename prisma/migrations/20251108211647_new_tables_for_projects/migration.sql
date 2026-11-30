/*
  Warnings:

  - Added the required column `studentId` to the `GradeModifier` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "ProjectGrade" ADD COLUMN "comment" TEXT;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_GradeModifier" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "projectId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "points" REAL NOT NULL,
    "reason" TEXT,
    CONSTRAINT "GradeModifier_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GradeModifier_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_GradeModifier" ("id", "name", "points", "projectId", "reason") SELECT "id", "name", "points", "projectId", "reason" FROM "GradeModifier";
DROP TABLE "GradeModifier";
ALTER TABLE "new_GradeModifier" RENAME TO "GradeModifier";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
