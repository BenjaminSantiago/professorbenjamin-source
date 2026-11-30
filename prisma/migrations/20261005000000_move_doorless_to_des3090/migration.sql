-- Move the existing preview without replacing campaign/chamber IDs or progress.
-- If this class already has its own Doorless campaign, keep both records intact.
UPDATE "DungeonCampaign"
SET "offeringId" = (
    SELECT "offering"."id"
    FROM "ClassOffering" AS "offering"
    JOIN "Class" AS "class" ON "class"."id" = "offering"."classId"
    JOIN "Semester" AS "semester" ON "semester"."id" = "offering"."semesterId"
    WHERE "class"."course_num" = 'DES3090'
        AND UPPER(TRIM("semester"."season")) = 'FALL' AND "semester"."year" = 2026
)
WHERE "slug" = 'doorless-dungeon'
    AND "offeringId" IN (
        SELECT "offering"."id"
        FROM "ClassOffering" AS "offering"
        JOIN "Class" AS "class" ON "class"."id" = "offering"."classId"
        JOIN "Semester" AS "semester" ON "semester"."id" = "offering"."semesterId"
        WHERE "class"."course_num" = 'PREVIEW101'
            AND UPPER(TRIM("semester"."season")) = 'FALL' AND "semester"."year" = 2026
    )
    AND 1 = (
        SELECT COUNT(*)
        FROM "ClassOffering" AS "offering"
        JOIN "Class" AS "class" ON "class"."id" = "offering"."classId"
        JOIN "Semester" AS "semester" ON "semester"."id" = "offering"."semesterId"
        WHERE "class"."course_num" = 'DES3090'
            AND UPPER(TRIM("semester"."season")) = 'FALL' AND "semester"."year" = 2026
    )
    AND NOT EXISTS (
        SELECT 1 FROM "DungeonCampaign" AS "destination"
        JOIN "ClassOffering" AS "offering" ON "offering"."id" = "destination"."offeringId"
        JOIN "Class" AS "class" ON "class"."id" = "offering"."classId"
        JOIN "Semester" AS "semester" ON "semester"."id" = "offering"."semesterId"
        WHERE "destination"."slug" = 'doorless-dungeon' AND "class"."course_num" = 'DES3090'
            AND UPPER(TRIM("semester"."season")) = 'FALL' AND "semester"."year" = 2026
    );

-- A deployment that never had the preview still needs a class registration.
INSERT INTO "DungeonCampaign" ("offeringId", "slug", "name", "published", "updatedAt")
SELECT "offering"."id", 'doorless-dungeon', 'Doorless Dungeon', true, CURRENT_TIMESTAMP
FROM "ClassOffering" AS "offering"
JOIN "Class" AS "class" ON "class"."id" = "offering"."classId"
JOIN "Semester" AS "semester" ON "semester"."id" = "offering"."semesterId"
WHERE "class"."course_num" = 'DES3090'
    AND UPPER(TRIM("semester"."season")) = 'FALL' AND "semester"."year" = 2026
    AND NOT EXISTS (
        SELECT 1 FROM "DungeonCampaign"
        WHERE "offeringId" = "offering"."id" AND "slug" = 'doorless-dungeon'
    );

-- Publish the requested class adventure while preserving its other settings.
UPDATE "DungeonCampaign"
SET "published" = true
WHERE "slug" = 'doorless-dungeon' AND "published" = false
    AND "offeringId" IN (
        SELECT "offering"."id"
        FROM "ClassOffering" AS "offering"
        JOIN "Class" AS "class" ON "class"."id" = "offering"."classId"
        JOIN "Semester" AS "semester" ON "semester"."id" = "offering"."semesterId"
        WHERE "class"."course_num" = 'DES3090'
            AND UPPER(TRIM("semester"."season")) = 'FALL' AND "semester"."year" = 2026
    );

INSERT INTO "DungeonChamber" (
    "campaignId", "slug", "title", "articleSlug", "sortOrder", "published",
    "responseRequired", "requireWholeRoster", "mapX", "mapY", "configurationJson", "updatedAt"
)
SELECT "campaign"."id", 'hallway', 'Doorless Dungeon', 'dungeon02__doorless_dungeon', 1, true,
    false, false, 304, 64, '{"map":"doorless-dungeon","mode":"article-chamber"}', CURRENT_TIMESTAMP
FROM "DungeonCampaign" AS "campaign"
JOIN "ClassOffering" AS "offering" ON "offering"."id" = "campaign"."offeringId"
JOIN "Class" AS "class" ON "class"."id" = "offering"."classId"
JOIN "Semester" AS "semester" ON "semester"."id" = "offering"."semesterId"
WHERE "campaign"."slug" = 'doorless-dungeon' AND "class"."course_num" = 'DES3090'
    AND UPPER(TRIM("semester"."season")) = 'FALL' AND "semester"."year" = 2026
    AND NOT EXISTS (
        SELECT 1 FROM "DungeonChamber" WHERE "campaignId" = "campaign"."id" AND "slug" = 'hallway'
    );

UPDATE "DungeonChamber"
SET "articleSlug" = 'dungeon02__doorless_dungeon', "published" = true
WHERE "slug" = 'hallway'
    AND ("articleSlug" IS NULL OR "articleSlug" <> 'dungeon02__doorless_dungeon' OR "published" = false)
    AND "campaignId" IN (
        SELECT "campaign"."id" FROM "DungeonCampaign" AS "campaign"
        JOIN "ClassOffering" AS "offering" ON "offering"."id" = "campaign"."offeringId"
        JOIN "Class" AS "class" ON "class"."id" = "offering"."classId"
        JOIN "Semester" AS "semester" ON "semester"."id" = "offering"."semesterId"
        WHERE "campaign"."slug" = 'doorless-dungeon' AND "class"."course_num" = 'DES3090'
            AND UPPER(TRIM("semester"."season")) = 'FALL' AND "semester"."year" = 2026
    );
