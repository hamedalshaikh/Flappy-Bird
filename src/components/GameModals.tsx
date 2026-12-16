import React from 'react';
import { Camera, Feather, Home, Play, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { HudSnapshot, MedalTier } from '../game/types';
import { CoinGlyph } from './GameHud';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onToggleCamera: () => void;
  onOpenComfort: () => void;
  onExitTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onToggleCamera,
  onOpenComfort,
  onExitTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4 safe-area-shell"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-slate-900 border border-white/15 p-5 sm:p-6 shadow-2xl">
        <h2 className="font-display text-2xl font-extrabold text-white text-center">Flight Paused</h2>
        <p className="mt-1 text-xs text-slate-300 text-center">
          Score {hud.score} · {hud.dayStageName}
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-sm font-extrabold cursor-pointer transition-colors"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Resume Flight</span>
          </button>

          <button
            type="button"
            onClick={onToggleCamera}
            className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-colors"
          >
            <Camera className="w-4 h-4 text-sky-400" />
            <span>Switch to {hud.cameraMode === 'chase' ? 'Side View' : '3D Chase'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenComfort}
            className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
            <span>Comfort &amp; Display</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4 text-amber-400" />
            <span>Restart Run</span>
          </button>

          <button
            type="button"
            onClick={onExitTitle}
            className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-white/10 text-xs sm:text-sm font-semibold text-slate-300 cursor-pointer transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Title Screen</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const MedalBadge: React.FC<{ medal: MedalTier }> = ({ medal }) => {
  const palette: Record<MedalTier, { fill: string; rim: string; label: string }> = {
    none: { fill: '#334155', rim: '#64748B', label: 'No Medal (Reach 5)' },
    bronze: { fill: '#D97706', rim: '#FDE68A', label: 'Bronze Medal' },
    silver: { fill: '#94A3B8', rim: '#F8FAFC', label: 'Silver Medal' },
    gold: { fill: '#F59E0B', rim: '#FEF3C7', label: 'Gold Medal' },
    platinum: { fill: '#38BDF8', rim: '#E0F2FE', label: 'Platinum Medal' },
  };
  const m = palette[medal];
  return (
    <div className="flex flex-col items-center gap-1.5">
      <svg viewBox="0 0 64 64" className="w-12 h-12 sm:w-14 sm:h-14" aria-hidden="true">
        <path d="M22 6h20l-4 16H26z" fill="#EF4444" />
        <circle cx="32" cy="38" r="19" fill={m.fill} stroke={m.rim} strokeWidth="3.5" />
        <path
          d="M32 26l3.3 6.7 7.4 1.1-5.4 5.2 1.3 7.4L32 43l-6.6 3.4 1.3-7.4-5.4-5.2 7.4-1.1z"
          fill={m.rim}
          opacity={medal === 'none' ? 0.35 : 0.95}
        />
      </svg>
      <span className="text-[11px] sm:text-xs font-semibold text-slate-200 text-center">{m.label}</span>
    </div>
  );
};

interface GameOverModalProps {
  hud: HudSnapshot;
  bestScore: number;
  totalCoins: number;
  onRestart: () => void;
  onOpenHangar: () => void;
  onExitTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  hud,
  bestScore,
  totalCoins,
  onRestart,
  onOpenHangar,
  onExitTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4 safe-area-shell"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-slate-900 border border-white/15 p-5 sm:p-6 shadow-2xl">
        <div className="text-center">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">Run Complete</h2>
          {hud.isNewBest && hud.score > 0 && (
            <p className="mt-1 text-xs font-bold text-amber-300">New Personal Best</p>
          )}
        </div>

        {/* Medal + Score Grid */}
        <div className="mt-4 grid grid-cols-2 items-center gap-3 sm:gap-4 rounded-xl bg-slate-950/80 border border-white/10 p-3.5 sm:p-4">
          <div className="flex justify-center">
            <MedalBadge medal={hud.medal} />
          </div>

          <div className="flex flex-col gap-2.5">
            <div>
              <div className="text-xs font-medium text-slate-400">Score</div>
              <div className="font-display font-mono-num text-2xl sm:text-3xl font-extrabold text-white">
                {hud.score}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-white/10 pt-2">
              <div>
                <div className="text-[11px] font-medium text-slate-400">Best</div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-amber-300">
                  {bestScore}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-medium text-slate-400">Run Coins</div>
                <div className="flex items-center justify-end gap-1 font-mono-num text-sm sm:text-base font-bold text-amber-300">
                  <CoinGlyph className="w-3.5 h-3.5" />
                  <span>+{hud.runCoins}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-3 text-center font-mono-num text-xs text-slate-300">
          Sky Coin Bank: {totalCoins} Coins
        </p>

        <div className="mt-4 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 min-h-[50px] px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-base font-extrabold cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Fly Again</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenHangar}
              className="flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-colors"
            >
              <Feather className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Bird Hangar</span>
            </button>

            <button
              type="button"
              onClick={onExitTitle}
              className="flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs sm:text-sm font-semibold text-slate-200 cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>Title</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
