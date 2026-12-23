import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateBreakEvenSlots,
  calculateDayProfit,
  calculateEntryProfit,
  formatRupees,
  formatSlotGroups,
} from "../src/lib/profit";

// Default costs from the build guide
const NORMAL = { ppCost: 435, maintenanceCost: 201 }; // total = 636
const ONE_K = { ppCost: 580, maintenanceCost: 248 }; // total = 828
const TWO_K = { ppCost: 1460, maintenanceCost: 248 }; // total = 1708

describe("Profit calculation — guide examples", () => {
  it("Normal, same, 20 × 45 (Solo) => collection 900, cost 636, profit 264", () => {
    const result = calculateEntryProfit({
      status: "RAN",
      mode: "SOLO",
      ...NORMAL,
      slotGroups: [{ price: 45, slots: 20 }],
    });
    assert.equal(result.collection, 900);
    assert.equal(result.totalCost, 636);
    assert.equal(result.lobbyProfit, 264);
    assert.equal(result.share, 264);
    assert.equal(result.totalSlots, 20);
  });

  it("1K, same, 18 × 60 (Solo) => collection 1080, cost 828, profit 252", () => {
    const result = calculateEntryProfit({
      status: "RAN",
      mode: "SOLO",
      ...ONE_K,
      slotGroups: [{ price: 60, slots: 18 }],
    });
    assert.equal(result.collection, 1080);
    assert.equal(result.totalCost, 828);
    assert.equal(result.lobbyProfit, 252);
    assert.equal(result.share, 252);
    assert.equal(result.totalSlots, 18);
  });

  it("2K, same, 20 × 120 (Solo) => collection 2400, cost 1708, profit 692", () => {
    const result = calculateEntryProfit({
      status: "RAN",
      mode: "SOLO",
      ...TWO_K,
      slotGroups: [{ price: 120, slots: 20 }],
    });
    assert.equal(result.collection, 2400);
    assert.equal(result.totalCost, 1708);
    assert.equal(result.lobbyProfit, 692);
    assert.equal(result.share, 692);
    assert.equal(result.totalSlots, 20);
  });

  it("Normal, mixed, 10 × 45 + 8 × 40 (Solo) => collection 770, cost 636, profit 134", () => {
    const result = calculateEntryProfit({
      status: "RAN",
      mode: "SOLO",
      ...NORMAL,
      slotGroups: [
        { price: 45, slots: 10 },
        { price: 40, slots: 8 },
      ],
    });
    assert.equal(result.collection, 770);
    assert.equal(result.totalCost, 636);
    assert.equal(result.lobbyProfit, 134);
    assert.equal(result.share, 134);
    assert.equal(result.totalSlots, 18);
  });

  it("Day total of the four Solo example lobbies => Rs 1342", () => {
    const summary = calculateDayProfit([
      { status: "RAN", mode: "SOLO", ...NORMAL, slotGroups: [{ price: 45, slots: 20 }] },
      { status: "RAN", mode: "SOLO", ...ONE_K, slotGroups: [{ price: 60, slots: 18 }] },
      { status: "RAN", mode: "SOLO", ...TWO_K, slotGroups: [{ price: 120, slots: 20 }] },
      {
        status: "RAN",
        mode: "SOLO",
        ...NORMAL,
        slotGroups: [
          { price: 45, slots: 10 },
          { price: 40, slots: 8 },
        ],
      },
    ]);
    assert.equal(summary.totalCollection, 5150);
    assert.equal(summary.totalCost, 3808);
    assert.equal(summary.totalLobbyProfit, 1342);
    assert.equal(summary.totalShare, 1342);
    assert.equal(summary.filledCount, 4);
    assert.equal(summary.cancelledCount, 0);
  });

  it("Normal, Colab, 20 × 45 => lobby profit 264, your share 132", () => {
    const result = calculateEntryProfit({
      status: "RAN",
      mode: "COLAB",
      ...NORMAL,
      slotGroups: [{ price: 45, slots: 20 }],
    });
    assert.equal(result.collection, 900);
    assert.equal(result.totalCost, 636);
    assert.equal(result.lobbyProfit, 264);
    assert.equal(result.share, 132);
  });

  it("Normal, Solo, cancelled => collection 0, cost 636, your share -636", () => {
    const result = calculateEntryProfit({
      status: "CANCELLED",
      mode: "SOLO",
      ...NORMAL,
      slotGroups: [],
    });
    assert.equal(result.collection, 0);
    assert.equal(result.totalCost, 636);
    assert.equal(result.lobbyProfit, -636);
    assert.equal(result.share, -636);
    assert.equal(result.totalSlots, 0);
  });
});

describe("Profit calculation — edge cases & formatting", () => {
  it("Colab halves a cancelled loss as well (-636 / 2 = -318)", () => {
    const result = calculateEntryProfit({
      status: "CANCELLED",
      mode: "COLAB",
      ...NORMAL,
      slotGroups: [],
    });
    assert.equal(result.lobbyProfit, -636);
    assert.equal(result.share, -318);
  });

  it("Cancelled lobby ignores any stray slotGroups passed in", () => {
    const result = calculateEntryProfit({
      status: "CANCELLED",
      mode: "SOLO",
      ...NORMAL,
      slotGroups: [{ price: 45, slots: 18 }],
    });
    assert.equal(result.collection, 0);
    assert.equal(result.totalSlots, 0);
    assert.equal(result.share, -636);
  });

  it("Colab keeps exact .50 halves for odd profit (135 / 2 = 67.50)", () => {
    const result = calculateEntryProfit({
      status: "RAN",
      mode: "COLAB",
      ...NORMAL,
      // 17 × 45 + 1 × 6 = 771; 771 - 636 = 135; 135 / 2 = 67.5
      slotGroups: [
        { price: 45, slots: 17 },
        { price: 6, slots: 1 },
      ],
    });
    assert.equal(result.lobbyProfit, 135);
    assert.equal(result.share, 67.5);
    assert.equal(formatRupees(result.share), "67.50");
  });

  it("Colab keeps exact .50 halves for odd loss (-141 / 2 = -70.50)", () => {
    const result = calculateEntryProfit({
      status: "RAN",
      mode: "COLAB",
      ...NORMAL,
      // 11 × 45 = 495; 495 - 636 = -141; -141 / 2 = -70.5
      slotGroups: [{ price: 45, slots: 11 }],
    });
    assert.equal(result.lobbyProfit, -141);
    assert.equal(result.share, -70.5);
    assert.equal(formatRupees(result.share), "−70.50");
  });

  it("Two odd Colab halves combine cleanly with integer precision", () => {
    const summary = calculateDayProfit([
      {
        status: "RAN",
        mode: "COLAB",
        ...NORMAL,
        slotGroups: [
          { price: 45, slots: 17 },
          { price: 6, slots: 1 },
        ],
      }, // +67.5
      {
        status: "RAN",
        mode: "COLAB",
        ...NORMAL,
        slotGroups: [{ price: 45, slots: 11 }],
      }, // -70.5
    ]);
    assert.equal(summary.totalShare, -3);
    assert.equal(formatRupees(summary.totalShare), "−3");
  });

  it("Empty day (all lobbies unfilled) has profit 0", () => {
    const summary = calculateDayProfit([]);
    assert.equal(summary.totalShare, 0);
    assert.equal(summary.filledCount, 0);
  });

  it("Break-even slots match guide table (15, 14, 15)", () => {
    assert.equal(calculateBreakEvenSlots(NORMAL.ppCost, NORMAL.maintenanceCost, 45), 15);
    assert.equal(calculateBreakEvenSlots(ONE_K.ppCost, ONE_K.maintenanceCost, 60), 14);
    assert.equal(calculateBreakEvenSlots(TWO_K.ppCost, TWO_K.maintenanceCost, 120), 15);
  });

  it("Rupee and slot formatting match expectations", () => {
    assert.equal(formatRupees(1342), "1,342");
    assert.equal(formatRupees(1342, { withSymbol: true }), "₹1,342");
    assert.equal(formatRupees(-636, { withSymbol: true }), "−₹636");
    assert.equal(formatRupees(67.5, { withSymbol: true }), "₹67.50");
    assert.equal(
      formatSlotGroups([
        { price: 45, slots: 10 },
        { price: 40, slots: 8 },
      ]),
      "10 × 45 + 8 × 40"
    );
    assert.equal(formatSlotGroups([]), "—");
  });
});
