import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from "react";
import { STORAGE_KEY, createInitialState, gameReducer } from "./game";
import { createSyncChannel, loadState, saveState } from "./persistence";
import { playBombTick, playSound } from "./sounds";
import type { GameAction, GameState, RoundStatus } from "./types";

interface GameContextValue {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  remainingMs: number;
}

const GameContext = createContext<GameContextValue | null>(null);

function liveRemaining(state: GameState, now: number): number {
  if (state.roundStatus === "RUNNING" && state.timerEndsAt != null) {
    return Math.max(0, state.timerEndsAt - now);
  }
  return state.remainingMs;
}

export function GameProvider({
  children,
  readOnly = false,
}: {
  children: ReactNode;
  readOnly?: boolean;
}) {
  const [state, dispatch] = useReducer(
    gameReducer,
    undefined,
    () => loadState() ?? createInitialState(),
  );
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const hydrated = useRef(false);
  const lastRoundKey = useRef<string | null>(null);
  const lastTickAt = useRef<number | null>(null);

  useEffect(() => {
    if (readOnly) return;
    saveState(state);
    const channel = createSyncChannel();
    channel?.postMessage(state);
    return () => channel?.close();
  }, [state, readOnly]);

  useEffect(() => {
    if (!readOnly) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as GameState;
        dispatch({ type: "HYDRATE", state: parsed });
      } catch {
        /* ignore */
      }
    };
    const channel = createSyncChannel();
    const onMessage = (event: MessageEvent<GameState>) => {
      if (event.data?.version === 1) {
        dispatch({ type: "HYDRATE", state: event.data });
      }
    };
    window.addEventListener("storage", onStorage);
    channel?.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("storage", onStorage);
      channel?.removeEventListener("message", onMessage);
      channel?.close();
    };
  }, [readOnly]);

  useEffect(() => {
    if (state.roundStatus !== "RUNNING") {
      lastTickAt.current = null;
      return;
    }
    const endsAt = state.timerEndsAt;
    const soundOn = state.soundEnabled;
    const id = window.setInterval(() => {
      tick();
      const remaining = endsAt == null ? 0 : Math.max(0, endsAt - Date.now());
      if (soundOn && !readOnly) {
        const gap = remaining <= 5_000 ? 220 : remaining <= 10_000 ? 450 : 1000;
        const now = Date.now();
        if (lastTickAt.current == null || now - lastTickAt.current >= gap) {
          lastTickAt.current = now;
          playBombTick(remaining);
        }
      }
      if (!readOnly && endsAt != null && Date.now() >= endsAt) {
        dispatch({ type: "TIME_UP" });
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [state.roundStatus, state.timerEndsAt, state.soundEnabled, readOnly]);

  useEffect(() => {
    if (readOnly) return;
    if (!hydrated.current) {
      hydrated.current = true;
      lastRoundKey.current = `${state.currentRoundId}:${state.roundStatus}`;
      return;
    }
    if (!state.soundEnabled) return;
    const key = `${state.currentRoundId}:${state.roundStatus}`;
    if (key === lastRoundKey.current) return;
    lastRoundKey.current = key;
    const sounds: Partial<Record<RoundStatus, "score" | "miss" | "timeup">> = {
      SUCCESS: "score",
      MISSED: "miss",
      TIME_UP: "timeup",
      FINISHED_EARLY: "miss",
    };
    const kind = sounds[state.roundStatus];
    if (kind) playSound(kind);
  }, [state.roundStatus, state.currentRoundId, state.soundEnabled, readOnly]);

  const remainingMs = liveRemaining(state, Date.now());

  const value = useMemo(
    () => ({ state, dispatch, remainingMs }),
    [state, remainingMs],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const value = useContext(GameContext);
  if (!value) {
    throw new Error("useGame must be used inside GameProvider");
  }
  return value;
}
