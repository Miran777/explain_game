import { GameProvider } from "./GameContext";
import { HostView } from "./HostView";

export default function App() {
  return (
    <GameProvider>
      <div className="app-shell">
        <HostView />
      </div>
    </GameProvider>
  );
}
