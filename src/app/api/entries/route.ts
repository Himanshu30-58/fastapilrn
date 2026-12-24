import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getSessionUser } from "@/lib/auth";
import { getTodayIST } from "@/lib/dates";
import { formatLobbyFullLabel } from "@/lib/lobby";
import { prisma } from "@/lib/prisma";
import { entryPayloadSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = entryPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid entry details." },
        { status: 400 }
      );
    }

    const { date, lobbyId, status, mode, composition, slotGroups } = parsed.data;
    const todayIST = getTodayIST();
    if (date > todayIST) {
      return NextResponse.json(
        { error: "Cannot submit an entry for a future date." },
        { status: 400 }
      );
    }

    // Fetch current lobby type costs so we snapshot them on the entry row
    const lobby = await prisma.lobby.findUnique({
      where: { id: lobbyId },
      include: { lobbyType: true },
    });
    if (!lobby) {
      return NextResponse.json(
        { error: "Selected lobby was not found." },
        { status: 404 }
      );
    }

    // Automatically assign lobbyNumber = 1, 2 (-L2), 3 (-L3)...
    // Retry on P2002 in case two submissions for the same lobby race simultaneously.
    const maxAttempts = 3;
    let created = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        created = await prisma.$transaction(async (tx) => {
          const latest = await tx.entry.findFirst({
            where: { date, lobbyId },
            orderBy: { lobbyNumber: "desc" },
            select: { lobbyNumber: true },
          });
          const nextLobbyNumber = (latest?.lobbyNumber ?? 0) + 1;

          return tx.entry.create({
            data: {
              date,
              lobbyId,
              lobbyNumber: nextLobbyNumber,
              status,
              mode,
              composition: status === "CANCELLED" ? "SAME" : composition,
              ppCost: lobby.lobbyType.ppCost,
              maintenanceCost: lobby.lobbyType.maintenanceCost,
              submittedById: user.id,
              slotGroups:
                status === "RAN"
                  ? {
                      create: slotGroups.map((sg, idx) => ({
                        price: sg.price,
                        slots: sg.slots,
                        sortOrder: idx,
                      })),
                    }
                  : undefined,
            },
            // Only return safe non-financial fields to the caller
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
        break;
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

    if (!created) {
      return NextResponse.json(
        { error: "Could not save the entry. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        entry: {
          ...created,
          displayLabel: formatLobbyFullLabel(
            lobby.label,
            lobby.lobbyType.name,
            created.lobbyNumber
          ),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create entry error:", error);
    return NextResponse.json(
      { error: "Could not save the entry. Please try again." },
      { status: 500 }
    );
  }
}
