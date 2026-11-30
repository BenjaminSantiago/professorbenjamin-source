-- CreateTable
CREATE TABLE "DungeonCampaign" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "offeringId" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "freePlayEnabled" BOOLEAN NOT NULL DEFAULT false,
    "classSessionActive" BOOLEAN NOT NULL DEFAULT false,
    "breakMode" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DungeonCampaign_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "ClassOffering" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DungeonChamber" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "campaignId" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "articleSlug" TEXT,
    "prompt" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "responseRequired" BOOLEAN NOT NULL DEFAULT true,
    "requireWholeRoster" BOOLEAN NOT NULL DEFAULT true,
    "configurationJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DungeonChamber_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "DungeonCampaign" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DungeonResponse" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "chamberId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DungeonResponse_chamberId_fkey" FOREIGN KEY ("chamberId") REFERENCES "DungeonChamber" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DungeonResponse_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DungeonGameEntity" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "campaignId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "statsJson" TEXT,
    "assetPath" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DungeonGameEntity_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "DungeonCampaign" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DungeonPlayer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "campaignId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "currentChamber" INTEGER NOT NULL DEFAULT 0,
    "experience" INTEGER NOT NULL DEFAULT 0,
    "stateJson" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DungeonPlayer_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "DungeonCampaign" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DungeonPlayer_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DungeonRun" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "campaignId" INTEGER NOT NULL,
    "studentId" INTEGER NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "extraCreditPoints" REAL NOT NULL DEFAULT 0,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" DATETIME,
    "stateJson" TEXT,
    CONSTRAINT "DungeonRun_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "DungeonCampaign" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DungeonRun_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "DungeonCampaign_offeringId_slug_key" ON "DungeonCampaign"("offeringId", "slug");
CREATE INDEX "DungeonCampaign_offeringId_published_idx" ON "DungeonCampaign"("offeringId", "published");
CREATE UNIQUE INDEX "DungeonChamber_campaignId_slug_key" ON "DungeonChamber"("campaignId", "slug");
CREATE INDEX "DungeonChamber_campaignId_sortOrder_idx" ON "DungeonChamber"("campaignId", "sortOrder");
CREATE UNIQUE INDEX "DungeonResponse_chamberId_studentId_key" ON "DungeonResponse"("chamberId", "studentId");
CREATE INDEX "DungeonResponse_studentId_submittedAt_idx" ON "DungeonResponse"("studentId", "submittedAt");
CREATE UNIQUE INDEX "DungeonGameEntity_campaignId_kind_slug_key" ON "DungeonGameEntity"("campaignId", "kind", "slug");
CREATE INDEX "DungeonGameEntity_campaignId_kind_idx" ON "DungeonGameEntity"("campaignId", "kind");
CREATE UNIQUE INDEX "DungeonPlayer_campaignId_studentId_key" ON "DungeonPlayer"("campaignId", "studentId");
CREATE INDEX "DungeonRun_campaignId_studentId_startedAt_idx" ON "DungeonRun"("campaignId", "studentId", "startedAt");
