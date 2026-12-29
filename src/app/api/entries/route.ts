import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getTodayIST } from "@/lib/dates";
import { createEntryWithNextLobbyNumber } from "@/lib/entryService";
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

    const created = await createEntryWithNextLobbyNumber({
      date,
      lobbyId,
      status,
      mode,
      composition,
      ppCost: lobby.lobbyType.ppCost,
      maintenanceCost: lobby.lobbyType.maintenanceCost,
      submittedById: user.id,
      slotGroups,
    });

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
