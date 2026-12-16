import { useCallback, useEffect, useRef, useState } from 'react';
import { ComfortModal } from './components/ComfortModal';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/GameModals';
import { HangarDock } from './components/HangarDock';
import { TitleOverlay } from './components/TitleOverlay';
import { soundEngine } from './game/audio';
import { FlappyEngine } from './game/FlappyEngine';
import { haptics } from './game/haptics';
import {
  BIRD_SKINS,
  getSkinById,
  loadProfile,
  saveProfile,
  type BirdSkinId,
  type HudSnapshot,
  type PlayerProfile,
  type QualityMode,
  type ThumbLayout,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FlappyEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [previewSkin, setPreviewSkin] = useState<BirdSkinId>(profile.selectedSkin);
  const [returnToGameOver, setReturnToGameOver] = useState(false);
  const [comfortOpen, setComfortOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'TITLE',
    score: 0,
    runCoins: 0,
    dayStageName: 'Morning Sun',
    cameraMode: profile.cameraMode,
    isNewBest: false,
    medal: 'none',
    powerUps: {
      hasShield: false,
      magnetRemaining: 0,
      magnetDuration: 9,
      slowMoRemaining: 0,
      slowMoDuration: 6.5,
    },
  });

  // Sync audio & haptics preferences
  useEffect(() => {
    soundEngine.setMuted(profile.muted);
  }, [profile.muted]);

  useEffect(() => {
    haptics.setEnabled(profile.hapticsEnabled);
  }, [profile.hapticsEnabled]);

  // Mount isolated Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initial = profileRef.current;
    const engine = new FlappyEngine(
      container,
      initial.selectedSkin,
      initial.cameraMode,
      initial.bestScore,
      initial.qualityMode,
      initial.reducedMotion,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onCoinCollected: () => {
          setProfile((prev) => {
            const next = { ...prev, coins: prev.coins + 1 };
            saveProfile(next);
            return next;
          });
        },
        onRunEnd: (score, _runCoins, isNewBest) => {
          if (isNewBest) {
            setProfile((prev) => {
              const next = {
                ...prev,
                bestScore: Math.max(prev.bestScore, score),
              };
              saveProfile(next);
              return next;
            });
          }
        },
        onContextLost: (lost) => {
          setContextLost(lost);
        },
      },
    );

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartFlight = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    haptics.click();
    setComfortOpen(false);
    setReturnToGameOver(false);
    engineRef.current?.startNewRun();
  }, []);

  const handleToggleCamera = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    haptics.click();
    const engine = engineRef.current;
    if (!engine) return;
    const nextMode = engine.toggleCameraMode();
    setProfile((prev) => {
      const updated = { ...prev, cameraMode: nextMode };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    haptics.click();
    setProfile((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) {
        soundEngine.unlock();
        soundEngine.playClick();
      }
      const updated = { ...prev, muted: nextMuted };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const handlePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const phase = engine.getPhase();
    if (phase === 'PLAYING' || phase === 'READY') {
      soundEngine.playClick();
      haptics.click();
      engine.setPhase('PAUSED');
    } else if (phase === 'PAUSED') {
      soundEngine.playClick();
      haptics.click();
      setComfortOpen(false);
      engine.setPhase('PLAYING');
    }
  }, []);

  const handleOpenHangar = useCallback((fromGameOver = false) => {
    soundEngine.unlock();
    soundEngine.playClick();
    haptics.click();
    setComfortOpen(false);
    setReturnToGameOver(fromGameOver);
    setPreviewSkin(profileRef.current.selectedSkin);
    engineRef.current?.setSkin(profileRef.current.selectedSkin);
    engineRef.current?.setPhase('HANGAR');
  }, []);

  const handleCloseHangar = useCallback(() => {
    soundEngine.playClick();
    haptics.click();
    engineRef.current?.setSkin(profileRef.current.selectedSkin);
    engineRef.current?.setPhase(returnToGameOver ? 'GAME_OVER' : 'TITLE');
  }, [returnToGameOver]);

  const handleSelectPreview = useCallback((id: BirdSkinId) => {
    soundEngine.playClick();
    haptics.click();
    setPreviewSkin(id);
    engineRef.current?.setSkin(id);
  }, []);

  const handleUnlockOrEquip = useCallback((id: BirdSkinId) => {
    const skinDef = BIRD_SKINS.find((s) => s.id === id);
    if (!skinDef) return;

    setProfile((prev) => {
      const alreadyUnlocked = prev.unlockedSkins.includes(id);
      if (alreadyUnlocked) {
        soundEngine.playClick();
        haptics.click();
        const updated = { ...prev, selectedSkin: id };
        saveProfile(updated);
        engineRef.current?.setSkin(id);
        return updated;
      }
      if (prev.coins < skinDef.cost) return prev;
      soundEngine.playUnlock();
      haptics.powerUp();
      const updated: PlayerProfile = {
        ...prev,
        coins: prev.coins - skinDef.cost,
        unlockedSkins: [...prev.unlockedSkins, id],
        selectedSkin: id,
      };
      saveProfile(updated);
      engineRef.current?.setSkin(id);
      return updated;
    });
  }, []);

  const handleExitToTitle = useCallback(() => {
    soundEngine.playClick();
    haptics.click();
    setComfortOpen(false);
    setReturnToGameOver(false);
    engineRef.current?.setPhase('TITLE');
  }, []);

  const handleChangeQuality = useCallback((mode: QualityMode) => {
    soundEngine.playClick();
    haptics.click();
    engineRef.current?.setQualityMode(mode);
    setProfile((prev) => {
      const updated = { ...prev, qualityMode: mode };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const handleToggleReducedMotion = useCallback(() => {
    soundEngine.playClick();
    haptics.click();
    setProfile((prev) => {
      const next = !prev.reducedMotion;
      engineRef.current?.setReducedMotion(next);
      const updated = { ...prev, reducedMotion: next };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const handleToggleHaptics = useCallback(() => {
    soundEngine.playClick();
    setProfile((prev) => {
      const next = !prev.hapticsEnabled;
      haptics.setEnabled(next);
      if (next) haptics.click();
      const updated = { ...prev, hapticsEnabled: next };
      saveProfile(updated);
      return updated;
    });
  }, []);

  const handleChangeThumbLayout = useCallback((layout: ThumbLayout) => {
    soundEngine.playClick();
    haptics.click();
    setProfile((prev) => {
      const updated = { ...prev, thumbLayout: layout };
      saveProfile(updated);
      return updated;
    });
  }, []);

  // Keyboard controls + blur safety
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.code;
      const phase = engineRef.current?.getPhase() ?? 'TITLE';

      if (key === 'KeyC') {
        e.preventDefault();
        handleToggleCamera();
        return;
      }
      if (key === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }
      if (key === 'KeyP' || key === 'Escape') {
        if (comfortOpen) {
          e.preventDefault();
          setComfortOpen(false);
          return;
        }
        if (phase === 'PLAYING' || phase === 'READY' || phase === 'PAUSED') {
          e.preventDefault();
          handlePause();
        } else if (phase === 'HANGAR') {
          e.preventDefault();
          handleCloseHangar();
        }
        return;
      }

      if (comfortOpen) return;

      if (key === 'Space' || key === 'ArrowUp' || key === 'KeyW' || key === 'Enter') {
        e.preventDefault();
        if (phase === 'READY' || phase === 'PLAYING') {
          engineRef.current?.triggerFlap();
        } else if (phase === 'TITLE' && (key === 'Space' || key === 'Enter')) {
          handleStartFlight();
        } else if (phase === 'GAME_OVER' && (key === 'Space' || key === 'Enter')) {
          handleStartFlight();
        }
      }
    };

    const onWindowBlur = () => {
      const phase = engineRef.current?.getPhase();
      if (phase === 'PLAYING') {
        engineRef.current?.setPhase('PAUSED');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [
    comfortOpen,
    handleCloseHangar,
    handlePause,
    handleStartFlight,
    handleToggleCamera,
    handleToggleMute,
  ]);

  const handleViewportPointerDown = () => {
    if (comfortOpen) return;
    const phase = engineRef.current?.getPhase();
    if (phase === 'READY' || phase === 'PLAYING') {
      engineRef.current?.triggerFlap();
    }
  };

  const activeSkin = getSkinById(profile.selectedSkin);
  const isFlightActive = hud.phase === 'READY' || hud.phase === 'PLAYING';

  return (
    <div
      className={`relative w-screen h-[100dvh] overflow-hidden bg-sky-950 select-none ${
        isFlightActive ? 'touch-none' : 'touch-manipulation'
      }`}
      onPointerDown={handleViewportPointerDown}
    >
      {/* Isolated WebGL Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Context Lost Recovery Banner */}
      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-6">
          <div className="max-w-sm rounded-2xl bg-slate-900 border border-white/15 p-6 text-center">
            <h2 className="font-display text-xl font-bold text-white">Graphics Context Paused</h2>
            <p className="mt-2 text-xs text-slate-300">
              Your device temporarily reclaimed WebGL memory. Restoring the 3D scene automatically.
            </p>
          </div>
        </div>
      )}

      {/* Persistent World-Matched HUD */}
      <GameHud
        hud={hud}
        totalCoins={profile.coins}
        bestScore={profile.bestScore}
        muted={profile.muted}
        thumbLayout={profile.thumbLayout}
        onToggleCamera={handleToggleCamera}
        onToggleMute={handleToggleMute}
        onPause={handlePause}
      />

      {/* Title Screen Overlay */}
      {hud.phase === 'TITLE' && (
        <TitleOverlay
          bestScore={profile.bestScore}
          totalCoins={profile.coins}
          activeSkin={activeSkin}
          cameraMode={hud.cameraMode}
          onStart={handleStartFlight}
          onOpenHangar={() => handleOpenHangar(false)}
          onToggleCamera={handleToggleCamera}
          onOpenComfort={() => {
            soundEngine.playClick();
            haptics.click();
            setComfortOpen(true);
          }}
        />
      )}

      {/* Bird Hangar Dock */}
      {hud.phase === 'HANGAR' && (
        <HangarDock
          coins={profile.coins}
          unlockedSkins={profile.unlockedSkins}
          selectedSkin={profile.selectedSkin}
          previewSkin={previewSkin}
          onSelectPreview={handleSelectPreview}
          onUnlockOrEquip={handleUnlockOrEquip}
          onClose={handleCloseHangar}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'PAUSED' && !comfortOpen && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.setPhase('PLAYING')}
          onRestart={handleStartFlight}
          onToggleCamera={handleToggleCamera}
          onOpenComfort={() => {
            soundEngine.playClick();
            haptics.click();
            setComfortOpen(true);
          }}
          onExitTitle={handleExitToTitle}
        />
      )}

      {/* Game Over Summary Modal */}
      {hud.phase === 'GAME_OVER' && (
        <GameOverModal
          hud={hud}
          bestScore={profile.bestScore}
          totalCoins={profile.coins}
          onRestart={handleStartFlight}
          onOpenHangar={() => handleOpenHangar(true)}
          onExitTitle={handleExitToTitle}
        />
      )}

      {/* Comfort & Display Settings Modal */}
      {comfortOpen && (
        <ComfortModal
          qualityMode={profile.qualityMode}
          reducedMotion={profile.reducedMotion}
          hapticsEnabled={profile.hapticsEnabled}
          thumbLayout={profile.thumbLayout}
          onChangeQuality={handleChangeQuality}
          onToggleReducedMotion={handleToggleReducedMotion}
          onToggleHaptics={handleToggleHaptics}
          onChangeThumbLayout={handleChangeThumbLayout}
          onClose={() => {
            soundEngine.playClick();
            haptics.click();
            setComfortOpen(false);
          }}
        />
      )}
    </div>
  );
}
