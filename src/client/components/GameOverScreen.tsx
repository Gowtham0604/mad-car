import { useEffect } from 'react';
import { submitScore as submitScoreRequest } from '../lib/api';
import { useGameStore } from '../store/gameStore';

const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
};

export const GameOverScreen = () => {
  const score = useGameStore((state) => state.score);
  const wrecks = useGameStore((state) => state.wrecks);
  const wantedLevel = useGameStore((state) => state.wantedLevel);
  const elapsedSeconds = useGameStore((state) => state.elapsedSeconds);
  const grade = useGameStore((state) => state.grade);
  const username = useGameStore((state) => state.username);
  const playerStats = useGameStore((state) => state.playerStats);
  const leaderboard = useGameStore((state) => state.leaderboard);
  const playerRank = useGameStore((state) => state.playerRank);
  const isPersonalBest = useGameStore((state) => state.isPersonalBest);
  const scoreSubmitted = useGameStore((state) => state.scoreSubmitted);
  const startGame = useGameStore((state) => state.startGame);
  const setSessionMeta = useGameStore((state) => state.setSessionMeta);

  useEffect(() => {
    if (scoreSubmitted) {
      return;
    }

    void submitScoreRequest({
      score,
      wrecks,
      grade,
      elapsedSeconds,
      wantedLevel,
    }).then((result) => {
      if (!result) {
        setSessionMeta({ scoreSubmitted: true });
        return;
      }

      setSessionMeta({
        playerStats: result.playerStats,
        leaderboard: result.leaderboard,
        playerRank: result.playerRank,
        isPersonalBest: result.isPersonalBest,
        scoreSubmitted: true,
      });
    });
  }, [
    elapsedSeconds,
    grade,
    score,
    scoreSubmitted,
    setSessionMeta,
    wantedLevel,
    wrecks,
  ]);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-black/82 px-5 py-8 text-white">
      <div className="w-full max-w-3xl text-center">
        <h2 className="text-7xl font-black tracking-[0.12em] text-red-600 drop-shadow-[0_0_28px_rgba(220,38,38,0.95)] sm:text-8xl">
          BUSTED!
        </h2>

        {isPersonalBest ? (
          <p className="mt-4 font-mono text-sm uppercase tracking-[0.24em] text-yellow-300">
            New personal best, {username}!
          </p>
        ) : null}

        <div className="mx-auto mt-8 grid max-w-xl grid-cols-2 gap-3 font-mono text-left text-sm sm:text-base">
          <div className="border border-red-300/25 bg-white/10 p-4">
            <div className="text-red-200">Score</div>
            <div className="text-2xl font-black">{score.toLocaleString()}</div>
          </div>
          <div className="border border-red-300/25 bg-white/10 p-4">
            <div className="text-red-200">Grade</div>
            <div className="text-2xl font-black text-orange-300">{grade}</div>
          </div>
          <div className="border border-red-300/25 bg-white/10 p-4">
            <div className="text-red-200">Wrecks</div>
            <div className="text-2xl font-black">{wrecks}</div>
          </div>
          <div className="border border-red-300/25 bg-white/10 p-4">
            <div className="text-red-200">Wanted</div>
            <div className="text-2xl font-black">{'★'.repeat(wantedLevel)}</div>
          </div>
          <div className="border border-red-300/25 bg-white/10 p-4">
            <div className="text-red-200">Time</div>
            <div className="text-2xl font-black">{formatTime(elapsedSeconds)}</div>
          </div>
          <div className="border border-red-300/25 bg-white/10 p-4">
            <div className="text-red-200">Rank</div>
            <div className="text-2xl font-black">
              {playerRank ? `#${playerRank}` : scoreSubmitted ? 'Unranked' : '...'}
            </div>
          </div>
        </div>

        <div className="mx-auto mt-8 max-w-xl border border-red-300/25 bg-white/5 p-4 text-left">
          <div className="font-mono text-xs uppercase tracking-[0.24em] text-red-200">
            Your stats
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3 font-mono text-sm">
            <div>
              <div className="text-red-200">Best</div>
              <div className="text-lg font-black">
                {playerStats.bestScore.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-red-200">Runs</div>
              <div className="text-lg font-black">{playerStats.gamesPlayed}</div>
            </div>
            <div>
              <div className="text-red-200">Total wrecks</div>
              <div className="text-lg font-black">{playerStats.totalWrecks}</div>
            </div>
          </div>
        </div>

        {leaderboard.length > 0 ? (
          <div className="mx-auto mt-6 max-w-xl border border-red-300/25 bg-white/5 p-4 text-left">
            <div className="font-mono text-xs uppercase tracking-[0.24em] text-red-200">
              Top drivers
            </div>
            <ul className="mt-3 space-y-2 font-mono text-sm">
              {leaderboard.map((entry) => (
                <li
                  key={`${entry.rank}-${entry.username}`}
                  className="flex items-center justify-between border border-white/10 bg-black/20 px-3 py-2"
                >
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

        <button
          className="mt-9 border-2 border-red-200 bg-red-600 px-9 py-4 font-mono text-xl font-black uppercase tracking-[0.18em] text-white shadow-[0_0_34px_rgba(220,38,38,0.75)] transition hover:bg-red-500"
          onClick={startGame}
        >
          Play Again
        </button>
      </div>
    </div>
  );
};
