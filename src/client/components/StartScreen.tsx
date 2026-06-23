import { useGameStore } from '../store/gameStore';

export const StartScreen = () => {
  const startGame = useGameStore((state) => state.startGame);
  const username = useGameStore((state) => state.username);
  const playerStats = useGameStore((state) => state.playerStats);
  const leaderboard = useGameStore((state) => state.leaderboard);
  const playerRank = useGameStore((state) => state.playerRank);

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/78 px-5 py-8 text-white">
      <div className="w-full max-w-3xl text-center">
        <h1 className="text-7xl font-black tracking-[0.08em] text-orange-500 drop-shadow-[0_0_28px_rgba(249,115,22,0.95)] sm:text-8xl">
          MAD CAR
        </h1>
        <p className="mt-4 text-lg font-bold uppercase tracking-[0.3em] text-orange-100">
          {username}, ramp traffic. Dodge bullets. Outrun the heat.
        </p>

        <div className="mx-auto mt-6 max-w-2xl border border-white/15 bg-white/10 p-4 text-left font-mono text-sm">
          <div className="text-orange-300">Your best</div>
          <div className="mt-1 text-2xl font-black">
            {playerStats.bestScore.toLocaleString()}
          </div>
          {playerRank ? (
            <div className="mt-2 text-orange-100">Current rank: #{playerRank}</div>
          ) : null}
        </div>

        {leaderboard.length > 0 ? (
          <div className="mx-auto mt-4 max-w-2xl border border-white/15 bg-white/10 p-4 text-left font-mono text-sm">
            <div className="text-orange-300">Top drivers</div>
            <ul className="mt-2 space-y-1 text-orange-50">
              {leaderboard.slice(0, 3).map((entry) => (
                <li key={`${entry.rank}-${entry.username}`} className="flex justify-between">
                  <span>
                    #{entry.rank} {entry.username}
                  </span>
                  <span className="font-black text-orange-300">
                    {entry.score.toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mx-auto mt-9 grid max-w-2xl grid-cols-2 gap-3 text-left font-mono text-sm text-orange-50 sm:grid-cols-4">
          <div className="border border-white/15 bg-white/10 p-3">
            <div className="text-orange-300">Drive</div>
            <div>WASD / Arrows</div>
          </div>
          <div className="border border-white/15 bg-white/10 p-3">
            <div className="text-orange-300">Drift</div>
            <div>Space</div>
          </div>
          <div className="border border-white/15 bg-white/10 p-3">
            <div className="text-orange-300">Turbo</div>
            <div>X</div>
          </div>
          <div className="border border-white/15 bg-white/10 p-3">
            <div className="text-orange-300">Wanted</div>
            <div>5 wrecks = ★</div>
          </div>
        </div>

        <button
          className="mt-10 border-2 border-orange-200 bg-orange-500 px-9 py-4 font-mono text-xl font-black uppercase tracking-[0.18em] text-black shadow-[0_0_34px_rgba(249,115,22,0.7)] transition hover:bg-orange-300"
          onClick={startGame}
        >
          Play Now
        </button>
      </div>
    </div>
  );
};
