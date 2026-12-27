-- Add 9–11 pm (1K) lobby without modifying or deleting any existing lobby IDs or entries.
-- Existing entries for 9–11 pm (2K) and 11 pm–1 am keep their exact lobby_id foreign keys.

UPDATE "lobbies"
SET "sort_order" = 9
WHERE "code" = '23-01-normal'
  AND "sort_order" = 8
  AND NOT EXISTS (SELECT 1 FROM "lobbies" WHERE "code" = '21-23-1k');

UPDATE "lobbies"
SET "sort_order" = 8
WHERE "code" = '21-23-2k'
  AND "sort_order" = 7
  AND NOT EXISTS (SELECT 1 FROM "lobbies" WHERE "code" = '21-23-1k');

INSERT INTO "lobbies" ("id", "code", "label", "sort_order", "lobby_type_id")
SELECT 'lobby_21_23_1k', '21-23-1k', '9–11 pm', 7, lt."id"
FROM "lobby_types" lt
WHERE lt."code" = '1K'
ON CONFLICT ("code") DO NOTHING;
