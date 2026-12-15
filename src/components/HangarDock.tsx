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
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <div className="pointer-events-auto flex items-center justify-between gap-4">
        <div className="rounded-xl bg-slate-950/85 border border-white/15 px-4 py-2.5 shadow-lg">
          <h2 className="font-display text-base sm:text-lg font-bold text-white">Bird Hangar</h2>
          <p className="text-xs text-slate-300">Unlock &amp; equip sky fliers with Sky Coins</p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-950/85 border border-white/15 px-3.5 py-2.5 shadow-lg">
            <CoinGlyph className="w-4 h-4 shrink-0" />
            <span className="font-mono-num text-sm font-bold text-amber-300">{coins}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Hangar"
            className="flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-white/15 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Done</span>
          </button>
        </div>
      </div>

      {/* Bottom Dock */}
      <div className="pointer-events-auto mx-auto w-full max-w-[820px] rounded-2xl bg-slate-950/90 border border-white/15 p-3 sm:p-4 shadow-2xl">
        {/* Selected Skin Details & Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                style={{ backgroundColor: activeDef.bodyColor }}
              />
              <h3 className="font-display text-base sm:text-lg font-bold text-white">
                {activeDef.name}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-300">{activeDef.tagline}</p>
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
                <Check className="w-4 h-4" />
                <span>Equipped</span>
              </>
            ) : isUnlocked ? (
              <span>Equip Flier</span>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span>Unlock · {activeDef.cost} Coins</span>
              </>
            )}
          </button>
        </div>

        {/* 5 Bird Skin Selector Strip */}
        <div className="mt-3 grid grid-cols-5 gap-2">
          {BIRD_SKINS.map((skin) => {
            const owned = unlockedSkins.includes(skin.id);
            const equipped = selectedSkin === skin.id;
            const focused = previewSkin === skin.id;

            return (
              <button
                key={skin.id}
                type="button"
                onClick={() => onSelectPreview(skin.id)}
                className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all cursor-pointer min-h-[68px] justify-center ${
                  focused
                    ? 'bg-slate-800 border-amber-400 shadow-md'
                    : 'bg-slate-900/80 hover:bg-slate-800/80 border-white/10'
                }`}
              >
                <div className="relative flex items-center justify-center w-8 h-8 rounded-full border border-white/25" style={{ backgroundColor: skin.bodyColor }}>
                  <span
                    className="w-3.5 h-3.5 rounded-full"
                    style={{ backgroundColor: skin.accentColor }}
                  />
                </div>
                <span className="text-[11px] font-semibold text-white truncate max-w-full">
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
