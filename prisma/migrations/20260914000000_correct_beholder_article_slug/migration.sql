-- Repair the renamed DES3090 Fall 2026 article shortcut without changing
-- campaign settings, chamber IDs, or recorded student completions.
UPDATE "DungeonChamber"
SET "articleSlug" = 'dungeon01__beholder_of_igoe'
WHERE "slug" = 'entrance'
    AND "articleSlug" = 'dungeon'
    AND "campaignId" IN (
        SELECT "campaign"."id"
        FROM "DungeonCampaign" AS "campaign"
        JOIN "ClassOffering" AS "offering" ON "offering"."id" = "campaign"."offeringId"
        JOIN "Class" AS "class" ON "class"."id" = "offering"."classId"
        JOIN "Semester" AS "semester" ON "semester"."id" = "offering"."semesterId"
        WHERE "campaign"."slug" = 'igoes-beholder'
            AND "class"."course_num" = 'DES3090'
            AND UPPER(TRIM("semester"."season")) = 'FALL'
            AND "semester"."year" = 2026
    );
