export type GamePhase = 'TITLE' | 'READY' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'HANGAR';

export type CameraMode = 'side' | 'chase';

export type PowerUpType = 'shield' | 'magnet' | 'slowmo';

export type BirdSkinId = 'wren' | 'jay' | 'cardinal' | 'kingfisher' | 'owl';

export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';

export type QualityMode = 'auto' | 'high' | 'eco';

export type ThumbLayout = 'top' | 'bottom';

export interface BirdSkinDef {
  id: BirdSkinId;
  name: string;
  tagline: string;
  cost: number;
  bodyColor: string;
  bellyColor: string;
  wingColor: string;
  beakColor: string;
  accentColor: string;
  trailColor: string;
  crestStyle: 'tuft' | 'swept' | 'crown' | 'visor' | 'horns';
  metalness: number;
  roughness: number;
}

export const BIRD_SKINS: BirdSkinDef[] = [
  {
    id: 'wren',
    name: 'Sunlit Wren',
    tagline: 'Nimble golden flier of the morning updrafts',
    cost: 0,
    bodyColor: '#F59E0B',
    bellyColor: '#FEF3C7',
    wingColor: '#D97706',
    beakColor: '#EA580C',
    accentColor: '#FDE68A',
    trailColor: '#FCD34D',
    crestStyle: 'tuft',
    metalness: 0.08,
    roughness: 0.42,
  },
  {
    id: 'jay',
    name: 'Azure Jay',
    tagline: 'Aerodynamic crest built for crisp sky dives',
    cost: 15,
    bodyColor: '#0EA5E9',
    bellyColor: '#F0F9FF',
    wingColor: '#0369A1',
    beakColor: '#334155',
    accentColor: '#38BDF8',
    trailColor: '#7DD3FC',
    crestStyle: 'swept',
    metalness: 0.14,
    roughness: 0.34,
  },
  {
    id: 'cardinal',
    name: 'Crimson Baron',
    tagline: 'Aviator goggles and scarlet tail plumage',
    cost: 35,
    bodyColor: '#EF4444',
    bellyColor: '#FEE2E2',
    wingColor: '#B91C1C',
    beakColor: '#F59E0B',
    accentColor: '#FBBF24',
    trailColor: '#FCA5A5',
    crestStyle: 'visor',
    metalness: 0.22,
    roughness: 0.3,
  },
  {
    id: 'kingfisher',
    name: 'Emerald Sovereign',
    tagline: 'Iridescent teal feathers with gilded crown',
    cost: 60,
    bodyColor: '#10B981',
    bellyColor: '#ECFDF5',
    wingColor: '#047857',
    beakColor: '#F97316',
    accentColor: '#FACC15',
    trailColor: '#6EE7B7',
    crestStyle: 'crown',
    metalness: 0.35,
    roughness: 0.25,
  },
  {
    id: 'owl',
    name: 'Starlight Owl',
    tagline: 'Luminous midnight guardian of the high spires',
    cost: 100,
    bodyColor: '#4F46E5',
    bellyColor: '#E0E7FF',
    wingColor: '#312E81',
    beakColor: '#FBBF24',
    accentColor: '#A5B4FC',
    trailColor: '#C7D2FE',
    crestStyle: 'horns',
    metalness: 0.42,
    roughness: 0.22,
  },
];

export interface ActivePowerUps {
  hasShield: boolean;
  magnetRemaining: number;
  magnetDuration: number;
  slowMoRemaining: number;
  slowMoDuration: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  runCoins: number;
  dayStageName: string;
  cameraMode: CameraMode;
  powerUps: ActivePowerUps;
  isNewBest: boolean;
  medal: MedalTier;
}

export interface PlayerProfile {
  bestScore: number;
  coins: number;
  unlockedSkins: BirdSkinId[];
  selectedSkin: BirdSkinId;
  cameraMode: CameraMode;
  muted: boolean;
  qualityMode: QualityMode;
  reducedMotion: boolean;
  hapticsEnabled: boolean;
  thumbLayout: ThumbLayout;
}

const STORAGE_KEY = 'skyward_flap_3d_profile_v1';

export function detectPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarse || navigator.maxTouchPoints > 0;
}

export function resolveQualityTier(mode: QualityMode, isSoftwareGl: boolean): 'high' | 'eco' {
  if (mode === 'high') return 'high';
  if (mode === 'eco' || isSoftwareGl) return 'eco';

  if (typeof navigator !== 'undefined') {
    const cores = navigator.hardwareConcurrency ?? 8;
    const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8;
    if (cores <= 4 || mem <= 4) return 'eco';
  }
  return 'high';
}

export function getDefaultProfile(): PlayerProfile {
  return {
    bestScore: 0,
    coins: 0,
    unlockedSkins: ['wren'],
    selectedSkin: 'wren',
    cameraMode: 'side',
    muted: false,
    qualityMode: 'auto',
    reducedMotion: detectPrefersReducedMotion(),
    hapticsEnabled: true,
    thumbLayout: detectTouchDevice() ? 'bottom' : 'top',
  };
}

export function loadProfile(): PlayerProfile {
  const defaults = getDefaultProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const validSkinIds = new Set(BIRD_SKINS.map((s) => s.id));
    const unlocked: BirdSkinId[] = Array.isArray(parsed.unlockedSkins)
      ? parsed.unlockedSkins.filter((id): id is BirdSkinId => validSkinIds.has(id))
      : ['wren'];
    if (!unlocked.includes('wren')) unlocked.unshift('wren');
    const selected: BirdSkinId =
      parsed.selectedSkin && unlocked.includes(parsed.selectedSkin)
        ? parsed.selectedSkin
        : 'wren';
    const qualityMode: QualityMode =
      parsed.qualityMode === 'high' || parsed.qualityMode === 'eco' ? parsed.qualityMode : 'auto';
    const thumbLayout: ThumbLayout =
      parsed.thumbLayout === 'top' || parsed.thumbLayout === 'bottom'
        ? parsed.thumbLayout
        : defaults.thumbLayout;

    return {
      bestScore:
        typeof parsed.bestScore === 'number' && parsed.bestScore >= 0
          ? Math.floor(parsed.bestScore)
          : 0,
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : 0,
      unlockedSkins: unlocked,
      selectedSkin: selected,
      cameraMode: parsed.cameraMode === 'chase' ? 'chase' : 'side',
      muted: Boolean(parsed.muted),
      qualityMode,
      reducedMotion:
        typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : defaults.reducedMotion,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : defaults.hapticsEnabled,
      thumbLayout,
    };
  } catch {
    return defaults;
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getMedalForScore(score: number): MedalTier {
  if (score >= 40) return 'platinum';
  if (score >= 25) return 'gold';
  if (score >= 12) return 'silver';
  if (score >= 5) return 'bronze';
  return 'none';
}

export function getSkinById(id: BirdSkinId): BirdSkinDef {
  return BIRD_SKINS.find((s) => s.id === id) ?? BIRD_SKINS[0];
}
