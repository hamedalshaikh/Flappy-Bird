import React from 'react';
import { Gauge, Hand, Smartphone, Sparkles, X } from 'lucide-react';
import { haptics } from '../game/haptics';
import type { QualityMode, ThumbLayout } from '../game/types';

interface ComfortModalProps {
  qualityMode: QualityMode;
  reducedMotion: boolean;
  hapticsEnabled: boolean;
  thumbLayout: ThumbLayout;
  onChangeQuality: (mode: QualityMode) => void;
  onToggleReducedMotion: () => void;
  onToggleHaptics: () => void;
  onChangeThumbLayout: (layout: ThumbLayout) => void;
  onClose: () => void;
}

export const ComfortModal: React.FC<ComfortModalProps> = ({
  qualityMode,
  reducedMotion,
  hapticsEnabled,
  thumbLayout,
  onChangeQuality,
  onToggleReducedMotion,
  onToggleHaptics,
  onChangeThumbLayout,
  onClose,
}) => {
  const hapticsSupported = haptics.isSupported();

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4 safe-area-shell"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-slate-900 border border-white/15 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <h2 className="font-display text-xl font-extrabold text-white">Comfort &amp; Display</h2>
            <p className="text-xs text-slate-300">Tune ergonomics, motion, and device performance</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Comfort Settings"
            className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-white cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-4">
          {/* Graphics Quality */}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 mb-2">
              <Gauge className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Graphics Quality</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-950 p-1 border border-white/10">
              {(['auto', 'high', 'eco'] as QualityMode[]).map((mode) => {
                const active = qualityMode === mode;
                const label = mode === 'auto' ? 'Auto' : mode === 'high' ? 'High' : 'Eco';
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeQuality(mode)}
                    className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400 text-slate-950 font-bold'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Eco reduces shadow overhead and resolution cap for cool battery life on phones.
            </p>
          </div>

          {/* Thumb Utility Controls Placement */}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 mb-2">
              <Hand className="w-4 h-4 text-amber-400 shrink-0" />
              <span>In-Flight Control Buttons</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950 p-1 border border-white/10">
              <button
                type="button"
                onClick={() => onChangeThumbLayout('bottom')}
                className={`min-h-[44px] px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  thumbLayout === 'bottom'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                Bottom Thumb Reach
              </button>
              <button
                type="button"
                onClick={() => onChangeThumbLayout('top')}
                className={`min-h-[44px] px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  thumbLayout === 'top'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                Top-Right Corner
              </button>
            </div>
          </div>

          {/* Haptic Feedback */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <Smartphone className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-white">Haptic Feedback</div>
                <div className="text-[11px] text-slate-400">
                  {hapticsSupported
                    ? 'Subtle vibration pulses on flaps and pickups'
                    : 'Supported on mobile browsers with vibration'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleHaptics}
              aria-pressed={hapticsEnabled}
              className={`min-w-[64px] min-h-[44px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                hapticsEnabled
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 border border-white/10'
              }`}
            >
              {hapticsEnabled ? 'On' : 'Off'}
            </button>
          </div>

          {/* Reduced Motion */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <Sparkles className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-white">Reduced Motion</div>
                <div className="text-[11px] text-slate-400">
                  Disables screen shake, hitstop jolts, and camera sway
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleReducedMotion}
              aria-pressed={reducedMotion}
              className={`min-w-[64px] min-h-[44px] px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                reducedMotion
                  ? 'bg-violet-400 text-slate-950'
                  : 'bg-slate-800 text-slate-300 border border-white/10'
              }`}
            >
              {reducedMotion ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[48px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display text-sm font-extrabold cursor-pointer transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
};
