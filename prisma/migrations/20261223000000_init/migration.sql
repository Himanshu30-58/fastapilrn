-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "EntryStatus" AS ENUM ('RAN', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EntryMode" AS ENUM ('SOLO', 'COLAB');

-- CreateEnum
CREATE TYPE "SlotComposition" AS ENUM ('SAME', 'MIXED');

-- CreateEnum
CREATE TYPE "RemarkStatus" AS ENUM ('PENDING', 'DONE', 'REJECTED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "token_version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lobby_types" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "default_price" INTEGER NOT NULL,
    "pp_cost" INTEGER NOT NULL,
    "maintenance_cost" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lobby_types_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "lobby_types_default_price_positive" CHECK ("default_price" >= 1),
    CONSTRAINT "lobby_types_pp_cost_non_negative" CHECK ("pp_cost" >= 0),
    CONSTRAINT "lobby_types_maintenance_non_negative" CHECK ("maintenance_cost" >= 0)
);

-- CreateTable
CREATE TABLE "lobbies" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "lobby_type_id" TEXT NOT NULL,

    CONSTRAINT "lobbies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entries" (
    "id" TEXT NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "lobby_id" TEXT NOT NULL,
    "status" "EntryStatus" NOT NULL DEFAULT 'RAN',
    "mode" "EntryMode" NOT NULL DEFAULT 'SOLO',
    "composition" "SlotComposition" NOT NULL DEFAULT 'SAME',
    "pp_cost" INTEGER NOT NULL,
    "maintenance_cost" INTEGER NOT NULL,
    "submitted_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "entries_date_format" CHECK ("date" ~ '^\d{4}-\d{2}-\d{2}$'),
    CONSTRAINT "entries_pp_cost_non_negative" CHECK ("pp_cost" >= 0),
    CONSTRAINT "entries_maintenance_non_negative" CHECK ("maintenance_cost" >= 0)
);

-- CreateTable
CREATE TABLE "slot_groups" (
    "id" TEXT NOT NULL,
    "entry_id" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "slots" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "slot_groups_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "slot_groups_price_positive" CHECK ("price" >= 1),
    CONSTRAINT "slot_groups_slots_range" CHECK ("slots" >= 1 AND "slots" <= 20)
);

-- CreateTable
CREATE TABLE "remarks" (
    "id" TEXT NOT NULL,
    "entry_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "RemarkStatus" NOT NULL DEFAULT 'PENDING',
    "admin_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),
    "resolved_by_id" TEXT,

    CONSTRAINT "remarks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "lobby_types_code_key" ON "lobby_types"("code");

-- CreateIndex
CREATE UNIQUE INDEX "lobby_types_name_key" ON "lobby_types"("name");

-- CreateIndex
CREATE UNIQUE INDEX "lobbies_code_key" ON "lobbies"("code");

-- CreateIndex
CREATE UNIQUE INDEX "lobbies_sort_order_key" ON "lobbies"("sort_order");

-- CreateIndex
CREATE INDEX "entries_date_idx" ON "entries"("date");

-- CreateIndex
CREATE UNIQUE INDEX "entries_date_lobby_id_key" ON "entries"("date", "lobby_id");

-- CreateIndex
CREATE INDEX "slot_groups_entry_id_idx" ON "slot_groups"("entry_id");

-- CreateIndex
CREATE INDEX "remarks_status_created_at_idx" ON "remarks"("status", "created_at");

-- CreateIndex
CREATE INDEX "remarks_entry_id_idx" ON "remarks"("entry_id");

-- AddForeignKey
ALTER TABLE "lobbies" ADD CONSTRAINT "lobbies_lobby_type_id_fkey" FOREIGN KEY ("lobby_type_id") REFERENCES "lobby_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entries" ADD CONSTRAINT "entries_lobby_id_fkey" FOREIGN KEY ("lobby_id") REFERENCES "lobbies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entries" ADD CONSTRAINT "entries_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_groups" ADD CONSTRAINT "slot_groups_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "remarks" ADD CONSTRAINT "remarks_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "remarks" ADD CONSTRAINT "remarks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "remarks" ADD CONSTRAINT "remarks_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
