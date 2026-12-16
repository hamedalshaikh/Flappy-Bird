import React, { useState } from 'react';
import { Camera, ChevronDown, ChevronUp, Feather, Play, SlidersHorizontal } from 'lucide-react';
import type { BirdSkinDef, CameraMode } from '../game/types';

interface TitleOverlayProps {
  bestScore: number;
  totalCoins: number;
  activeSkin: BirdSkinDef;
  cameraMode: CameraMode;
  onStart: () => void;
  onOpenHangar: () => void;
  onToggleCamera: () => void;
  onOpenComfort: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestScore,
  totalCoins,
  activeSkin,
  cameraMode,
  onStart,
  onOpenHangar,
  onToggleCamera,
  onOpenComfort,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between safe-area-shell">
      {/* Upper Sky Zone: Bespoke SVG Lockup + Metadata */}
      <div className="mt-12 sm:mt-8 max-h-[38vh] flex flex-col items-center text-center">
        <svg
          viewBox="0 0 560 112"
          className="w-full max-w-[340px] sm:max-w-[440px] h-auto drop-shadow-[0_6px_18px_rgba(12,24,48,0.45)]"
          role="img"
          aria-label="Skyward Flap 3D"
        >
          <defs>
            <linearGradient id="skyTitleGold" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="48%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id="skyTitleWing" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#E0F2FE" />
            </linearGradient>
          </defs>
          <path
            d="M36 52 C72 28, 110 26, 134 40 C102 44, 72 52, 46 66 Z"
            fill="url(#skyTitleWing)"
            opacity="0.92"
          />
          <path
            d="M524 52 C488 28, 450 26, 426 40 C458 44, 488 52, 514 66 Z"
            fill="url(#skyTitleWing)"
            opacity="0.92"
          />
          <text
            x="280"
            y="58"
            textAnchor="middle"
            fill="#FFFFFF"
            stroke="#0F172A"
            strokeWidth="8"
            paintOrder="stroke"
            fontFamily="Outfit, sans-serif"
            fontWeight="800"
            fontSize="44"
            letterSpacing="1.5"
          >
            SKYWARD FLAP
          </text>
          <text
            x="280"
            y="96"
            textAnchor="middle"
            fill="url(#skyTitleGold)"
            stroke="#0F172A"
            strokeWidth="6"
            paintOrder="stroke"
            fontFamily="Outfit, sans-serif"
            fontWeight="800"
            fontSize="26"
            letterSpacing="5"
          >
            3D KINGDOM
          </text>
        </svg>

        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs sm:text-sm font-semibold text-white drop-shadow-[0_2px_6px_rgba(15,23,42,0.8)]">
          <span>Flier: {activeSkin.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">Best {bestScore}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">{totalCoins} Coins</span>
        </div>
      </div>

      {/* Center remains open so the live 3D bird & floating islands shine */}
      <div className="flex-1" />

      {/* Lower Action + Collapsible Dock */}
      <div className="flex flex-col items-center gap-2.5 sm:gap-3">
        <div className="pointer-events-auto flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onStart}
            className="flex items-center justify-center gap-2.5 min-h-[50px] sm:min-h-[54px] px-8 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 font-display text-base sm:text-lg font-extrabold tracking-wide shadow-[0_10px_28px_rgba(245,158,11,0.45)] border-2 border-amber-200 transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <Play className="w-5 h-5 fill-slate-950 shrink-0" />
            <span>Start Flight</span>
          </button>

          <p className="text-[11px] sm:text-xs font-medium text-white/90 drop-shadow-[0_2px_6px_rgba(15,23,42,0.9)] text-center">
            Tap or Space to Flap · C Camera · P Pause
          </p>
        </div>

        {/* Collapsible Bottom Dock */}
        <div className="pointer-events-auto flex flex-col items-center max-w-full">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="flex items-center gap-1.5 min-h-[32px] px-3 py-1 rounded-t-lg bg-slate-950/85 border border-b-0 border-white/15 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Show Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Hide Controls</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-2xl bg-slate-950/88 border border-white/15 p-1.5 sm:p-2 shadow-2xl">
              <button
                type="button"
                onClick={onOpenHangar}
                className="flex items-center gap-1.5 sm:gap-2 min-h-[44px] px-3 sm:px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Feather className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Hangar</span>
              </button>

              <button
                type="button"
                onClick={onToggleCamera}
                className="flex items-center gap-1.5 sm:gap-2 min-h-[44px] px-3 sm:px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-4 h-4 text-sky-400 shrink-0" />
                <span>{cameraMode === 'chase' ? '3D Chase' : 'Side View'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenComfort}
                className="flex items-center gap-1.5 sm:gap-2 min-h-[44px] px-3 sm:px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Comfort</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
