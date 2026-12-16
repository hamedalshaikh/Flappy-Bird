import React from 'react';
import { Camera, Magnet, Pause, Shield, Timer, Volume2, VolumeX } from 'lucide-react';
import type { CameraMode, HudSnapshot, ThumbLayout } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  totalCoins: number;
  bestScore: number;
  muted: boolean;
  thumbLayout: ThumbLayout;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export const CoinGlyph: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="2" />
    <path
      d="M12 6.5l1.6 3.7 3.9.4-2.9 2.6.8 3.8-3.4-2-3.4 2 .8-3.8-2.9-2.6 3.9-.4z"
      fill="#FEF3C7"
    />
  </svg>
);

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  totalCoins,
  bestScore,
  muted,
  thumbLayout,
  onToggleCamera,
  onToggleMute,
  onPause,
}) => {
  const showActiveHud = hud.phase === 'READY' || hud.phase === 'PLAYING';
  const showUtilityBar = hud.phase !== 'HANGAR';
  const placeUtilitiesAtBottom = showActiveHud && thumbLayout === 'bottom';

  const cameraLabel = (mode: CameraMode) => (mode === 'chase' ? '3D Chase' : 'Side View');

  const utilityButtons = (
    <div
      className="pointer-events-auto flex items-center gap-2 shrink-0"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onToggleCamera}
        title="Switch Camera (C)"
        className="flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
      >
        <Camera className="w-4 h-4 text-sky-300 shrink-0" />
        <span className="hidden sm:inline">{cameraLabel(hud.cameraMode)}</span>
      </button>

      <button
        type="button"
        onClick={onToggleMute}
        title={muted ? 'Unmute Audio (M)' : 'Mute Audio (M)'}
        aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
        className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-white transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
      >
        {muted ? (
          <VolumeX className="w-4 h-4 text-rose-300" />
        ) : (
          <Volume2 className="w-4 h-4 text-emerald-300" />
        )}
      </button>

      {showActiveHud && (
        <button
          type="button"
          onClick={onPause}
          title="Pause Game (P / Esc)"
          aria-label="Pause Game"
          className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-white transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          <Pause className="w-4 h-4 text-amber-300" />
        </button>
      )}
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between safe-area-shell">
      {/* Top Row: Left Status + Right Controls (if top layout or non-flight) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Coins & Time-of-Day + Active Power-ups */}
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex items-center gap-2.5 rounded-xl bg-slate-950/80 border border-white/15 px-3 py-2 shadow-lg max-w-[64vw] sm:max-w-none">
            <div className="flex items-center gap-1.5 shrink-0">
              <CoinGlyph className="w-4 h-4 shrink-0" />
              <span className="font-mono-num text-xs sm:text-sm font-bold text-amber-300">
                {showActiveHud ? `${totalCoins} (+${hud.runCoins})` : totalCoins}
              </span>
            </div>
            <span className="text-white/30 shrink-0" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-medium text-sky-100 truncate">{hud.dayStageName}</span>
            {bestScore > 0 && (
              <>
                <span className="hidden md:inline text-white/30 shrink-0" aria-hidden="true">
                  ·
                </span>
                <span className="hidden md:inline font-mono-num text-xs text-slate-300 whitespace-nowrap">
                  Best {bestScore}
                </span>
              </>
            )}
          </div>

          {/* Active Power-Up Indicators (non-hue-only: icon + text + timer) */}
          {showActiveHud && (
            <div className="flex flex-col gap-1.5">
              {hud.powerUps.hasShield && (
                <div className="flex items-center gap-2 rounded-lg bg-slate-950/85 border border-sky-400/40 px-2.5 py-1 text-xs font-semibold text-sky-200 w-fit">
                  <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="whitespace-nowrap">Shield Active</span>
                </div>
              )}
              {hud.powerUps.magnetRemaining > 0 && (
                <div className="flex items-center gap-2 rounded-lg bg-slate-950/85 border border-rose-400/40 px-2.5 py-1 text-xs font-semibold text-rose-200 w-fit">
                  <Magnet className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span className="whitespace-nowrap">Magnet</span>
                  <span className="font-mono-num text-rose-300">
                    {hud.powerUps.magnetRemaining.toFixed(1)}s
                  </span>
                </div>
              )}
              {hud.powerUps.slowMoRemaining > 0 && (
                <div className="flex items-center gap-2 rounded-lg bg-slate-950/85 border border-violet-400/40 px-2.5 py-1 text-xs font-semibold text-violet-200 w-fit">
                  <Timer className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                  <span className="whitespace-nowrap">Slow-Mo</span>
                  <span className="font-mono-num text-violet-300">
                    {hud.powerUps.slowMoRemaining.toFixed(1)}s
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Controls (shown here when thumbLayout === 'top' or on Title/Pause) */}
        {showUtilityBar && !placeUtilitiesAtBottom && utilityButtons}
      </div>

      {/* Live Score Readout positioned safely below top bar on narrow phones, centered on wider screens */}
      {showActiveHud && (
        <div
          className={`pointer-events-none flex flex-col items-center ${
            placeUtilitiesAtBottom
              ? 'mt-3 sm:mt-0 sm:absolute sm:left-1/2 sm:top-6 sm:-translate-x-1/2'
              : 'mt-3 sm:mt-0 sm:absolute sm:left-1/2 sm:top-6 sm:-translate-x-1/2'
          }`}
        >
          <div
            className="font-display font-mono-num text-5xl sm:text-6xl font-extrabold tracking-tight text-white drop-shadow-[0_4px_12px_rgba(15,23,42,0.75)]"
            aria-live="polite"
          >
            {hud.score}
          </div>
          {hud.phase === 'READY' && (
            <p className="mt-2 rounded-lg bg-slate-950/85 border border-white/15 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-amber-200 whitespace-nowrap shadow-md">
              Tap anywhere or press Space to flap
            </p>
          )}
        </div>
      )}

      <div className="flex-1" />

      {/* Bottom Row: Thumb-Reach Utility Controls when enabled during active flight */}
      {placeUtilitiesAtBottom && (
        <div className="flex items-end justify-between gap-3">
          <span className="text-[11px] font-medium text-white/75 drop-shadow-[0_2px_4px_rgba(15,23,42,0.8)]">
            Tap anywhere to flap
          </span>
          {utilityButtons}
        </div>
      )}
    </div>
  );
};
