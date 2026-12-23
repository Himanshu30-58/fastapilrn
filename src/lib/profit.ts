/**
 * Pure profit calculation helpers for Lobby Slot Tracker.
 *
 * Rules:
 * - Lobby profit = sum(price * slots) - ppCost - maintenanceCost
 * - Cancelled lobby: collection is 0, so profit = -(ppCost + maintenanceCost)
 * - Solo: your share = lobby profit
 * - Colab: your share = lobby profit / 2 (losses halved the same way)
 * - Day's profit = sum of your shares across filled lobbies (unfilled = 0)
 * - Keeps halves such as 67.50 cleanly with integer half-rupee arithmetic.
 */

export type ProfitStatus = "RAN" | "CANCELLED";
export type ProfitMode = "SOLO" | "COLAB";

export interface SlotGroupInput {
  price: number;
  slots: number;
}

export interface EntryProfitInput {
  status: ProfitStatus;
  mode: ProfitMode;
  ppCost: number;
  maintenanceCost: number;
  slotGroups: ReadonlyArray<SlotGroupInput>;
}

export interface EntryProfitResult {
  collection: number;
  totalCost: number;
  lobbyProfit: number;
  /** Exact share in half-rupee units (integer) to avoid floating-point drift. */
  shareInHalves: number;
  share: number;
  totalSlots: number;
}

export function calculateEntryProfit(input: EntryProfitInput): EntryProfitResult {
  const totalCost = input.ppCost + input.maintenanceCost;

  let collection = 0;
  let totalSlots = 0;

  if (input.status === "RAN") {
    for (const group of input.slotGroups) {
      collection += group.price * group.slots;
      totalSlots += group.slots;
    }
  }

  const lobbyProfit = collection - totalCost;
  // Exact half-rupee units: Solo = 2 * lobbyProfit, Colab = 1 * lobbyProfit
  const shareInHalves = input.mode === "COLAB" ? lobbyProfit : lobbyProfit * 2;
  const share = shareInHalves / 2;

  return {
    collection,
    totalCost,
    lobbyProfit,
    shareInHalves,
    share,
    totalSlots,
  };
}

export interface DayProfitSummary {
  totalCollection: number;
  totalCost: number;
  totalLobbyProfit: number;
  totalShareInHalves: number;
  totalShare: number;
  filledCount: number;
  cancelledCount: number;
}

export function calculateDayProfit(
  entries: ReadonlyArray<EntryProfitInput>
): DayProfitSummary {
  let totalCollection = 0;
  let totalCost = 0;
  let totalLobbyProfit = 0;
  let totalShareInHalves = 0;
  let filledCount = 0;
  let cancelledCount = 0;

  for (const entry of entries) {
    const result = calculateEntryProfit(entry);
    totalCollection += result.collection;
    totalCost += result.totalCost;
    totalLobbyProfit += result.lobbyProfit;
    totalShareInHalves += result.shareInHalves;
    filledCount += 1;
    if (entry.status === "CANCELLED") {
      cancelledCount += 1;
    }
  }

  return {
    totalCollection,
    totalCost,
    totalLobbyProfit,
    totalShareInHalves,
    totalShare: totalShareInHalves / 2,
    filledCount,
    cancelledCount,
  };
}

/** Minimum whole number of slots needed at `pricePerSlot` to avoid a loss. */
export function calculateBreakEvenSlots(
  ppCost: number,
  maintenanceCost: number,
  pricePerSlot: number
): number {
  const totalCost = ppCost + maintenanceCost;
  if (pricePerSlot <= 0) return 0;
  return Math.ceil(totalCost / pricePerSlot);
}

/**
 * Formats an exact rupee amount (preserving `.50` halves, omitting `.00` for whole numbers).
 * Uses standard Indian comma grouping (e.g. 1,342 or -636 or 67.50).
 */
export function formatRupees(amount: number, options?: { withSymbol?: boolean }): string {
  const withSymbol = options?.withSymbol ?? false;
  const isNegative = amount < 0;
  const abs = Math.abs(amount);
  // Check whether value has a fractional half (avoid floating point issues)
  const hasHalf = Math.round(abs * 2) % 2 !== 0;

  const formattedNumber = abs.toLocaleString("en-IN", {
    minimumFractionDigits: hasHalf ? 2 : 0,
    maximumFractionDigits: hasHalf ? 2 : 0,
  });

  const sign = isNegative ? "−" : "";
  const symbol = withSymbol ? "₹" : "";
  return `${sign}${symbol}${formattedNumber}`;
}

/** Formats a slot group list as "10 × 45 + 8 × 40" (or "—" if empty). */
export function formatSlotGroups(
  slotGroups: ReadonlyArray<SlotGroupInput>,
  withSymbol = false
): string {
  if (slotGroups.length === 0) return "—";
  const prefix = withSymbol ? "₹" : "";
  return slotGroups.map((g) => `${g.slots} × ${prefix}${g.price}`).join(" + ");
}
