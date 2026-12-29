import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

interface CreateEntryInput {
  date: string;
  lobbyId: string;
  status: "RAN" | "CANCELLED";
  mode: "SOLO" | "COLAB";
  composition: "SAME" | "MIXED";
  ppCost: number;
  maintenanceCost: number;
  submittedById: string;
  slotGroups: Array<{ price: number; slots: number }>;
}

/**
 * Creates a lobby entry and automatically assigns the next sequential lobbyNumber
 * (1 = base slot, 2 = -L2, 3 = -L3, ...), retrying on rare P2002 race collisions.
 */
export async function createEntryWithNextLobbyNumber(input: CreateEntryInput) {
  const normalizedComposition =
    input.status === "CANCELLED" || input.slotGroups.length <= 1
      ? "SAME"
      : input.composition;

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const latest = await tx.entry.findFirst({
          where: { date: input.date, lobbyId: input.lobbyId },
          orderBy: { lobbyNumber: "desc" },
          select: { lobbyNumber: true },
        });
        const nextLobbyNumber = (latest?.lobbyNumber ?? 0) + 1;

        return tx.entry.create({
          data: {
            date: input.date,
            lobbyId: input.lobbyId,
            lobbyNumber: nextLobbyNumber,
            status: input.status,
            mode: input.mode,
            composition: normalizedComposition,
            ppCost: input.ppCost,
            maintenanceCost: input.maintenanceCost,
            submittedById: input.submittedById,
            slotGroups:
              input.status === "RAN"
                ? {
                    create: input.slotGroups.map((sg, idx) => ({
                      price: sg.price,
                      slots: sg.slots,
                      sortOrder: idx,
                    })),
                  }
                : undefined,
          },
          select: {
            id: true,
            date: true,
            lobbyId: true,
            lobbyNumber: true,
            status: true,
            mode: true,
            composition: true,
            createdAt: true,
            slotGroups: {
              orderBy: { sortOrder: "asc" },
              select: { price: true, slots: true },
            },
          },
        });
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002" &&
        attempt < maxAttempts
      ) {
        continue;
      }
      throw err;
    }
  }

  throw new Error("Unable to assign next lobby number after retries.");
}
