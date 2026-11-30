-- CreateTable
CREATE TABLE "ParticipationGrade" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "studentId" INTEGER NOT NULL,
    "offeringId" INTEGER NOT NULL,
    "score" REAL NOT NULL,
    "comment" TEXT,
    CONSTRAINT "ParticipationGrade_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ParticipationGrade_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "ClassOffering" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ParticipationGrade_studentId_offeringId_key" ON "ParticipationGrade"("studentId", "offeringId");
