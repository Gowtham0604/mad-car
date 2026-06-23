import { MAX_HEALTH } from '../game/constants';
import { useGameStore } from '../store/gameStore';

const healthColor = (health: number) => {
  if (health > 58) {
    return 'bg-lime-400';
  }
  if (health > 28) {
    return 'bg-orange-400';
  }
  return 'bg-red-500';
};

export const HUD = () => {
  const score = useGameStore((state) => state.score);
  const health = useGameStore((state) => state.health);
  const wantedLevel = useGameStore((state) => state.wantedLevel);
  const wrecks = useGameStore((state) => state.wrecks);
  const speedMph = useGameStore((state) => state.speedMph);
  const turbo = useGameStore((state) => state.turbo);
  const combo = useGameStore((state) => state.combo);
  const healthPct = Math.max(0, Math.min(100, (health / MAX_HEALTH) * 100));

  return (
    <div className="pointer-events-none absolute inset-0 z-10 font-mono text-white">
      <div className="absolute left-4 top-4 text-left">
        <div className="text-xs uppercase tracking-[0.22em] text-orange-200">Score</div>
        <div className="text-3xl font-black drop-shadow-[0_2px_0_rgba(0,0,0,0.85)] sm:text-5xl">
          {score.toLocaleString()}
        </div>
      </div>

      <div className="absolute left-1/2 top-4 flex -translate-x-1/2 gap-1 text-2xl drop-shadow-[0_2px_0_rgba(0,0,0,0.85)] sm:text-4xl">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className={index < wantedLevel ? 'text-yellow-300' : 'text-white/25'}>
            ★
          </span>
        ))}
      </div>

      <div className="absolute right-4 top-4 text-right text-sm sm:text-base">
        <div className="font-black text-orange-200">{wrecks} WRECKED</div>
        <div className="text-2xl font-black">{speedMph} MPH</div>
        <div className={combo > 1 ? 'text-yellow-300' : 'text-white/55'}>COMBO x{combo}</div>
      </div>

      <div className="absolute bottom-5 left-1/2 w-[min(520px,72vw)] -translate-x-1/2">
        <div className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-[0.2em] text-white/80">
          <span>Health</span>
          <span>{Math.round(health)}%</span>
        </div>
        <div className="h-5 overflow-hidden border border-white/30 bg-black/55 shadow-[0_0_18px_rgba(0,0,0,0.8)]">
          <div className={`h-full ${healthColor(health)} transition-[width]`} style={{ width: `${healthPct}%` }} />
        </div>
      </div>

      <div className="absolute bottom-5 right-4 w-28 text-right sm:w-36">
        <div className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-orange-200">Turbo</div>
        <div className="h-4 overflow-hidden border border-orange-200/60 bg-black/55">
          <div className="h-full bg-orange-500" style={{ width: `${Math.round(turbo * 100)}%` }} />
        </div>
      </div>
    </div>
  );
};
