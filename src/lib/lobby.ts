/**
 * Helpers for naming repeated lobbies on the same date/time slot.
 * - First entry (lobbyNumber = 1): "1–3 pm (Normal)"
 * - Second entry (lobbyNumber = 2): "1–3 pm (Normal) -L2"
 * - Third entry (lobbyNumber = 3): "1–3 pm (Normal) -L3"
 */

export function getLobbySuffix(lobbyNumber: number): string {
  return lobbyNumber > 1 ? `-L${lobbyNumber}` : "";
}

export function formatLobbyTimeLabel(label: string, lobbyNumber: number): string {
  return lobbyNumber > 1 ? `${label} -L${lobbyNumber}` : label;
}

export function formatLobbyFullLabel(
  label: string,
  typeName: string,
  lobbyNumber: number
): string {
  const base = `${label} (${typeName})`;
  return lobbyNumber > 1 ? `${base} -L${lobbyNumber}` : base;
}

export function getNextLobbyNumber(
  existingNumbers: ReadonlyArray<number>
): number {
  if (existingNumbers.length === 0) return 1;
  return Math.max(...existingNumbers) + 1;
}
