import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createEntryWithNextLobbyNumber } from "@/lib/entryService";
import { formatLobbyFullLabel } from "@/lib/lobby";
import { prisma } from "@/lib/prisma";
import { calculateEntryProfit } from "@/lib/profit";
import { adminCreateEntrySchema } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = adminCreateEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid entry details." },
        { status: 400 }
      );
    }

    const {
      date,
      lobbyId,
      status,
      mode,
      composition,
      slotGroups,
      ppCost,
      maintenanceCost,
    } = parsed.data;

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

    const finalPpCost = ppCost ?? lobby.lobbyType.ppCost;
    const finalMaintenanceCost =
      maintenanceCost ?? lobby.lobbyType.maintenanceCost;

    const created = await createEntryWithNextLobbyNumber({
      date,
      lobbyId,
      status,
      mode,
      composition,
      ppCost: finalPpCost,
      maintenanceCost: finalMaintenanceCost,
      submittedById: user.id,
      slotGroups,
    });

    const profit = calculateEntryProfit({
      status: created.status,
      mode: created.mode,
      ppCost: finalPpCost,
      maintenanceCost: finalMaintenanceCost,
      slotGroups: created.slotGroups,
    });

    return NextResponse.json(
      {
        entry: {
          ...created,
          ppCost: finalPpCost,
          maintenanceCost: finalMaintenanceCost,
          displayLabel: formatLobbyFullLabel(
            lobby.label,
            lobby.lobbyType.name,
            created.lobbyNumber
          ),
        },
        profit,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin create entry error:", error);
    return NextResponse.json(
      { error: "Could not save the entry. Please try again." },
      { status: 500 }
    );
  }
}
