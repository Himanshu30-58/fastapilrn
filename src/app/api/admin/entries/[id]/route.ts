import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateEntryProfit } from "@/lib/profit";
import { adminEditEntrySchema } from "@/lib/validation";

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
    const parsed = adminEditEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid entry update." },
        { status: 400 }
      );
    }

    const existing = await prisma.entry.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Entry not found." }, { status: 404 });
    }

    const {
      status,
      mode,
      slotGroups,
      ppCost,
      maintenanceCost,
      adminNote,
      resolveRemarkId,
    } = parsed.data;
    const normalizedComposition =
      status === "CANCELLED" || slotGroups.length <= 1 ? "SAME" : "MIXED";

    // Only update ppCost / maintenanceCost on this specific entry if explicitly provided;
    // all other existing entries keep the snapshotted costs they were saved with.
    const updated = await prisma.$transaction(async (tx) => {
      await tx.slotGroup.deleteMany({ where: { entryId: id } });

      const entry = await tx.entry.update({
        where: { id },
        data: {
          status,
          mode,
          composition: normalizedComposition,
          ...(ppCost !== undefined ? { ppCost } : {}),
          ...(maintenanceCost !== undefined ? { maintenanceCost } : {}),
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
        include: {
          slotGroups: { orderBy: { sortOrder: "asc" } },
        },
      });

      if (resolveRemarkId) {
        const remark = await tx.remark.findUnique({
          where: { id: resolveRemarkId },
          select: { id: true, entryId: true },
        });
        if (remark && remark.entryId === id) {
          await tx.remark.update({
            where: { id: resolveRemarkId },
            data: {
              status: "DONE",
              adminNote: adminNote || null,
              resolvedAt: new Date(),
              resolvedById: user.id,
            },
          });
        }
      }

      return entry;
    });

    const profit = calculateEntryProfit({
      status: updated.status,
      mode: updated.mode,
      ppCost: updated.ppCost,
      maintenanceCost: updated.maintenanceCost,
      slotGroups: updated.slotGroups,
    });

    return NextResponse.json({ entry: updated, profit });
  } catch (error) {
    console.error("Admin edit entry error:", error);
    return NextResponse.json(
      { error: "Could not update entry." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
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
    const existing = await prisma.entry.findUnique({
      where: { id },
      select: { id: true, date: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Entry not found." }, { status: 404 });
    }

    // Cascades in PostgreSQL automatically delete related slot_groups and remarks.
    await prisma.entry.delete({ where: { id } });

    return NextResponse.json({
      ok: true,
      deletedId: existing.id,
      date: existing.date,
    });
  } catch (error) {
    console.error("Admin delete entry error:", error);
    return NextResponse.json(
      { error: "Could not delete entry." },
      { status: 500 }
    );
  }
}
