-- AlterTable
ALTER TABLE "DungeonChamber" ADD COLUMN "mapX" INTEGER NOT NULL DEFAULT 64;
ALTER TABLE "DungeonChamber" ADD COLUMN "mapY" INTEGER NOT NULL DEFAULT 64;

-- Give existing chambers a readable initial semester-map layout.
UPDATE "DungeonChamber"
SET
    "mapX" = 64 + (((SELECT COUNT(*) FROM "DungeonChamber" AS "earlier" WHERE "earlier"."id" < "DungeonChamber"."id") % 6) * 240),
    "mapY" = 64 + ((CAST((SELECT COUNT(*) FROM "DungeonChamber" AS "earlier" WHERE "earlier"."id" < "DungeonChamber"."id") / 6 AS INTEGER) % 8) * 140);

-- CreateTable
CREATE TABLE "DungeonChamberDependency" (
    "chamberId" INTEGER NOT NULL,
    "prerequisiteId" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("chamberId", "prerequisiteId"),
    CONSTRAINT "DungeonChamberDependency_chamberId_fkey" FOREIGN KEY ("chamberId") REFERENCES "DungeonChamber" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DungeonChamberDependency_prerequisiteId_fkey" FOREIGN KEY ("prerequisiteId") REFERENCES "DungeonChamber" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "DungeonChamberDependency_prerequisiteId_idx" ON "DungeonChamberDependency"("prerequisiteId");
