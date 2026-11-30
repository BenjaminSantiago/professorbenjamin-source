/*
  Warnings:

  - A unique constraint covering the columns `[PNum]` on the table `Student` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "Student_PNum_key" ON "Student"("PNum");
