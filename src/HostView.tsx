import { useState, type CSSProperties } from "react";
import { useGame } from "./GameContext";
import { awardIcon, formatTime, hexToRgb, methodIcon, methodLabel, statusLabel } from "./game";
import { SUCCESS_POINTS, isAwaitingScore, isRoundClosed, type RoundMethod, type SuccessMethod, type TeamId } from "./types";
import { GameOverScreen } from "./PresentationView";
import { ConfirmModal, Modal } from "./ui";

const METHODS: { id: SuccessMethod; title: string; hint: string }[] = [
  { id: "words", title: "СЛОВА", hint: "объяснили словами" },
  { id: "drawing", title: "РИСОВАНИЕ", hint: "нарисовали" },
  { id: "gestures", title: "ЖЕСТЫ", hint: "показали жестами" },
];

export function HostView() {
  const { state, dispatch, remainingMs } = useGame();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const running = state.roundStatus === "RUNNING";
  const paused = state.roundStatus === "PAUSED";
  const ready = state.roundStatus === "READY";
  const finished = isRoundClosed(state);
  const awaitingScore = isAwaitingScore(state);
  const urgent = remainingMs <= 10_000 && (running || paused);

  if (state.gameStatus === "game_over") {
    return (
      <>
        <GameOverScreen onNewGame={() => setNewGameOpen(true)} />
        {newGameOpen && (
          <ConfirmModal
            title="Новая игра"
            message="Начать новую игру? Счет и история будут сброшены."
            cancelLabel="Отмена"
            confirmLabel="Начать"
            danger
            onCancel={() => setNewGameOpen(false)}
            onConfirm={() => {
              dispatch({ type: "NEW_GAME" });
              setNewGameOpen(false);
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className="host">
      <header className="host-top">
        <div className="host-tools">
          <button
            className={`icon-btn ${state.soundEnabled ? "is-on" : ""}`}
            type="button"
            title={state.soundEnabled ? "Звук включен" : "Звук выключен"}
            onClick={() => dispatch({ type: "TOGGLE_SOUND" })}
          >
            {state.soundEnabled ? "🔊" : "🔇"}
          </button>
          <button className="icon-btn" type="button" title="Правила для участников" onClick={() => setRulesOpen(true)}>
            📖
          </button>
          <button className="icon-btn" type="button" title="Настройки" onClick={() => setSettingsOpen(true)}>
            ⚙
          </button>
          <button
            className="btn btn-danger btn-small"
            type="button"
            onClick={() => setEndOpen(true)}
          >
            Конец игры
          </button>
        </div>
      </header>

      <section className={`timer-card ${urgent || awaitingScore ? "is-urgent" : ""} ${running ? "is-live" : ""}`}>
        <p className="timer-label">{roundLabel(state.roundStatus)}</p>
        <p className={`timer-value ${urgent || awaitingScore ? "is-urgent" : ""}`}>
          {formatTime(awaitingScore ? 0 : remainingMs)}
        </p>
        {state.currentRoundNumber != null && (
          <p className="round-number">Раунд #{state.currentRoundNumber}</p>
        )}
      </section>

      <section className="teams">
        {(["red", "blue"] as TeamId[]).map((teamId) => {
          const team = state.teams[teamId];
          const active = state.activeTeam === teamId;
          return (
            <button
              key={teamId}
              type="button"
              className={`team-card ${active ? "is-active" : ""}`}
              style={{ "--team-rgb": hexToRgb(team.color) } as CSSProperties}
              onClick={() => dispatch({ type: "SELECT_TEAM", teamId })}
              disabled={!ready}
            >
              <span className="team-dot" style={{ background: team.color }} />
              <span className="team-name">{team.name}</span>
              <span className="team-score">{team.score}</span>
              {active && <span className="your-turn">Ваш ход</span>}
            </button>
          );
        })}
      </section>

      <section className="cycle">
        {ready && (
          <>
            <p className="cycle-hint">
              Выберите команду, участник берет карточку — затем запускайте раунд.
            </p>
            <button
              className="btn btn-primary btn-hero"
              type="button"
              onClick={() => dispatch({ type: "START_ROUND" })}
            >
              Старт раунда
            </button>
          </>
        )}

        {(running || paused || awaitingScore) && (
          <>
            {awaitingScore && <p className="result-banner">💥 Время вышло!</p>}
            <p className="cycle-title">Как объясняли слово?</p>
            <div className="method-grid">
              {METHODS.map((method) => (
                <button
                  key={method.id}
                  className={`btn method-btn method-${method.id}`}
                  type="button"
                  onClick={() => dispatch({ type: "SUCCESS", method: method.id })}
                >
                  <span className="method-icons" aria-hidden>
                    <span className="method-medal">{awardIcon(SUCCESS_POINTS[method.id])}</span>
                    <span className="method-glyph">{methodIcon(method.id)}</span>
                  </span>
                  <strong>
                    {method.title} +{SUCCESS_POINTS[method.id]}
                  </strong>
                  <span>{method.hint}</span>
                </button>
              ))}
            </div>
            <button
              className="btn btn-warn btn-wide"
              type="button"
              onClick={() => dispatch({ type: "MISS" })}
            >
              {awaitingScore ? "🚫  0 баллов" : "🚫  Не угадали / Пропуск"}
            </button>
            {!awaitingScore && (
              <div className="row-actions">
                {running ? (
                  <button className="btn btn-ghost" type="button" onClick={() => dispatch({ type: "PAUSE" })}>
                    Пауза
                  </button>
                ) : (
                  <button className="btn btn-ghost" type="button" onClick={() => dispatch({ type: "RESUME" })}>
                    Продолжить
                  </button>
                )}
                <button className="btn btn-ghost" type="button" onClick={() => setFinishOpen(true)}>
                  Завершить раунд
                </button>
              </div>
            )}
          </>
        )}

        {finished && state.lastResult && (
          <div className={`result-card result-${state.lastResult.status.toLowerCase()}`}>
            <ResultHeadline
              status={state.roundStatus}
              points={state.lastResult.points}
              method={state.lastResult.method}
            />
            <p className="result-team">{state.teams[state.lastResult.teamId].name}</p>
            <button
              className="btn btn-primary btn-hero"
              type="button"
              onClick={() => dispatch({ type: "NEXT_TEAM" })}
            >
              Следующая команда
            </button>
          </div>
        )}
      </section>

      <footer className="host-footer">
        <button className="btn btn-ghost" type="button" onClick={() => setHistoryOpen(true)}>
          История
        </button>
        <button className="btn btn-ghost" type="button" onClick={() => setAdjustOpen(true)}>
          Исправить счет
        </button>
      </footer>

      {historyOpen && (
        <Modal title="История раундов" onClose={() => setHistoryOpen(false)}>
          {state.history.length === 0 ? (
            <p className="modal-message">Пока нет записанных раундов.</p>
          ) : (
            <ul className="history-list">
              {state.history.map((item) => (
                <li key={item.id} className={`history-item ${item.status === "reversed" ? "is-reversed" : ""}`}>
                  <div>
                    <p className="history-title">
                      {item.kind === "round"
                        ? `${methodIcon(item.method)} Раунд${item.roundNumber != null ? ` #${item.roundNumber}` : ""}`
                        : "✏️ Исправление счета"}
                    </p>
                    <p className="history-meta">
                      {item.teamId === "red" ? "🔴" : "🔵"} {state.teams[item.teamId].name}
                      {" · "}
                      {item.kind === "round"
                        ? `${awardIcon(item.points)} ${methodLabel(item.method)}`
                        : item.reason}
                      {" · "}
                      {item.points > 0 ? `+${item.points}` : item.points}
                    </p>
                    <p className="history-status">{statusLabel(item.status)}</p>
                  </div>
                  {item.status !== "reversed" && (
                    <button
                      className="btn btn-small btn-ghost"
                      type="button"
                      onClick={() => dispatch({ type: "UNDO", historyId: item.id })}
                    >
                      Отменить
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}

      {adjustOpen && (
        <AdjustScoreModal
          redName={state.teams.red.name}
          blueName={state.teams.blue.name}
          redScore={state.teams.red.score}
          blueScore={state.teams.blue.score}
          onClose={() => setAdjustOpen(false)}
          onApply={(teamId, amount, reason) => {
            dispatch({ type: "ADJUST_SCORE", teamId, amount, reason });
            setAdjustOpen(false);
          }}
        />
      )}

      {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}

      {settingsOpen && (
        <SettingsModal
          redName={state.teams.red.name}
          blueName={state.teams.blue.name}
          redColor={state.teams.red.color}
          blueColor={state.teams.blue.color}
          duration={state.timerDuration}
          canEditDuration={ready || finished}
          onClose={() => setSettingsOpen(false)}
          onRename={(teamId, name) => dispatch({ type: "SET_TEAM_NAME", teamId, name })}
          onColor={(teamId, color) => dispatch({ type: "SET_TEAM_COLOR", teamId, color })}
          onDuration={(seconds) => dispatch({ type: "SET_DURATION", seconds })}
        />
      )}

      {finishOpen && (
        <ConfirmModal
          title="Завершить раунд"
          message="Завершить раунд без начисления очков?"
          cancelLabel="Отмена"
          confirmLabel="Завершить"
          danger
          onCancel={() => setFinishOpen(false)}
          onConfirm={() => {
            dispatch({ type: "FINISH_EARLY" });
            setFinishOpen(false);
          }}
        />
      )}

      {endOpen && (
        <ConfirmModal
          title="Конец игры"
          message="Закончить игру?"
          cancelLabel="Отмена"
          confirmLabel="Завершить"
          danger
          onCancel={() => setEndOpen(false)}
          onConfirm={() => {
            dispatch({ type: "END_GAME" });
            setEndOpen(false);
          }}
        />
      )}
    </div>
  );
}

function ResultHeadline({
  status,
  points,
  method,
}: {
  status: string;
  points: number;
  method?: RoundMethod;
}) {
  if (status === "SUCCESS") {
    return (
      <>
        <p className="result-award pop" aria-hidden>
          {awardIcon(points)} {methodIcon(method)}
        </p>
        <p className="result-points pop">+{points}</p>
      </>
    );
  }
  if (status === "TIME_UP") {
    return (
      <>
        <p className="result-banner">💥 Время вышло!</p>
        <p className="result-points">+0</p>
      </>
    );
  }
  if (status === "MISSED") {
    return (
      <>
        <p className="result-banner">🚫 Пропуск</p>
        <p className="result-points">+0</p>
      </>
    );
  }
  return (
    <>
      <p className="result-banner">⏹️ Раунд завершен</p>
      <p className="result-points">+0</p>
    </>
  );
}

function roundLabel(status: string): string {
  switch (status) {
    case "READY":
      return "Раунд готов";
    case "RUNNING":
      return "Идет раунд";
    case "PAUSED":
      return "Пауза";
    case "SUCCESS":
      return "Угадано";
    case "MISSED":
      return "Пропуск";
    case "TIME_UP":
      return "Время вышло";
    case "FINISHED_EARLY":
      return "Раунд завершен";
    default:
      return status;
  }
}

function AdjustScoreModal({
  redName,
  blueName,
  redScore,
  blueScore,
  onClose,
  onApply,
}: {
  redName: string;
  blueName: string;
  redScore: number;
  blueScore: number;
  onClose: () => void;
  onApply: (teamId: TeamId, amount: number, reason: string) => void;
}) {
  const [teamId, setTeamId] = useState<TeamId>("red");
  const [amount, setAmount] = useState(-1);
  const [reason, setReason] = useState("Исправление");
  const current = teamId === "red" ? redScore : blueScore;

  return (
    <Modal title="Исправить счет" onClose={onClose}>
      <div className="adjust-grid">
        <label>
          Команда
          <select value={teamId} onChange={(event) => setTeamId(event.target.value as TeamId)}>
            <option value="red">
              🔴 {redName} — {redScore}
            </option>
            <option value="blue">
              🔵 {blueName} — {blueScore}
            </option>
          </select>
        </label>
        <p className="current-score">Текущий счет: {current}</p>
        <label>
          На сколько изменить
          <div className="stepper">
            <button type="button" className="btn btn-ghost" onClick={() => setAmount((n) => n - 1)}>
              −
            </button>
            <input
              type="number"
              value={amount}
              onChange={(event) => setAmount(Number(event.target.value))}
            />
            <button type="button" className="btn btn-ghost" onClick={() => setAmount((n) => n + 1)}>
              +
            </button>
          </div>
        </label>
        <label>
          Причина
          <input value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" type="button" onClick={onClose}>
          Отмена
        </button>
        <button
          className="btn btn-primary"
          type="button"
          disabled={amount === 0}
          onClick={() => onApply(teamId, amount, reason)}
        >
          Применить
        </button>
      </div>
    </Modal>
  );
}

const TEAM_COLOR_PRESETS = ["#ff4d6d", "#4da3ff", "#34d399", "#fbbf24", "#a78bfa", "#fb923c", "#f472b6", "#22d3ee"];

function SettingsModal({
  redName,
  blueName,
  redColor,
  blueColor,
  duration,
  canEditDuration,
  onClose,
  onRename,
  onColor,
  onDuration,
}: {
  redName: string;
  blueName: string;
  redColor: string;
  blueColor: string;
  duration: number;
  canEditDuration: boolean;
  onClose: () => void;
  onRename: (teamId: TeamId, name: string) => void;
  onColor: (teamId: TeamId, color: string) => void;
  onDuration: (seconds: number) => void;
}) {
  const [red, setRed] = useState(redName);
  const [blue, setBlue] = useState(blueName);
  const [redTint, setRedTint] = useState(redColor);
  const [blueTint, setBlueTint] = useState(blueColor);
  const [seconds, setSeconds] = useState(duration);

  return (
    <Modal title="Настройки" onClose={onClose}>
      <div className="adjust-grid">
        <label>
          Команда 1
          <input value={red} onChange={(event) => setRed(event.target.value)} />
        </label>
        <TeamColorField label="Цвет фона" value={redTint} onChange={setRedTint} />
        <label>
          Команда 2
          <input value={blue} onChange={(event) => setBlue(event.target.value)} />
        </label>
        <TeamColorField label="Цвет фона" value={blueTint} onChange={setBlueTint} />
        <label>
          Длительность раунда
          <div className="duration-row">
            {[30, 60, 90, 120].map((value) => (
              <button
                key={value}
                type="button"
                className={`btn btn-small ${seconds === value ? "btn-primary" : "btn-ghost"}`}
                disabled={!canEditDuration}
                onClick={() => setSeconds(value)}
              >
                {value} с
              </button>
            ))}
          </div>
          <div className="duration-stepper">
            <button
              type="button"
              className="btn duration-step"
              disabled={!canEditDuration || seconds <= 10}
              onClick={() => setSeconds((value) => Math.max(10, value - 5))}
            >
              −
            </button>
            <div className="duration-value">
              <strong>{formatTime(seconds * 1000)}</strong>
              <span>{seconds} сек</span>
            </div>
            <button
              type="button"
              className="btn duration-step"
              disabled={!canEditDuration || seconds >= 600}
              onClick={() => setSeconds((value) => Math.min(600, value + 5))}
            >
              +
            </button>
          </div>
        </label>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" type="button" onClick={onClose}>
          Отмена
        </button>
        <button
          className="btn btn-primary"
          type="button"
          onClick={() => {
            onRename("red", red);
            onRename("blue", blue);
            onColor("red", redTint);
            onColor("blue", blueTint);
            onDuration(seconds);
            onClose();
          }}
        >
          Сохранить
        </button>
      </div>
    </Modal>
  );
}

function TeamColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (color: string) => void;
}) {
  return (
    <label className="color-field">
      {label}
      <div className="color-row">
        <input type="color" value={value} onChange={(event) => onChange(event.target.value)} />
        <div className="color-presets">
          {TEAM_COLOR_PRESETS.map((color) => (
            <button
              key={color}
              type="button"
              className={`color-swatch ${value.toLowerCase() === color ? "is-selected" : ""}`}
              style={{ background: color }}
              onClick={() => onChange(color)}
              aria-label={color}
            />
          ))}
        </div>
      </div>
    </label>
  );
}

function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Правила для участников" onClose={onClose}>
      <div className="rules">
        <p>Играют две команды. Один раунд — одна физическая карточка. Приложение слово не показывает.</p>
        <ol>
          <li>Ходящая команда берет карточку. Ее нельзя показывать соперникам и своей команде.</li>
          <li>Пока идет таймер, один участник объясняет слово. Остальные из его команды угадывают вслух.</li>
          <li>Объяснять можно словами, рисунком или жестами — чем сложнее способ, тем больше очков.</li>
          <li>Нельзя говорить само слово, однокоренные слова и перечислять буквы.</li>
          <li>Если команда угадала до конца времени, ведущий начисляет очки за способ объяснения.</li>
        </ol>
        <ul className="rules-awards">
          <li>💬 🥉 Слова — <strong>+1</strong></li>
          <li>🎨 🥈 Рисование — <strong>+2</strong></li>
          <li>🙌 🥇 Жесты — <strong>+3</strong></li>
          <li>🚫 Не угадали или время вышло — <strong>+0</strong></li>
        </ul>
        <p>После раунда ход переходит другой команде. Побеждает команда с большим счетом.</p>
      </div>
      <div className="modal-actions">
        <button className="btn btn-primary" type="button" onClick={onClose}>
          Понятно
        </button>
      </div>
    </Modal>
  );
}
