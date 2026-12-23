import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { lobbyTypeUpdateSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = lobbyTypeUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lobby type settings." },
        { status: 400 }
      );
    }

    const existing = await prisma.lobbyType.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Lobby type not found." },
        { status: 404 }
      );
    }

    // Only updates future defaults; existing rows in `entries` retain their snapshotted costs.
    const updated = await prisma.lobbyType.update({
      where: { id },
      data: {
        defaultPrice: parsed.data.defaultPrice,
        ppCost: parsed.data.ppCost,
        maintenanceCost: parsed.data.maintenanceCost,
      },
    });

    return NextResponse.json({ lobbyType: updated });
  } catch (error) {
    console.error("Update lobby type error:", error);
    return NextResponse.json(
      { error: "Could not save lobby type settings." },
      { status: 500 }
    );
  }
}
