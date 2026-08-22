import { CHANNEL_NAME, DEFAULT_TEAM_COLORS, STORAGE_KEY, restoreState } from "./game";
import type { GameState } from "./types";

export function loadState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || parsed.version !== 1 || !parsed.teams) return null;
    const restored = restoreState(parsed);
    return {
      ...restored,
      presentationMode: false,
      teams: {
        red: {
          ...restored.teams.red,
          name: restored.teams.red.name === "RED TEAM" ? "КРАСНЫЕ" : restored.teams.red.name,
          color: restored.teams.red.color || DEFAULT_TEAM_COLORS.red,
        },
        blue: {
          ...restored.teams.blue,
          name: restored.teams.blue.name === "BLUE TEAM" ? "СИНИЕ" : restored.teams.blue.name,
          color: restored.teams.blue.color || DEFAULT_TEAM_COLORS.blue,
        },
      },
    };
  } catch {
    return null;
  }
}

export function saveState(state: GameState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function createSyncChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  return new BroadcastChannel(CHANNEL_NAME);
}
