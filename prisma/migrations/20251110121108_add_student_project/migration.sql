/*
  Warnings:

  - You are about to drop the column `graded` on the `ProjectGrade` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ProjectGrade" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "studentId" INTEGER NOT NULL,
    "projectId" INTEGER NOT NULL,
    "rubricItemId" INTEGER,
    "score" REAL NOT NULL,
    "comment" TEXT,
    CONSTRAINT "ProjectGrade_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProjectGrade_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProjectGrade_rubricItemId_fkey" FOREIGN KEY ("rubricItemId") REFERENCES "RubricItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ProjectGrade" ("comment", "id", "projectId", "rubricItemId", "score", "studentId") SELECT "comment", "id", "projectId", "rubricItemId", "score", "studentId" FROM "ProjectGrade";
DROP TABLE "ProjectGrade";
ALTER TABLE "new_ProjectGrade" RENAME TO "ProjectGrade";
CREATE UNIQUE INDEX "ProjectGrade_studentId_projectId_rubricItemId_key" ON "ProjectGrade"("studentId", "projectId", "rubricItemId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
