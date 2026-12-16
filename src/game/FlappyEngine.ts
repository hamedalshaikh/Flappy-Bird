import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { createBirdRig, type BirdRig } from './birdBuilder';
import { haptics } from './haptics';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  getMedalForScore,
  getSkinById,
  resolveQualityTier,
  type BirdSkinId,
  type CameraMode,
  type GamePhase,
  type HudSnapshot,
  type PowerUpType,
  type QualityMode,
} from './types';
import { createWorldObjects, type PipePair, type WorldObjects } from './worldBuilder';

const GRAVITY = -26.5;
const FLAP_VELOCITY = 9.85;
const MAX_FALL_SPEED = -15.5;
const PIPE_SPACING = 9.6;
const BIRD_RADIUS = 0.37;
const PIPE_HIT_RADIUS = 1.06;
const FLOOR_Y = -7.65;
const CEILING_Y = 8.4;

const MAGNET_DURATION = 9.0;
const SLOWMO_DURATION = 6.5;

// Pre-allocated scratch vectors to ensure zero GC inside tick()
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3();

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunEnd: (score: number, runCoins: number, isNewBest: boolean) => void;
  onCoinCollected: (totalRunCoins: number) => void;
  onContextLost: (lost: boolean) => void;
}

export class FlappyEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private pmremEnvTex: THREE.Texture;
  private textures: ProceduralTextureSet;
  private bird: BirdRig;
  private world: WorldObjects;

  private isSoftwareGl: boolean;
  private qualityMode: QualityMode = 'auto';
  private resolvedQuality: 'high' | 'eco' = 'high';
  private reducedMotion = false;
  private resizeObserver: ResizeObserver | null = null;
  private viewportWidth = 1280;
  private viewportHeight = 720;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsedTime = 0;

  // Game State
  private phase: GamePhase = 'TITLE';
  private cameraMode: CameraMode = 'side';
  private skinId: BirdSkinId = 'wren';
  private bestScore = 0;
  private score = 0;
  private runCoins = 0;
  private isNewBest = false;
  private dayStageName = 'Morning Sun';
  private dayCyclePhase = 0.04;

  // Bird Physics
  private birdY = 0.8;
  private birdVy = 0;
  private birdPitch = 0;
  private birdRoll = 0;
  private wingPhase = 0;
  private wingBoost = 0;
  private squashY = 1.0;
  private squashVel = 0;
  private flapBufferTimer = 0;
  private flapCooldown = 0;
  private invulnTimer = 0;

  // Power-ups & Juice
  private hasShield = false;
  private magnetRemaining = 0;
  private slowMoRemaining = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private lastPipeGapY = 0.6;
  private pipeSpawnCounter = 0;

  // Camera Damping State
  private camFov = 46;
  private lastHudPushTime = 0;
  private lastPushedScore = -1;
  private lastPushedCoins = -1;
  private lastPushedPhase: GamePhase | null = null;
  private lastPushedStage = '';
  private lastPushedShield = false;
  private lastPushedCam: CameraMode | null = null;

  constructor(
    container: HTMLElement,
    initialSkin: BirdSkinId,
    initialCamera: CameraMode,
    bestScore: number,
    initialQuality: QualityMode,
    initialReducedMotion: boolean,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.skinId = initialSkin;
    this.cameraMode = initialCamera;
    this.bestScore = bestScore;
    this.qualityMode = initialQuality;
    this.reducedMotion = initialReducedMotion;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.resolvedQuality = resolveQualityTier(this.qualityMode, this.isSoftwareGl);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.computeTargetPixelRatio());
    this.renderer.shadowMap.enabled = this.resolvedQuality === 'high' && !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.viewportWidth = width;
    this.viewportHeight = height;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xcde9ff, 0.0085);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 400);
    this.camera.position.set(2.8, 1.4, 15.5);
    _camCurrentLook.set(2.0, 0.6, 0);
    this.camera.lookAt(_camCurrentLook);

    // Mandatory studio environment reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.pmremEnvTex;
    pmrem.dispose();

    // 3-point sky kingdom lighting (warm key + cool hemisphere fill + rim)
    this.sunLight = new THREE.DirectionalLight(0xfff2d0, 1.9);
    this.sunLight.position.set(14, 24, 12);
    this.sunLight.castShadow = this.resolvedQuality === 'high' && !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 65;
    this.sunLight.shadow.camera.left = -18;
    this.sunLight.shadow.camera.right = 18;
    this.sunLight.shadow.camera.top = 18;
    this.sunLight.shadow.camera.bottom = -18;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0x9bd3ff, 0x54736c, 0.95);
    this.scene.add(this.hemiLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.6);
    rimLight.position.set(-12, 8, -14);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.bird = createBirdRig(this.skinId, this.textures.featherRoughnessMap);
    this.scene.add(this.bird.root);
    this.world = createWorldObjects(this.scene, this.textures);

    this.resetWorldLayout();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
    window.addEventListener('resize', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.pushHud(true);
    this.scheduleNextTick();
  }

  private computeTargetPixelRatio(): number {
    if (this.isSoftwareGl) return 1;
    const rawDpr = window.devicePixelRatio || 1;
    return this.resolvedQuality === 'eco' ? Math.min(rawDpr, 1.25) : Math.min(rawDpr, 2);
  }

  public setQualityMode(mode: QualityMode): void {
    this.qualityMode = mode;
    this.resolvedQuality = resolveQualityTier(mode, this.isSoftwareGl);
    this.renderer.setPixelRatio(this.computeTargetPixelRatio());
    const enableShadows = this.resolvedQuality === 'high' && !this.isSoftwareGl;
    this.renderer.shadowMap.enabled = enableShadows;
    this.sunLight.castShadow = enableShadows;
    this.handleResize();
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.shakeIntensity = 0;
      this.hitstopTimer = 0;
    }
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
    if (this.phase === 'PLAYING') {
      this.setPhase('PAUSED');
    }
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLost(false);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.viewportWidth = w;
    this.viewportHeight = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setBestScore(best: number): void {
    this.bestScore = best;
  }

  public setSkin(skinId: BirdSkinId): void {
    this.skinId = skinId;
    this.bird.applySkin(skinId);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.pushHud(true);
  }

  public toggleCameraMode(): CameraMode {
    const next: CameraMode = this.cameraMode === 'side' ? 'chase' : 'side';
    this.setCameraMode(next);
    return next;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public setPhase(nextPhase: GamePhase): void {
    this.phase = nextPhase;
    if (nextPhase === 'TITLE' || nextPhase === 'HANGAR') {
      this.birdY = 0.8;
      this.birdVy = 0;
      this.birdPitch = 0;
      this.birdRoll = 0;
      this.bird.root.rotation.set(0, 0, 0);
      this.bird.shieldAura.visible = false;
    }
    this.pushHud(true);
  }

  public startNewRun(): void {
    this.resetWorldLayout();
    this.phase = 'READY';
    this.pushHud(true);
  }

  public triggerFlap(): void {
    soundEngine.unlock();
    if (this.phase === 'READY') {
      this.phase = 'PLAYING';
      this.flapBufferTimer = 0.12;
      this.pushHud(true);
      return;
    }
    if (this.phase === 'PLAYING') {
      this.flapBufferTimer = 0.12;
    }
  }

  private resetWorldLayout(): void {
    this.score = 0;
    this.runCoins = 0;
    this.isNewBest = false;
    this.birdY = 0.8;
    this.birdVy = 0;
    this.birdPitch = 0;
    this.birdRoll = 0;
    this.squashY = 1.0;
    this.squashVel = 0;
    this.flapBufferTimer = 0;
    this.flapCooldown = 0;
    this.invulnTimer = 0;
    this.hasShield = false;
    this.magnetRemaining = 0;
    this.slowMoRemaining = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.dayCyclePhase = 0.04;
    this.lastPipeGapY = 0.8;
    this.pipeSpawnCounter = 0;
    this.bird.root.visible = true;
    this.bird.root.rotation.set(0, 0, 0);
    this.bird.shieldAura.visible = false;

    // Deactivate collectibles
    this.world.coins.forEach((c) => {
      c.active = false;
      c.mesh.visible = false;
    });
    this.world.powerUps.forEach((p) => {
      p.active = false;
      p.group.visible = false;
    });

    // Arrange pipes ahead of x=0
    this.world.pipePairs.forEach((pipe, idx) => {
      this.configurePipePair(pipe, 18 + idx * PIPE_SPACING, idx);
    });
  }

  private configurePipePair(pipe: PipePair, xPos: number, indexInRun: number): void {
    const difficulty = Math.min(1, this.score / 40);
    const gapHeight = THREE.MathUtils.lerp(4.85, 3.6, difficulty);
    const maxDelta = 3.0;
    const minY = -2.9;
    const maxY = 4.0;
    const rawTarget = this.lastPipeGapY + (Math.random() * 2 - 1) * maxDelta;
    const gapY = THREE.MathUtils.clamp(rawTarget, minY, maxY);
    this.lastPipeGapY = gapY;

    pipe.x = xPos;
    pipe.baseGapY = gapY;
    pipe.gapY = gapY;
    pipe.gapHeight = gapHeight;
    pipe.passed = false;

    // Introduce subtle moving sky-pipes past score 16
    if (this.score >= 16 && indexInRun % 3 === 0) {
      pipe.bobAmp = 0.75 + Math.min(0.55, (this.score - 16) * 0.02);
      pipe.bobSpeed = 1.25 + Math.random() * 0.5;
    } else {
      pipe.bobAmp = 0;
      pipe.bobSpeed = 0;
    }

    this.applyPipeTransform(pipe);
    this.spawnCollectiblesNearPipe(pipe);
  }

  private applyPipeTransform(pipe: PipePair): void {
    pipe.group.position.set(pipe.x, 0, 0);
    pipe.topGroup.position.y = pipe.gapY + pipe.gapHeight * 0.5;
    pipe.bottomGroup.position.y = pipe.gapY - pipe.gapHeight * 0.5;
  }

  private spawnCollectiblesNearPipe(pipe: PipePair): void {
    this.pipeSpawnCounter++;
    // Spawn 3-coin arc inside or leading into every 2nd pipe
    if (this.pipeSpawnCounter % 2 === 1) {
      const arcStart = pipe.x - 1.5;
      for (let k = 0; k < 3; k++) {
        const coin = this.world.coins.find((c) => !c.active);
        if (!coin) break;
        coin.active = true;
        coin.x = arcStart + k * 1.5;
        coin.baseY = pipe.baseGapY + (k === 1 ? 0.35 : -0.15);
        coin.y = coin.baseY;
        coin.z = 0;
        coin.mesh.position.set(coin.x, coin.y, coin.z);
        coin.mesh.visible = true;
      }
    }

    // Spawn a Power-Up token between pipes every 5 pipes
    if (this.pipeSpawnCounter % 5 === 0) {
      const token = this.world.powerUps.find((p) => !p.active);
      if (token) {
        const types: PowerUpType[] = ['shield', 'magnet', 'slowmo'];
        const chosen = types[(this.pipeSpawnCounter / 5) % types.length | 0];
        token.type = chosen;
        token.active = true;
        token.x = pipe.x + PIPE_SPACING * 0.5;
        token.y = THREE.MathUtils.clamp(pipe.baseGapY + (Math.random() - 0.5) * 1.8, -2.5, 4.2);
        token.shieldMesh.visible = chosen === 'shield';
        token.magnetMesh.visible = chosen === 'magnet';
        token.slowMoMesh.visible = chosen === 'slowmo';
        token.group.position.set(token.x, token.y, 0);
        token.group.visible = true;
      }
    }
  }

  private executeFlap(): void {
    this.birdVy = FLAP_VELOCITY;
    this.flapCooldown = 0.085;
    this.flapBufferTimer = 0;
    this.wingBoost = 1.0;
    this.squashY = this.reducedMotion ? 1.1 : 1.24;
    this.squashVel = this.reducedMotion ? -0.8 : -1.6;
    const skin = getSkinById(this.skinId);
    const particleCount = this.resolvedQuality === 'eco' ? 3 : 5;
    this.world.emitParticles(0, this.birdY - 0.1, 0, skin.trailColor, particleCount, 3.6, -8);
    soundEngine.playFlap();
    haptics.flap();
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = window.requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } catch {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    this.elapsedTime += dt;

    // Hitstop pause on heavy collision
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);
      this.scheduleNextTick();
      return;
    }

    if (this.phase !== 'PAUSED') {
      this.stepSimulation(dt);
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
    this.pushHud(false);
    this.scheduleNextTick();
  }

  private stepSimulation(dt: number): void {
    const time = this.elapsedTime;

    // Dynamic day-night progression
    if (this.phase === 'PLAYING') {
      const targetCycle = 0.04 + this.score / 22;
      this.dayCyclePhase = THREE.MathUtils.damp(this.dayCyclePhase, targetCycle, 1.4, dt);
    } else if (this.phase === 'TITLE' || this.phase === 'HANGAR') {
      this.dayCyclePhase += dt * 0.014;
    }

    this.dayStageName = this.world.updateDayNight(
      this.dayCyclePhase,
      time,
      this.sunLight,
      this.hemiLight,
      this.fog,
    );

    const baseSpeed = 6.8 + Math.min(3.8, this.score * 0.085);
    const activeSlowFactor = this.slowMoRemaining > 0 ? 0.65 : 1.0;
    const scrollSpeed =
      this.phase === 'PLAYING'
        ? baseSpeed * activeSlowFactor
        : this.phase === 'READY' || this.phase === 'TITLE'
          ? 2.6
          : 0;

    // Scroll clouds, islands, and cloud-sea floor
    if (scrollSpeed > 0) {
      for (const isl of this.world.islands) {
        isl.group.position.x -= scrollSpeed * isl.speedFactor * dt;
        isl.group.position.y = isl.baseY + Math.sin(time * 0.6 + isl.phase) * 0.35;
        if (isl.group.position.x < -55) {
          isl.group.position.x += 128;
        }
      }
      for (const cld of this.world.clouds) {
        cld.group.position.x -= scrollSpeed * cld.speedFactor * dt;
        cld.group.position.y = cld.baseY + Math.sin(time * 0.8 + cld.phase) * 0.2;
        if (cld.group.position.x < -55) {
          cld.group.position.x += 132;
        }
      }
      for (const seg of this.world.cloudFloorSegments) {
        seg.position.x -= scrollSpeed * dt;
        if (seg.position.x < -48) {
          seg.position.x += 112;
        }
      }
    }

    // Show pipes during READY, PLAYING, PAUSED, GAME_OVER (hide during clean TITLE / HANGAR showcase)
    const showPipes = this.phase !== 'TITLE' && this.phase !== 'HANGAR';
    for (const pipe of this.world.pipePairs) {
      pipe.group.visible = showPipes;
    }

    // Bird idle hover vs active flight
    if (this.phase === 'TITLE' || this.phase === 'READY' || this.phase === 'HANGAR') {
      this.birdY = 0.8 + Math.sin(time * 3.4) * 0.28;
      this.birdPitch = Math.sin(time * 3.4) * 0.06;
      this.wingBoost = 0.25;
      if (this.phase === 'HANGAR') {
        this.bird.root.rotation.y = Math.sin(time * 0.75) * 0.65 + 0.55;
      } else {
        this.bird.root.rotation.y = 0;
      }
    } else if (this.phase === 'PLAYING') {
      // Timers
      if (this.flapCooldown > 0) this.flapCooldown -= dt;
      if (this.flapBufferTimer > 0) this.flapBufferTimer -= dt;
      if (this.invulnTimer > 0) this.invulnTimer -= dt;
      if (this.magnetRemaining > 0) this.magnetRemaining = Math.max(0, this.magnetRemaining - dt);
      if (this.slowMoRemaining > 0) this.slowMoRemaining = Math.max(0, this.slowMoRemaining - dt);

      if (this.flapBufferTimer > 0 && this.flapCooldown <= 0) {
        this.executeFlap();
      }

      this.birdVy = Math.max(MAX_FALL_SPEED, this.birdVy + GRAVITY * dt);
      this.birdY += this.birdVy * dt;

      if (this.birdY > CEILING_Y) {
        this.birdY = CEILING_Y;
        if (this.birdVy > 0) this.birdVy = 0;
      }

      const targetPitch = THREE.MathUtils.clamp(this.birdVy * 0.075, -1.05, 0.55);
      this.birdPitch = THREE.MathUtils.damp(this.birdPitch, targetPitch, 11, dt);
      this.birdRoll = THREE.MathUtils.damp(
        this.birdRoll,
        this.cameraMode === 'chase' ? Math.sin(time * 2.2) * 0.06 : 0,
        8,
        dt,
      );
      this.bird.root.rotation.set(this.birdRoll, 0, this.birdPitch);

      // Move pipes & check pass/collision
      let maxPipeX = -Infinity;
      for (const pipe of this.world.pipePairs) {
        if (pipe.x > maxPipeX) maxPipeX = pipe.x;
      }

      for (const pipe of this.world.pipePairs) {
        pipe.x -= scrollSpeed * dt;
        if (pipe.bobAmp > 0) {
          pipe.gapY =
            pipe.baseGapY + Math.sin(time * pipe.bobSpeed + pipe.bobPhase) * pipe.bobAmp;
        }
        this.applyPipeTransform(pipe);

        // Score when bird passes center
        if (!pipe.passed && pipe.x < 0) {
          pipe.passed = true;
          this.score += 1;
          if (this.score > this.bestScore) {
            this.bestScore = this.score;
            this.isNewBest = true;
          }
          soundEngine.playScore();
          haptics.score();
        }

        // Recycle pipe off-screen left
        if (pipe.x < -18) {
          maxPipeX += PIPE_SPACING;
          this.configurePipePair(pipe, maxPipeX, this.pipeSpawnCounter + 1);
        }

        // Collision check
        if (this.invulnTimer <= 0 && Math.abs(pipe.x) < PIPE_HIT_RADIUS + BIRD_RADIUS) {
          const halfGap = pipe.gapHeight * 0.5;
          const topLip = pipe.gapY + halfGap - BIRD_RADIUS;
          const botLip = pipe.gapY - halfGap + BIRD_RADIUS;
          if (this.birdY > topLip || this.birdY < botLip) {
            this.handleCollision(pipe);
          }
        }
      }

      // Floor collision
      if (this.birdY <= FLOOR_Y) {
        if (this.hasShield) {
          this.breakShield(0, FLOOR_Y + 0.4, 10.5);
        } else {
          this.birdY = FLOOR_Y;
          this.triggerGameOver();
        }
      }

      // Coins update & magnet pull
      for (const coin of this.world.coins) {
        if (!coin.active) continue;
        coin.x -= scrollSpeed * dt;
        if (this.magnetRemaining > 0) {
          const dx = 0 - coin.x;
          const dy = this.birdY - coin.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 64) {
            const pull = 12 * dt;
            coin.x += dx * pull;
            coin.y += dy * pull;
          }
        } else {
          coin.y = coin.baseY + Math.sin(time * 4.0 + coin.phase) * 0.16;
        }
        coin.mesh.position.set(coin.x, coin.y, coin.z);
        coin.mesh.rotation.y += dt * 3.6;

        if (Math.hypot(coin.x, coin.y - this.birdY) < 0.92) {
          coin.active = false;
          coin.mesh.visible = false;
          this.runCoins += 1;
          this.world.emitParticles(
            coin.x,
            coin.y,
            0,
            '#fbbf24',
            this.resolvedQuality === 'eco' ? 5 : 10,
            4.8,
            -6,
          );
          soundEngine.playCoin();
          haptics.coin();
          this.callbacks.onCoinCollected(this.runCoins);
        } else if (coin.x < -18) {
          coin.active = false;
          coin.mesh.visible = false;
        }
      }

      // Power-ups update & collection
      for (const token of this.world.powerUps) {
        if (!token.active) continue;
        token.x -= scrollSpeed * dt;
        const bobY = token.y + Math.sin(time * 3.0 + token.phase) * 0.22;
        token.group.position.set(token.x, bobY, 0);
        token.group.rotation.y += dt * 2.2;
        token.group.rotation.x = Math.sin(time * 2.0 + token.phase) * 0.18;

        if (Math.hypot(token.x, bobY - this.birdY) < 1.08) {
          token.active = false;
          token.group.visible = false;
          this.activatePowerUp(token.type, token.x, bobY);
        } else if (token.x < -18) {
          token.active = false;
          token.group.visible = false;
        }
      }
    } else if (this.phase === 'GAME_OVER') {
      // Bird tumbles gently down to cloud floor on crash
      if (this.birdY > FLOOR_Y) {
        this.birdVy = Math.max(MAX_FALL_SPEED, this.birdVy + GRAVITY * dt);
        this.birdY = Math.max(FLOOR_Y, this.birdY + this.birdVy * dt);
        this.birdPitch = THREE.MathUtils.damp(this.birdPitch, -1.35, 7, dt);
        this.bird.root.rotation.set(0, 0, this.birdPitch);
      }
    }

    // Bird position, squash-and-stretch spring, wingbeat, and shadow grounding
    this.bird.root.position.set(0, this.birdY, 0);
    const squashForce = -140 * (this.squashY - 1.0) - 14 * this.squashVel;
    this.squashVel += squashForce * dt;
    this.squashY += this.squashVel * dt;
    const invXZ = 1 / Math.sqrt(Math.max(0.55, this.squashY));
    this.bird.bodyGroup.scale.set(invXZ, this.squashY, invXZ);

    this.wingBoost = Math.max(0, this.wingBoost - dt * 2.4);
    const wingSpeed = this.phase === 'GAME_OVER' ? 0 : 10 + this.wingBoost * 16;
    this.wingPhase += wingSpeed * dt;
    const flapAngle =
      this.phase === 'GAME_OVER' ? -0.3 : Math.sin(this.wingPhase) * (0.45 + this.wingBoost * 0.48);
    this.bird.leftWingPivot.rotation.x = flapAngle;
    this.bird.rightWingPivot.rotation.x = -flapAngle;
    this.bird.tailGroup.rotation.z = Math.sin(this.wingPhase * 0.5) * 0.08;

    // Blink visibility when invulnerable after shield break
    if (this.invulnTimer > 0 && this.phase === 'PLAYING') {
      this.bird.root.visible = Math.floor(time * 18) % 2 === 0;
    } else {
      this.bird.root.visible = true;
    }

    // Shield aura animation
    this.bird.shieldAura.visible = this.hasShield && this.phase !== 'TITLE' && this.phase !== 'HANGAR';
    if (this.bird.shieldAura.visible) {
      this.bird.shieldAura.rotation.y += dt * 1.8;
      this.bird.shieldAura.rotation.x += dt * 0.9;
      const pulse = 1 + Math.sin(time * 5.0) * 0.04;
      this.bird.shieldAura.scale.setScalar(pulse);
    }

    // Contact shadow grounding over cloud deck
    const altitudeRatio = THREE.MathUtils.clamp((this.birdY - FLOOR_Y) / 14, 0, 1);
    this.world.birdShadow.position.set(0, -8.85, 0);
    this.world.birdShadow.scale.setScalar(1.2 - altitudeRatio * 0.55);
    (this.world.birdShadow.material as THREE.MeshBasicMaterial).opacity =
      0.55 * (1 - altitudeRatio * 0.72);

    // Ambient wind streaks during Slow-Mo
    if (this.phase === 'PLAYING' && this.slowMoRemaining > 0 && Math.random() < 0.35) {
      this.world.emitParticles(8, this.birdY + (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 2, '#c4b5fd', 1, 2.2, 0);
    }

    this.world.updateParticles(dt);
  }

  private activatePowerUp(type: PowerUpType, x: number, y: number): void {
    const count = this.resolvedQuality === 'eco' ? 7 : 14;
    if (type === 'shield') {
      this.hasShield = true;
      this.world.emitParticles(x, y, 0, '#38bdf8', count, 5.5, -4);
    } else if (type === 'magnet') {
      this.magnetRemaining = MAGNET_DURATION;
      this.world.emitParticles(x, y, 0, '#fb7185', count, 5.5, -4);
    } else {
      this.slowMoRemaining = SLOWMO_DURATION;
      this.world.emitParticles(x, y, 0, '#a78bfa', count, 5.5, -4);
    }
    soundEngine.playPowerUp(type);
    haptics.powerUp();
    this.pushHud(true);
  }

  private handleCollision(pipe: PipePair): void {
    if (this.hasShield) {
      const safeVy = this.birdY < pipe.gapY ? 8.2 : -3.0;
      this.breakShield(0, this.birdY, safeVy);
      return;
    }
    this.triggerGameOver();
  }

  private breakShield(x: number, y: number, bounceVy: number): void {
    this.hasShield = false;
    this.invulnTimer = 1.35;
    this.birdVy = bounceVy;
    this.hitstopTimer = this.reducedMotion ? 0 : 0.055;
    this.shakeIntensity = this.reducedMotion ? 0 : 0.45;
    this.world.emitParticles(x, y, 0, '#38bdf8', this.resolvedQuality === 'eco' ? 10 : 20, 7.5, -8);
    soundEngine.playShieldBreak();
    haptics.shieldBreak();
    this.pushHud(true);
  }

  private triggerGameOver(): void {
    this.phase = 'GAME_OVER';
    this.hitstopTimer = this.reducedMotion ? 0 : 0.055;
    this.shakeIntensity = this.reducedMotion ? 0 : 0.72;
    this.birdVy = 4.2;
    const skin = getSkinById(this.skinId);
    this.world.emitParticles(
      0,
      this.birdY,
      0,
      skin.bodyColor,
      this.resolvedQuality === 'eco' ? 12 : 24,
      7.5,
      -14,
    );
    soundEngine.playHit();
    haptics.crash();
    this.pushHud(true);
    this.callbacks.onRunEnd(this.score, this.runCoins, this.isNewBest);
  }

  private updateCamera(dt: number): void {
    const aspect = this.camera.aspect || 1;
    // Normalized narrowness for portrait phones (0 at aspect >= 1.2, up to 1 at narrow portrait 0.45)
    const portraitFactor = THREE.MathUtils.clamp((1.2 - aspect) / 0.75, 0, 1);
    const isShortLandscape = this.viewportHeight <= 500 && aspect > 1.3;

    let targetFov = 46;

    if (this.phase === 'TITLE') {
      const sway = this.reducedMotion ? 0 : Math.sin(this.elapsedTime * 0.45) * 1.4;
      const zDist = 10.6 + portraitFactor * 4.2 + (isShortLandscape ? 1.5 : 0);
      const xCenter = 2.4 - portraitFactor * 1.3;
      _camTargetPos.set(xCenter + sway * 0.5, 1.45, zDist);
      _camTargetLook.set(0.65 - portraitFactor * 0.45, 0.75, 0);
      targetFov = 44 + portraitFactor * 8;
    } else if (this.phase === 'HANGAR') {
      const zPull = 3.35 + portraitFactor * 1.65 + (isShortLandscape ? 0.85 : 0);
      _camTargetPos.set(2.35 + portraitFactor * 0.6, 1.18, zPull);
      // Offset look slightly downward on compact portrait/landscape so bird clears bottom Hangar dock
      _camTargetLook.set(0.05, isShortLandscape ? 0.52 : 0.65 - portraitFactor * 0.12, 0);
      targetFov = 38 + portraitFactor * 7;
    } else if (this.cameraMode === 'chase') {
      const chaseBack = -5.8 - portraitFactor * 1.55;
      _camTargetPos.set(chaseBack, this.birdY * 0.72 + 1.45, 0.25);
      _camTargetLook.set(14.0, this.birdY * 0.46 + 0.2, 0);
      const baseChaseFov = 64 + portraitFactor * 12;
      targetFov = !this.reducedMotion && this.slowMoRemaining > 0 ? baseChaseFov - 7 : baseChaseFov;
    } else {
      // Adaptive 3D Side-Scroll: pulls back & shifts look-ahead on portrait phones so >=2 pipes stay visible
      const sideZ = 15.8 + portraitFactor * 7.6 + (isShortLandscape ? 1.4 : 0);
      const sideX = 3.4 + portraitFactor * 1.85;
      _camTargetPos.set(sideX, this.birdY * 0.22 + 0.55, sideZ);
      _camTargetLook.set(3.8 + portraitFactor * 1.75, this.birdY * 0.18 + 0.25, 0);
      targetFov = 46 + portraitFactor * 9;
    }

    const posLambda = this.reducedMotion ? 5.5 : this.phase === 'PLAYING' ? 8.5 : 4.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, posLambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, posLambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, posLambda, dt);

    _camCurrentLook.x = THREE.MathUtils.damp(_camCurrentLook.x, _camTargetLook.x, posLambda, dt);
    _camCurrentLook.y = THREE.MathUtils.damp(_camCurrentLook.y, _camTargetLook.y, posLambda, dt);
    _camCurrentLook.z = THREE.MathUtils.damp(_camCurrentLook.z, _camTargetLook.z, posLambda, dt);

    if (!this.reducedMotion && this.shakeIntensity > 0.005) {
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 14, dt);
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
    } else {
      this.shakeIntensity = 0;
    }

    this.camFov = THREE.MathUtils.damp(this.camFov, targetFov, 7, dt);
    if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(_camCurrentLook);
  }

  private pushHud(force: boolean): void {
    const now = performance.now();
    const discreteChanged =
      this.phase !== this.lastPushedPhase ||
      this.score !== this.lastPushedScore ||
      this.runCoins !== this.lastPushedCoins ||
      this.dayStageName !== this.lastPushedStage ||
      this.hasShield !== this.lastPushedShield ||
      this.cameraMode !== this.lastPushedCam;

    const timerActive = this.magnetRemaining > 0 || this.slowMoRemaining > 0;
    const timerTick = timerActive && now - this.lastHudPushTime > 100;

    if (!force && !discreteChanged && !timerTick) return;

    this.lastHudPushTime = now;
    this.lastPushedPhase = this.phase;
    this.lastPushedScore = this.score;
    this.lastPushedCoins = this.runCoins;
    this.lastPushedStage = this.dayStageName;
    this.lastPushedShield = this.hasShield;
    this.lastPushedCam = this.cameraMode;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score: this.score,
      runCoins: this.runCoins,
      dayStageName: this.dayStageName,
      cameraMode: this.cameraMode,
      isNewBest: this.isNewBest,
      medal: getMedalForScore(this.score),
      powerUps: {
        hasShield: this.hasShield,
        magnetRemaining: this.magnetRemaining,
        magnetDuration: MAGNET_DURATION,
        slowMoRemaining: this.slowMoRemaining,
        slowMoDuration: SLOWMO_DURATION,
      },
    });
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.bird.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.pmremEnvTex.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
