import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEFAULT_LOBBY_TYPES = [
  {
    code: "NORMAL",
    name: "Normal",
    defaultPrice: 45,
    ppCost: 435,
    maintenanceCost: 201,
  },
  {
    code: "1K",
    name: "1K",
    defaultPrice: 60,
    ppCost: 580,
    maintenanceCost: 248,
  },
  {
    code: "2K",
    name: "2K",
    defaultPrice: 120,
    ppCost: 1460,
    maintenanceCost: 248,
  },
];

const DEFAULT_LOBBIES = [
  { code: "13-15-normal", label: "1–3 pm", sortOrder: 1, typeCode: "NORMAL" },
  { code: "15-17-normal", label: "3–5 pm", sortOrder: 2, typeCode: "NORMAL" },
  { code: "15-17-1k", label: "3–5 pm", sortOrder: 3, typeCode: "1K" },
  { code: "19-21-normal", label: "7–9 pm", sortOrder: 4, typeCode: "NORMAL" },
  { code: "19-21-1k", label: "7–9 pm", sortOrder: 5, typeCode: "1K" },
  { code: "21-23-normal", label: "9–11 pm", sortOrder: 6, typeCode: "NORMAL" },
  { code: "21-23-1k", label: "9–11 pm", sortOrder: 7, typeCode: "1K" },
  { code: "21-23-2k", label: "9–11 pm", sortOrder: 8, typeCode: "2K" },
  { code: "23-01-normal", label: "11 pm–1 am", sortOrder: 9, typeCode: "NORMAL" },
];

async function main() {
  const typeIdByCode = new Map();
  for (const t of DEFAULT_LOBBY_TYPES) {
    const existing = await prisma.lobbyType.findUnique({
      where: { code: t.code },
    });
    if (existing) {
      typeIdByCode.set(t.code, existing.id);
    } else {
      const created = await prisma.lobbyType.create({ data: t });
      typeIdByCode.set(t.code, created.id);
    }
  }

  for (const lobby of DEFAULT_LOBBIES) {
    const lobbyTypeId = typeIdByCode.get(lobby.typeCode);
    await prisma.lobby.upsert({
      where: { code: lobby.code },
      update: {},
      create: {
        code: lobby.code,
        label: lobby.label,
        sortOrder: lobby.sortOrder,
        lobbyTypeId,
      },
    });
  }

  const adminUsername = (process.env.ADMIN_USERNAME || "admin").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "";
  const userUsername = (process.env.USER_USERNAME || "user").trim().toLowerCase();
  const userPassword = process.env.USER_PASSWORD || "";

  const existingAdmin = await prisma.user.findUnique({ where: { username: adminUsername } });
  if (!existingAdmin && adminPassword) {
    await prisma.user.create({
      data: {
        username: adminUsername,
        passwordHash: await bcrypt.hash(adminPassword, 12),
        role: "ADMIN",
      },
    });
    console.log(`[start-seed] Created admin account: ${adminUsername}`);
  } else if (!existingAdmin) {
    console.warn("[start-seed] ADMIN_PASSWORD is not set; skipping admin account creation.");
  }

  const existingUser = await prisma.user.findUnique({ where: { username: userUsername } });
  if (!existingUser && userPassword) {
    await prisma.user.create({
      data: {
        username: userUsername,
        passwordHash: await bcrypt.hash(userPassword, 12),
        role: "USER",
      },
    });
    console.log(`[start-seed] Created user account: ${userUsername}`);
  } else if (!existingUser) {
    console.warn("[start-seed] USER_PASSWORD is not set; skipping user account creation.");
  }
}

main()
  .catch((err) => {
    console.error("[start-seed] Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
