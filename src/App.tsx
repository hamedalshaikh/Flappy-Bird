import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/GameModals';
import { HangarDock } from './components/HangarDock';
import { TitleOverlay } from './components/TitleOverlay';
import { soundEngine } from './game/audio';
import { FlappyEngine } from './game/FlappyEngine';
import {
  BIRD_SKINS,
  getSkinById,
  loadProfile,
  saveProfile,
  type BirdSkinId,
  type HudSnapshot,
  type PlayerProfile,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FlappyEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [previewSkin, setPreviewSkin] = useState<BirdSkinId>(profile.selectedSkin);
  const [returnToGameOver, setReturnToGameOver] = useState(false);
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

  // Sync mute state on initial load and updates
  useEffect(() => {
    soundEngine.setMuted(profile.muted);
  }, [profile.muted]);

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
    setReturnToGameOver(false);
    engineRef.current?.startNewRun();
  }, []);

  const handleToggleCamera = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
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
      engine.setPhase('PAUSED');
    } else if (phase === 'PAUSED') {
      soundEngine.playClick();
      engine.setPhase('PLAYING');
    }
  }, []);

  const handleOpenHangar = useCallback((fromGameOver = false) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setReturnToGameOver(fromGameOver);
    setPreviewSkin(profileRef.current.selectedSkin);
    engineRef.current?.setSkin(profileRef.current.selectedSkin);
    engineRef.current?.setPhase('HANGAR');
  }, []);

  const handleCloseHangar = useCallback(() => {
    soundEngine.playClick();
    engineRef.current?.setSkin(profileRef.current.selectedSkin);
    engineRef.current?.setPhase(returnToGameOver ? 'GAME_OVER' : 'TITLE');
  }, [returnToGameOver]);

  const handleSelectPreview = useCallback((id: BirdSkinId) => {
    soundEngine.playClick();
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
        const updated = { ...prev, selectedSkin: id };
        saveProfile(updated);
        engineRef.current?.setSkin(id);
        return updated;
      }
      if (prev.coins < skinDef.cost) return prev;
      soundEngine.playUnlock();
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
    setReturnToGameOver(false);
    engineRef.current?.setPhase('TITLE');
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
        if (phase === 'PLAYING' || phase === 'READY' || phase === 'PAUSED') {
          e.preventDefault();
          handlePause();
        } else if (phase === 'HANGAR') {
          e.preventDefault();
          handleCloseHangar();
        }
        return;
      }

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
  }, [handleCloseHangar, handlePause, handleStartFlight, handleToggleCamera, handleToggleMute]);

  const handleViewportPointerDown = () => {
    const phase = engineRef.current?.getPhase();
    if (phase === 'READY' || phase === 'PLAYING') {
      engineRef.current?.triggerFlap();
    }
  };

  const activeSkin = getSkinById(profile.selectedSkin);

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-sky-950 select-none"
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
      {hud.phase === 'PAUSED' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.setPhase('PLAYING')}
          onRestart={handleStartFlight}
          onToggleCamera={handleToggleCamera}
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
    </div>
  );
}
