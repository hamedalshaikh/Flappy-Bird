import React from 'react';
import { Check, Lock, X } from 'lucide-react';
import { BIRD_SKINS, type BirdSkinId } from '../game/types';
import { CoinGlyph } from './GameHud';

interface HangarDockProps {
  coins: number;
  unlockedSkins: BirdSkinId[];
  selectedSkin: BirdSkinId;
  previewSkin: BirdSkinId;
  onSelectPreview: (id: BirdSkinId) => void;
  onUnlockOrEquip: (id: BirdSkinId) => void;
  onClose: () => void;
}

export const HangarDock: React.FC<HangarDockProps> = ({
  coins,
  unlockedSkins,
  selectedSkin,
  previewSkin,
  onSelectPreview,
  onUnlockOrEquip,
  onClose,
}) => {
  const activeDef = BIRD_SKINS.find((s) => s.id === previewSkin) ?? BIRD_SKINS[0];
  const isUnlocked = unlockedSkins.includes(activeDef.id);
  const isEquipped = selectedSkin === activeDef.id;
  const canAfford = coins >= activeDef.cost;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between safe-area-shell">
      {/* Top Bar */}
      <div className="pointer-events-auto flex items-center justify-between gap-3">
        <div className="rounded-xl bg-slate-950/85 border border-white/15 px-3.5 py-2 shadow-lg min-w-0">
          <h2 className="font-display text-sm sm:text-lg font-bold text-white truncate">
            Bird Hangar
          </h2>
          <p className="hidden sm:block text-xs text-slate-300">
            Unlock &amp; equip sky fliers with Sky Coins
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-h-[44px] rounded-xl bg-slate-950/85 border border-white/15 px-3 py-2 shadow-lg">
            <CoinGlyph className="w-4 h-4 shrink-0" />
            <span className="font-mono-num text-xs sm:text-sm font-bold text-amber-300">{coins}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Hangar"
            className="flex items-center gap-1.5 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-white/15 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4 shrink-0" />
            <span>Done</span>
          </button>
        </div>
      </div>

      {/* Bottom Dock */}
      <div className="pointer-events-auto mx-auto w-full max-w-[820px] max-h-[54dvh] overflow-y-auto rounded-2xl bg-slate-950/92 border border-white/15 p-3 sm:p-4 shadow-2xl">
        {/* Selected Skin Details & Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-white/10">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                style={{ backgroundColor: activeDef.bodyColor }}
              />
              <h3 className="font-display text-sm sm:text-lg font-bold text-white truncate">
                {activeDef.name}
              </h3>
            </div>
            <p className="mt-0.5 text-[11px] sm:text-xs text-slate-300 line-clamp-1">
              {activeDef.tagline}
            </p>
          </div>

          <button
            type="button"
            disabled={!isUnlocked && !canAfford}
            onClick={() => onUnlockOrEquip(activeDef.id)}
            className={`flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isEquipped
                ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 cursor-default'
                : isUnlocked
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  : canAfford
                    ? 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                    : 'bg-slate-800 text-slate-400 border border-white/10 cursor-not-allowed'
            }`}
          >
            {isEquipped ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>Equipped</span>
              </>
            ) : isUnlocked ? (
              <span>Equip Flier</span>
            ) : (
              <>
                <Lock className="w-4 h-4 shrink-0" />
                <span>Unlock · {activeDef.cost} Coins</span>
              </>
            )}
          </button>
        </div>

        {/* 5 Bird Skin Selector Strip */}
        <div className="mt-2.5 grid grid-cols-5 gap-1.5 sm:gap-2">
          {BIRD_SKINS.map((skin) => {
            const owned = unlockedSkins.includes(skin.id);
            const equipped = selectedSkin === skin.id;
            const focused = previewSkin === skin.id;

            return (
              <button
                key={skin.id}
                type="button"
                onClick={() => onSelectPreview(skin.id)}
                className={`flex flex-col items-center gap-1 p-1.5 sm:p-2 rounded-xl border transition-all cursor-pointer min-h-[64px] justify-center ${
                  focused
                    ? 'bg-slate-800 border-amber-400 shadow-md'
                    : 'bg-slate-900/80 hover:bg-slate-800/80 border-white/10'
                }`}
              >
                <div
                  className="relative flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-white/25 shrink-0"
                  style={{ backgroundColor: skin.bodyColor }}
                >
                  <span
                    className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full"
                    style={{ backgroundColor: skin.accentColor }}
                  />
                </div>
                <span className="text-[10px] sm:text-[11px] font-semibold text-white truncate max-w-full">
                  {skin.name.split(' ')[0]}
                </span>
                <span className="font-mono-num text-[10px] font-semibold text-slate-300">
                  {equipped ? 'Active' : owned ? 'Owned' : `${skin.cost}c`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
