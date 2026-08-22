import { getWinner, hexToRgb } from "./game";
import type { CSSProperties } from "react";
import { useGame } from "./GameContext";

export function GameOverScreen({ onNewGame }: { onNewGame: () => void }) {
  const { state } = useGame();
  const winner = getWinner(state);
  const red = state.teams.red;
  const blue = state.teams.blue;

  if (winner === "draw") {
    return (
      <div className="present present-over">
        <p className="present-title">Игра окончена</p>
        <p className="present-banner gold">Ничья!</p>
        <p className="present-draw">
          {red.score} : {blue.score}
        </p>
        <button className="btn btn-primary btn-hero present-newgame" type="button" onClick={onNewGame}>
          Новая игра
        </button>
      </div>
    );
  }

  const champ = state.teams[winner];
  const other = winner === "red" ? blue : red;

  return (
    <div className="present present-over">
      <p className="present-title">Игра окончена</p>
      <p className="present-banner gold">🏆 Победитель 🏆</p>
      <div
        className="score-card score-card-win"
        style={{ "--team-rgb": hexToRgb(champ.color) } as CSSProperties}
      >
        <p className="score-card-name">{champ.name}</p>
        <p className="score-card-points">{champ.score}</p>
      </div>
      <p className="present-vs">против</p>
      <div
        className="score-card score-card-second"
        style={{ "--team-rgb": hexToRgb(other.color) } as CSSProperties}
      >
        <p className="score-card-name">{other.name}</p>
        <p className="score-card-points">{other.score}</p>
      </div>
      <p className="present-congrats">Поздравляем!</p>
      <button className="btn btn-primary btn-hero present-newgame" type="button" onClick={onNewGame}>
        Новая игра
      </button>
    </div>
  );
}
