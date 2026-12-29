import { prisma } from "@/lib/prisma";
import { calculateDayProfit, calculateEntryProfit } from "@/lib/profit";

export interface UserEntryItem {
  id: string;
  date: string;
  lobbyNumber: number;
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
}

export interface UserLobbyRow {
  lobbyId: string;
  code: string;
  label: string;
  sortOrder: number;
  typeName: string;
  defaultPrice: number;
  entries: UserEntryItem[];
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
      orderBy: [{ lobbyNumber: "asc" }, { createdAt: "asc" }],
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

  const entriesByLobby = new Map<string, typeof entries>();
  for (const e of entries) {
    const bucket = entriesByLobby.get(e.lobbyId);
    if (bucket) {
      bucket.push(e);
    } else {
      entriesByLobby.set(e.lobbyId, [e]);
    }
  }

  return lobbies.map((lobby) => {
    const lobbyEntries = entriesByLobby.get(lobby.id) ?? [];
    return {
      lobbyId: lobby.id,
      code: lobby.code,
      label: lobby.label,
      sortOrder: lobby.sortOrder,
      typeName: lobby.lobbyType.name,
      defaultPrice: lobby.lobbyType.defaultPrice,
      entries: lobbyEntries.map((entry) => ({
        id: entry.id,
        date: entry.date,
        lobbyNumber: entry.lobbyNumber,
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
      })),
    };
  });
}

export interface AdminEntryItem {
  id: string;
  date: string;
  lobbyNumber: number;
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
}

export interface AdminLobbyRow {
  lobbyId: string;
  label: string;
  sortOrder: number;
  typeName: string;
  defaultPrice: number;
  defaultPpCost: number;
  defaultMaintenanceCost: number;
  entries: AdminEntryItem[];
}

export async function getAdminDayData(date: string) {
  const [lobbies, entries, pendingRemarksTotal] = await Promise.all([
    prisma.lobby.findMany({
      orderBy: { sortOrder: "asc" },
      include: { lobbyType: true },
    }),
    prisma.entry.findMany({
      where: { date },
      orderBy: [{ lobbyNumber: "asc" }, { createdAt: "asc" }],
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

  const entriesByLobby = new Map<string, typeof entries>();
  for (const e of entries) {
    const bucket = entriesByLobby.get(e.lobbyId);
    if (bucket) {
      bucket.push(e);
    } else {
      entriesByLobby.set(e.lobbyId, [e]);
    }
  }

  let uniqueFilledCount = 0;

  const rows: AdminLobbyRow[] = lobbies.map((lobby) => {
    const lobbyEntries = entriesByLobby.get(lobby.id) ?? [];
    if (lobbyEntries.length > 0) uniqueFilledCount += 1;

    return {
      lobbyId: lobby.id,
      label: lobby.label,
      sortOrder: lobby.sortOrder,
      typeName: lobby.lobbyType.name,
      defaultPrice: lobby.lobbyType.defaultPrice,
      defaultPpCost: lobby.lobbyType.ppCost,
      defaultMaintenanceCost: lobby.lobbyType.maintenanceCost,
      entries: lobbyEntries.map((entry) => {
        const calc = calculateEntryProfit({
          status: entry.status,
          mode: entry.mode,
          ppCost: entry.ppCost,
          maintenanceCost: entry.maintenanceCost,
          slotGroups: entry.slotGroups,
        });
        return {
          id: entry.id,
          date: entry.date,
          lobbyNumber: entry.lobbyNumber,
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
        };
      }),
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
    uniqueFilledCount,
    extraEntriesCount: Math.max(0, summary.filledCount - uniqueFilledCount),
    pendingRemarksTotal,
  };
}

export interface HistoryDayRow {
  date: string;
  filledCount: number;
  uniqueFilledCount: number;
  extraEntriesCount: number;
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
    const uniqueLobbies = new Set(dayEntries.map((e) => e.lobbyId)).size;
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
      uniqueFilledCount: uniqueLobbies,
      extraEntriesCount: Math.max(0, summary.filledCount - uniqueLobbies),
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
