import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

export const Splash = () => {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#111827] px-4 text-white">
      <div className="absolute inset-x-0 top-0 h-1/2 bg-[linear-gradient(180deg,rgba(249,115,22,0.32),transparent)]" />
      <div className="relative w-full max-w-sm text-center">
        <div className="mx-auto mb-4 h-24 w-32 skew-x-[-10deg] border-4 border-orange-200 bg-orange-500 shadow-[0_0_30px_rgba(249,115,22,0.75)]">
          <div className="mx-auto mt-4 h-9 w-16 bg-slate-900" />
          <div className="mx-auto mt-3 h-2 w-24 bg-orange-800" />
        </div>
        <h1 className="font-mono text-5xl font-black tracking-[0.1em] text-orange-400 drop-shadow-[0_0_18px_rgba(249,115,22,0.9)]">
          MAD CAR
        </h1>
        <p className="mt-3 font-mono text-sm uppercase tracking-[0.22em] text-orange-100">
          {context.username ?? 'driver'}, hit the road.
        </p>
        <button
          className="mt-6 border-2 border-orange-100 bg-orange-500 px-6 py-3 font-mono font-black uppercase tracking-[0.18em] text-black shadow-[0_0_24px_rgba(249,115,22,0.7)]"
          onClick={(event) => requestExpandedMode(event.nativeEvent, 'game')}
        >
          Play Now
        </button>
      </div>
    </div>
  );
};

const root = document.getElementById('root');

if (root) {
  createRoot(root).render(
    <StrictMode>
      <Splash />
    </StrictMode>
  );
}
