CREATE TABLE "GroupBoard" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "classCode" TEXT NOT NULL,
    "semester" TEXT NOT NULL,
    "stateJson" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "GroupBoard_classCode_semester_key" ON "GroupBoard"("classCode", "semester");
