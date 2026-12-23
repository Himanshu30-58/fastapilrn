import { prisma } from "@/lib/prisma";
import { calculateDayProfit, calculateEntryProfit } from "@/lib/profit";

export interface UserLobbyRow {
  lobbyId: string;
  code: string;
  label: string;
  sortOrder: number;
  typeName: string;
  defaultPrice: number;
  entry: {
    id: string;
    date: string;
    status: "RAN" | "CANCELLED";
    mode: "SOLO" | "COLAB";
    composition: "SAME" | "MIXED";
    createdAt: string;
    slotGroups: Array<{ price: number; slots: number }>;
    remarks: Array<{
      id: string;
      message: string;
      status: "PENDING" | "DONE" | "REJECTED";
      adminNote: string | null;
      createdAt: string;
      resolvedAt: string | null;
    }>;
  } | null;
}

/**
 * Queries data for the regular USER role for a given IST date.
 * Intentionally omits ppCost, maintenanceCost, collection, lobbyProfit, and share
 * so sensitive financial figures never reach the user browser.
 */
export async function getUserDayData(date: string): Promise<UserLobbyRow[]> {
  const [lobbies, entries] = await Promise.all([
    prisma.lobby.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        code: true,
        label: true,
        sortOrder: true,
        lobbyType: {
          select: {
            name: true,
            defaultPrice: true,
          },
        },
      },
    }),
    prisma.entry.findMany({
      where: { date },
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
          select: {
            price: true,
            slots: true,
          },
        },
        remarks: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            message: true,
            status: true,
            adminNote: true,
            createdAt: true,
            resolvedAt: true,
          },
        },
      },
    }),
  ]);

  const entryByLobby = new Map(entries.map((e) => [e.lobbyId, e]));

  return lobbies.map((lobby) => {
    const entry = entryByLobby.get(lobby.id);
    return {
      lobbyId: lobby.id,
      code: lobby.code,
      label: lobby.label,
      sortOrder: lobby.sortOrder,
      typeName: lobby.lobbyType.name,
      defaultPrice: lobby.lobbyType.defaultPrice,
      entry: entry
        ? {
            id: entry.id,
            date: entry.date,
            status: entry.status,
            mode: entry.mode,
            composition: entry.composition,
            createdAt: entry.createdAt.toISOString(),
            slotGroups: entry.slotGroups,
            remarks: entry.remarks.map((r) => ({
              id: r.id,
              message: r.message,
              status: r.status,
              adminNote: r.adminNote,
              createdAt: r.createdAt.toISOString(),
              resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
            })),
          }
        : null,
    };
  });
}

export interface AdminLobbyRow {
  lobbyId: string;
  label: string;
  sortOrder: number;
  typeName: string;
  entry: {
    id: string;
    date: string;
    status: "RAN" | "CANCELLED";
    mode: "SOLO" | "COLAB";
    composition: "SAME" | "MIXED";
    ppCost: number;
    maintenanceCost: number;
    submittedBy: string;
    createdAt: string;
    updatedAt: string;
    slotGroups: Array<{ price: number; slots: number }>;
    collection: number;
    totalCost: number;
    lobbyProfit: number;
    share: number;
    totalSlots: number;
    pendingRemarksCount: number;
  } | null;
}

export async function getAdminDayData(date: string) {
  const [lobbies, entries, pendingRemarksTotal] = await Promise.all([
    prisma.lobby.findMany({
      orderBy: { sortOrder: "asc" },
      include: { lobbyType: true },
    }),
    prisma.entry.findMany({
      where: { date },
      include: {
        slotGroups: { orderBy: { sortOrder: "asc" } },
        submittedBy: { select: { username: true } },
        remarks: {
          where: { status: "PENDING" },
          select: { id: true },
        },
      },
    }),
    prisma.remark.count({ where: { status: "PENDING" } }),
  ]);

  const entryByLobby = new Map(entries.map((e) => [e.lobbyId, e]));

  const rows: AdminLobbyRow[] = lobbies.map((lobby) => {
    const entry = entryByLobby.get(lobby.id);
    if (!entry) {
      return {
        lobbyId: lobby.id,
        label: lobby.label,
        sortOrder: lobby.sortOrder,
        typeName: lobby.lobbyType.name,
        entry: null,
      };
    }
    const calc = calculateEntryProfit({
      status: entry.status,
      mode: entry.mode,
      ppCost: entry.ppCost,
      maintenanceCost: entry.maintenanceCost,
      slotGroups: entry.slotGroups,
    });
    return {
      lobbyId: lobby.id,
      label: lobby.label,
      sortOrder: lobby.sortOrder,
      typeName: lobby.lobbyType.name,
      entry: {
        id: entry.id,
        date: entry.date,
        status: entry.status,
        mode: entry.mode,
        composition: entry.composition,
        ppCost: entry.ppCost,
        maintenanceCost: entry.maintenanceCost,
        submittedBy: entry.submittedBy.username,
        createdAt: entry.createdAt.toISOString(),
        updatedAt: entry.updatedAt.toISOString(),
        slotGroups: entry.slotGroups.map((sg) => ({
          price: sg.price,
          slots: sg.slots,
        })),
        collection: calc.collection,
        totalCost: calc.totalCost,
        lobbyProfit: calc.lobbyProfit,
        share: calc.share,
        totalSlots: calc.totalSlots,
        pendingRemarksCount: entry.remarks.length,
      },
    };
  });

  const summary = calculateDayProfit(
    entries.map((e) => ({
      status: e.status,
      mode: e.mode,
      ppCost: e.ppCost,
      maintenanceCost: e.maintenanceCost,
      slotGroups: e.slotGroups,
    }))
  );

  return {
    date,
    rows,
    summary,
    pendingRemarksTotal,
  };
}

export interface HistoryDayRow {
  date: string;
  filledCount: number;
  cancelledCount: number;
  totalCollection: number;
  totalCost: number;
  totalShare: number;
}

export async function getAdminHistoryData(): Promise<HistoryDayRow[]> {
  const entries = await prisma.entry.findMany({
    orderBy: { date: "desc" },
    include: {
      slotGroups: {
        select: { price: true, slots: true },
      },
    },
  });

  const byDate = new Map<string, typeof entries>();
  for (const entry of entries) {
    const bucket = byDate.get(entry.date);
    if (bucket) {
      bucket.push(entry);
    } else {
      byDate.set(entry.date, [entry]);
    }
  }

  return Array.from(byDate.entries()).map(([date, dayEntries]) => {
    const summary = calculateDayProfit(
      dayEntries.map((e) => ({
        status: e.status,
        mode: e.mode,
        ppCost: e.ppCost,
        maintenanceCost: e.maintenanceCost,
        slotGroups: e.slotGroups,
      }))
    );
    return {
      date,
      filledCount: summary.filledCount,
      cancelledCount: summary.cancelledCount,
      totalCollection: summary.totalCollection,
      totalCost: summary.totalCost,
      totalShare: summary.totalShare,
    };
  });
}

export async function getPendingRemarksCount(): Promise<number> {
  return prisma.remark.count({ where: { status: "PENDING" } });
}
