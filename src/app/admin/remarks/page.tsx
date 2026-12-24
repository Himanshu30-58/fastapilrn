import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateEntryProfit } from "@/lib/profit";
import { RemarksInbox, type AdminRemarkItem } from "@/components/RemarksInbox";

export const dynamic = "force-dynamic";

export default async function AdminRemarksPage() {
  await requireAdminPage();

  const rawRemarks = await prisma.remark.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: {
      user: { select: { username: true } },
      entry: {
        include: {
          lobby: { include: { lobbyType: true } },
          slotGroups: { orderBy: { sortOrder: "asc" } },
        },
      },
    },
  });

  const remarks: AdminRemarkItem[] = rawRemarks.map((r) => {
    const calc = calculateEntryProfit({
      status: r.entry.status,
      mode: r.entry.mode,
      ppCost: r.entry.ppCost,
      maintenanceCost: r.entry.maintenanceCost,
      slotGroups: r.entry.slotGroups,
    });
    return {
      id: r.id,
      message: r.message,
      status: r.status,
      adminNote: r.adminNote,
      createdAt: r.createdAt.toISOString(),
      resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
      sentBy: r.user.username,
      entry: {
        id: r.entry.id,
        date: r.entry.date,
        lobbyLabel: r.entry.lobby.label,
        lobbyNumber: r.entry.lobbyNumber,
        typeName: r.entry.lobby.lobbyType.name,
        status: r.entry.status,
        mode: r.entry.mode,
        composition: r.entry.composition,
        ppCost: r.entry.ppCost,
        maintenanceCost: r.entry.maintenanceCost,
        slotGroups: r.entry.slotGroups.map((sg) => ({
          price: sg.price,
          slots: sg.slots,
        })),
        lobbyProfit: calc.lobbyProfit,
        share: calc.share,
      },
    };
  });

  return <RemarksInbox remarks={remarks} />;
}
