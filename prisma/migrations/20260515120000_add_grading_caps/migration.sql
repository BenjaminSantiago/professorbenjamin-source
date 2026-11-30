ALTER TABLE "ClassOffering" ADD COLUMN "gradingCapsEnabled" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "StudentProject" ADD COLUMN "completed" BOOLEAN NOT NULL DEFAULT false;

UPDATE "StudentProject"
SET "completed" = "graded"
WHERE "graded" = true;

CREATE TABLE "StudentExercise" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "studentId" INTEGER NOT NULL,
    "exerciseId" INTEGER NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "StudentExercise_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StudentExercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "StudentExercise" ("studentId", "exerciseId", "completed")
SELECT "studentId", "exerciseId", true
FROM "ExerciseGrade";

CREATE UNIQUE INDEX "StudentExercise_studentId_exerciseId_key" ON "StudentExercise"("studentId", "exerciseId");
