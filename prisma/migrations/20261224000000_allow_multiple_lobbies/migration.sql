-- Allow multiple entries per (date, lobby_id) distinguished by lobby_number (1 = default, 2 = -L2, 3 = -L3, ...)
ALTER TABLE "entries" ADD COLUMN "lobby_number" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "entries"
ADD CONSTRAINT "entries_lobby_number_positive" CHECK ("lobby_number" >= 1);

DROP INDEX "entries_date_lobby_id_key";

CREATE UNIQUE INDEX "entries_date_lobby_id_lobby_number_key"
ON "entries"("date", "lobby_id", "lobby_number");

CREATE INDEX "entries_date_lobby_id_idx"
ON "entries"("date", "lobby_id");
