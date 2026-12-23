import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getSessionUser } from "@/lib/auth";
import { getTodayIST } from "@/lib/dates";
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

    const created = await prisma.entry.create({
      data: {
        date,
        lobbyId,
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

    return NextResponse.json({ entry: created }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          error:
            "This lobby has already been submitted for the selected date. Use the Remark button to request a change.",
        },
        { status: 409 }
      );
    }
    console.error("Create entry error:", error);
    return NextResponse.json(
      { error: "Could not save the entry. Please try again." },
      { status: 500 }
    );
  }
}
