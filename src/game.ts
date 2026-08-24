import {
  SUCCESS_POINTS,
  isRoundClosed,
  otherTeam,
  type GameAction,
  type GameState,
  type HistoryItem,
  type HistoryStatus,
  type RoundMethod,
  type RoundStatus,
  type TeamId,
} from "./types";

export const DEFAULT_DURATION = 90;
export const DEFAULT_TEAM_COLORS: Record<"red" | "blue", string> = {
  red: "#ff4d6d",
  blue: "#4da3ff",
};

export function normalizeHexColor(value: string, fallback: string): string {
  const match = value.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return fallback;
  const hex = match[1];
  if (hex.length === 3) {
    return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`.toLowerCase();
  }
  return `#${hex}`.toLowerCase();
}

export function hexToRgb(hex: string): string {
  const clean = normalizeHexColor(hex, "#ffffff").slice(1);
  const value = Number.parseInt(clean, 16);
  return `${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}`;
}
export const STORAGE_KEY = "explain-it-game-v1";
export const CHANNEL_NAME = "explain-it-sync";

export function createInitialState(): GameState {
  return {
    version: 1,
    teams: {
      red: { id: "red", name: "КРАСНЫЕ", score: 0, color: DEFAULT_TEAM_COLORS.red },
      blue: { id: "blue", name: "СИНИЕ", score: 0, color: DEFAULT_TEAM_COLORS.blue },
    },
    activeTeam: "red",
    gameStatus: "playing",
    roundStatus: "READY",
    nextRoundNumber: 1,
    currentRoundNumber: null,
    currentRoundId: null,
    currentRoundStartedAt: null,
    timerDuration: DEFAULT_DURATION,
    timerEndsAt: null,
    remainingMs: DEFAULT_DURATION * 1000,
    history: [],
    soundEnabled: true,
    presentationMode: false,
    lastResult: null,
  };
}

function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const n = (Math.random() * 16) | 0;
    const v = ch === "x" ? n : (n & 0x3) | 0x8;
    return v.toString(16);
  });
}

function remainingFromEndsAt(endsAt: number | null, fallback: number): number {
  if (endsAt == null) return fallback;
  return Math.max(0, endsAt - Date.now());
}

function addScore(state: GameState, teamId: TeamId, points: number): GameState {
  if (points === 0) return state;
  return {
    ...state,
    teams: {
      ...state.teams,
      [teamId]: {
        ...state.teams[teamId],
        score: state.teams[teamId].score + points,
      },
    },
  };
}

function completeRound(
  state: GameState,
  payload: {
    status: Extract<RoundStatus, "SUCCESS" | "MISSED" | "TIME_UP" | "FINISHED_EARLY">;
    method: RoundMethod;
    points: number;
    historyStatus: HistoryStatus;
  },
): GameState {
  if (state.gameStatus === "game_over") return state;
  if (
    state.roundStatus !== "RUNNING" &&
    state.roundStatus !== "PAUSED" &&
    state.roundStatus !== "TIME_UP"
  ) {
    return state;
  }
  if (state.roundStatus === "TIME_UP" && state.lastResult != null) {
    return state;
  }

  const teamId = state.activeTeam;
  const remainingMs = remainingFromEndsAt(state.timerEndsAt, state.remainingMs);
  const item: HistoryItem = {
    id: state.currentRoundId ?? uid(),
    kind: "round",
    createdAt: Date.now(),
    teamId,
    points: payload.points,
    method: payload.method,
    status: payload.historyStatus,
    roundNumber: state.currentRoundNumber ?? state.nextRoundNumber,
  };

  return addScore(
    {
      ...state,
      roundStatus: payload.status,
      timerEndsAt: null,
      remainingMs,
      lastResult: {
        teamId,
        points: payload.points,
        method: payload.method,
        status: payload.status,
      },
      history: [item, ...state.history],
    },
    teamId,
    payload.points,
  );
}

export function restoreState(raw: GameState): GameState {
  const durationMs = raw.timerDuration * 1000;

  if (raw.gameStatus === "game_over") {
    return { ...raw, timerEndsAt: null };
  }

  if (raw.roundStatus === "RUNNING") {
    const remaining = remainingFromEndsAt(raw.timerEndsAt, raw.remainingMs);
    if (remaining <= 0) {
      return gameReducer(
        { ...raw, remainingMs: 0, timerEndsAt: raw.timerEndsAt ?? Date.now() },
        { type: "TIME_UP" },
      );
    }
    return { ...raw, remainingMs: remaining };
  }

  if (raw.roundStatus === "PAUSED") {
    return {
      ...raw,
      timerEndsAt: null,
      remainingMs: Math.min(durationMs, Math.max(0, raw.remainingMs)),
    };
  }

  if (raw.roundStatus === "READY") {
    return {
      ...raw,
      timerEndsAt: null,
      remainingMs: durationMs,
    };
  }

  if (raw.roundStatus === "TIME_UP" && raw.lastResult == null) {
    return {
      ...raw,
      timerEndsAt: null,
      remainingMs: 0,
    };
  }

  return {
    ...raw,
    timerEndsAt: null,
  };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "HYDRATE":
      return action.state;

    case "SELECT_TEAM": {
      if (state.gameStatus === "game_over") return state;
      if (state.roundStatus !== "READY") return state;
      return { ...state, activeTeam: action.teamId };
    }

    case "START_ROUND": {
      if (state.gameStatus === "game_over") return state;
      if (state.roundStatus !== "READY") return state;
      const durationMs = state.timerDuration * 1000;
      return {
        ...state,
        roundStatus: "RUNNING",
        currentRoundNumber: state.nextRoundNumber,
        currentRoundId: uid(),
        currentRoundStartedAt: Date.now(),
        nextRoundNumber: state.nextRoundNumber + 1,
        timerEndsAt: Date.now() + durationMs,
        remainingMs: durationMs,
        lastResult: null,
      };
    }

    case "PAUSE": {
      if (state.roundStatus !== "RUNNING") return state;
      return {
        ...state,
        roundStatus: "PAUSED",
        remainingMs: remainingFromEndsAt(state.timerEndsAt, state.remainingMs),
        timerEndsAt: null,
      };
    }

    case "RESUME": {
      if (state.roundStatus !== "PAUSED") return state;
      const remaining = Math.max(0, state.remainingMs);
      if (remaining <= 0) {
        return gameReducer({ ...state, remainingMs: 0 }, { type: "TIME_UP" });
      }
      return {
        ...state,
        roundStatus: "RUNNING",
        timerEndsAt: Date.now() + remaining,
        remainingMs: remaining,
      };
    }

    case "SUCCESS": {
      return completeRound(state, {
        status: "SUCCESS",
        method: action.method,
        points: SUCCESS_POINTS[action.method],
        historyStatus: "completed",
      });
    }

    case "MISS": {
      const afterTimeUp = state.roundStatus === "TIME_UP";
      return completeRound(state, {
        status: afterTimeUp ? "TIME_UP" : "MISSED",
        method: afterTimeUp ? "time_up" : "missed",
        points: 0,
        historyStatus: afterTimeUp ? "time_up" : "completed",
      });
    }

    case "TIME_UP": {
      if (state.roundStatus !== "RUNNING" && state.roundStatus !== "PAUSED") {
        return state;
      }
      return {
        ...state,
        roundStatus: "TIME_UP",
        remainingMs: 0,
        timerEndsAt: null,
        lastResult: null,
      };
    }

    case "FINISH_EARLY": {
      return completeRound(state, {
        status: "FINISHED_EARLY",
        method: "finished_early",
        points: 0,
        historyStatus: "completed",
      });
    }

    case "NEXT_TEAM": {
      if (state.gameStatus === "game_over") return state;
      if (!isRoundClosed(state)) return state;
      const durationMs = state.timerDuration * 1000;
      return {
        ...state,
        activeTeam: otherTeam(state.activeTeam),
        roundStatus: "READY",
        currentRoundNumber: null,
        currentRoundId: null,
        currentRoundStartedAt: null,
        timerEndsAt: null,
        remainingMs: durationMs,
        lastResult: null,
      };
    }

    case "UNDO": {
      const item = state.history.find((entry) => entry.id === action.historyId);
      if (!item || item.status === "reversed") return state;
      return {
        ...addScore(state, item.teamId, -item.points),
        history: state.history.map((entry) =>
          entry.id === action.historyId
            ? { ...entry, status: "reversed", reversedAt: Date.now() }
            : entry,
        ),
      };
    }

    case "ADJUST_SCORE": {
      if (action.amount === 0) return state;
      const item: HistoryItem = {
        id: uid(),
        kind: "adjustment",
        createdAt: Date.now(),
        teamId: action.teamId,
        points: action.amount,
        status: "completed",
        reason: action.reason.trim() || "Исправление",
      };
      return addScore(
        {
          ...state,
          history: [item, ...state.history],
        },
        action.teamId,
        action.amount,
      );
    }

    case "END_GAME": {
      if (state.gameStatus === "game_over") return state;
      let next = state;
      if (
        state.roundStatus === "RUNNING" ||
        state.roundStatus === "PAUSED" ||
        (state.roundStatus === "TIME_UP" && state.lastResult == null)
      ) {
        next = completeRound(state, {
          status: state.roundStatus === "TIME_UP" ? "TIME_UP" : "FINISHED_EARLY",
          method: state.roundStatus === "TIME_UP" ? "time_up" : "finished_early",
          points: 0,
          historyStatus: state.roundStatus === "TIME_UP" ? "time_up" : "completed",
        });
      }
      return {
        ...next,
        gameStatus: "game_over",
        timerEndsAt: null,
      };
    }

    case "NEW_GAME": {
      const fresh = createInitialState();
      return {
        ...fresh,
        teams: {
          red: { ...state.teams.red, score: 0 },
          blue: { ...state.teams.blue, score: 0 },
        },
        timerDuration: state.timerDuration,
        remainingMs: state.timerDuration * 1000,
        soundEnabled: state.soundEnabled,
        presentationMode: state.presentationMode,
      };
    }

    case "SET_TEAM_NAME": {
      const name = action.name.trim() || state.teams[action.teamId].name;
      return {
        ...state,
        teams: {
          ...state.teams,
          [action.teamId]: { ...state.teams[action.teamId], name },
        },
      };
    }

    case "SET_TEAM_COLOR": {
      const current = state.teams[action.teamId];
      return {
        ...state,
        teams: {
          ...state.teams,
          [action.teamId]: {
            ...current,
            color: normalizeHexColor(action.color, current.color || DEFAULT_TEAM_COLORS[action.teamId]),
          },
        },
      };
    }

    case "SET_DURATION": {
      const seconds = Math.min(600, Math.max(10, Math.round(action.seconds)));
      if (
        state.roundStatus === "RUNNING" ||
        state.roundStatus === "PAUSED" ||
        (state.roundStatus === "TIME_UP" && state.lastResult == null)
      ) {
        return { ...state, timerDuration: seconds };
      }
      return {
        ...state,
        timerDuration: seconds,
        remainingMs: seconds * 1000,
        timerEndsAt: null,
      };
    }

    case "TOGGLE_SOUND":
      return { ...state, soundEnabled: !state.soundEnabled };

    case "SET_PRESENTATION_MODE":
      return { ...state, presentationMode: action.value };

    default:
      return state;
  }
}

export function getWinner(state: GameState): TeamId | "draw" {
  const red = state.teams.red.score;
  const blue = state.teams.blue.score;
  if (red === blue) return "draw";
  return red > blue ? "red" : "blue";
}

export function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function methodIcon(method?: RoundMethod): string {
  switch (method) {
    case "words":
      return "💬";
    case "drawing":
      return "🎨";
    case "gestures":
      return "🙌";
    case "missed":
      return "🚫";
    case "time_up":
      return "💥";
    case "finished_early":
      return "⏹️";
    default:
      return "✏️";
  }
}

export function awardIcon(points: number): string {
  if (points >= 3) return "🥇";
  if (points === 2) return "🥈";
  if (points === 1) return "🥉";
  return "🚫";
}

export function methodLabel(method?: RoundMethod): string {
  switch (method) {
    case "words":
      return "Слова";
    case "drawing":
      return "Рисование";
    case "gestures":
      return "Жесты";
    case "missed":
      return "Пропуск";
    case "time_up":
      return "Время вышло";
    case "finished_early":
      return "Завершен досрочно";
    default:
      return "Исправление";
  }
}

export function statusLabel(status: HistoryStatus | RoundStatus): string {
  switch (status) {
    case "reversed":
      return "Отменено";
    case "time_up":
    case "TIME_UP":
      return "Время вышло";
    case "SUCCESS":
    case "MISSED":
    case "FINISHED_EARLY":
    case "completed":
      return "Завершен";
    default:
      return status;
  }
}
