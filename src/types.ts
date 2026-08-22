export type TeamId = "red" | "blue";

export type RoundStatus =
  | "READY"
  | "RUNNING"
  | "PAUSED"
  | "SUCCESS"
  | "MISSED"
  | "TIME_UP"
  | "FINISHED_EARLY";

export type GameStatus = "playing" | "game_over";

export type SuccessMethod = "words" | "drawing" | "gestures";

export type RoundMethod = SuccessMethod | "missed" | "time_up" | "finished_early";

export type HistoryStatus = "completed" | "time_up" | "reversed";

export interface Team {
  id: TeamId;
  name: string;
  score: number;
  color: string;
}

export interface HistoryItem {
  id: string;
  kind: "round" | "adjustment";
  createdAt: number;
  teamId: TeamId;
  points: number;
  method?: RoundMethod;
  status: HistoryStatus;
  roundNumber?: number;
  reason?: string;
  reversedAt?: number;
}

export interface GameState {
  version: 1;
  teams: Record<TeamId, Team>;
  activeTeam: TeamId;
  gameStatus: GameStatus;
  roundStatus: RoundStatus;
  nextRoundNumber: number;
  currentRoundNumber: number | null;
  currentRoundId: string | null;
  currentRoundStartedAt: number | null;
  timerDuration: number;
  timerEndsAt: number | null;
  remainingMs: number;
  history: HistoryItem[];
  soundEnabled: boolean;
  presentationMode: boolean;
  lastResult: {
    teamId: TeamId;
    points: number;
    method: RoundMethod;
    status: RoundStatus;
  } | null;
}

export type GameAction =
  | { type: "SELECT_TEAM"; teamId: TeamId }
  | { type: "START_ROUND" }
  | { type: "PAUSE" }
  | { type: "RESUME" }
  | { type: "SUCCESS"; method: SuccessMethod }
  | { type: "MISS" }
  | { type: "TIME_UP" }
  | { type: "FINISH_EARLY" }
  | { type: "NEXT_TEAM" }
  | { type: "UNDO"; historyId: string }
  | { type: "ADJUST_SCORE"; teamId: TeamId; amount: number; reason: string }
  | { type: "END_GAME" }
  | { type: "NEW_GAME" }
  | { type: "SET_TEAM_NAME"; teamId: TeamId; name: string }
  | { type: "SET_TEAM_COLOR"; teamId: TeamId; color: string }
  | { type: "SET_DURATION"; seconds: number }
  | { type: "TOGGLE_SOUND" }
  | { type: "SET_PRESENTATION_MODE"; value: boolean }
  | { type: "HYDRATE"; state: GameState };

export const SUCCESS_POINTS: Record<SuccessMethod, number> = {
  words: 1,
  drawing: 2,
  gestures: 3,
};

export const FINAL_STATUSES: RoundStatus[] = [
  "SUCCESS",
  "MISSED",
  "TIME_UP",
  "FINISHED_EARLY",
];

export function isFinalStatus(status: RoundStatus): boolean {
  return FINAL_STATUSES.includes(status);
}

export function isRoundClosed(state: { roundStatus: RoundStatus; lastResult: unknown }): boolean {
  if (state.roundStatus === "TIME_UP") {
    return state.lastResult != null;
  }
  return isFinalStatus(state.roundStatus);
}

export function isAwaitingScore(state: { roundStatus: RoundStatus; lastResult: unknown }): boolean {
  return state.roundStatus === "TIME_UP" && state.lastResult == null;
}

export function otherTeam(teamId: TeamId): TeamId {
  return teamId === "red" ? "blue" : "red";
}
