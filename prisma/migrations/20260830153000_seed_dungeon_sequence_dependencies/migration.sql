-- Represent each existing campaign sequence explicitly on the semester map.
-- The first chamber in each campaign remains a root node.
INSERT OR IGNORE INTO "DungeonChamberDependency" ("chamberId", "prerequisiteId")
SELECT
    "chamber"."id",
    (
        SELECT "previous"."id"
        FROM "DungeonChamber" AS "previous"
        WHERE
            "previous"."campaignId" = "chamber"."campaignId"
            AND (
                "previous"."sortOrder" < "chamber"."sortOrder"
                OR (
                    "previous"."sortOrder" = "chamber"."sortOrder"
                    AND "previous"."id" < "chamber"."id"
                )
            )
        ORDER BY "previous"."sortOrder" DESC, "previous"."id" DESC
        LIMIT 1
    )
FROM "DungeonChamber" AS "chamber"
WHERE EXISTS (
    SELECT 1
    FROM "DungeonChamber" AS "previous"
    WHERE
        "previous"."campaignId" = "chamber"."campaignId"
        AND (
            "previous"."sortOrder" < "chamber"."sortOrder"
            OR (
                "previous"."sortOrder" = "chamber"."sortOrder"
                AND "previous"."id" < "chamber"."id"
            )
        )
);
