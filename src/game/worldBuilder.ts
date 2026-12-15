import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { PowerUpType } from './types';

export interface PipePair {
  group: THREE.Group;
  topGroup: THREE.Group;
  bottomGroup: THREE.Group;
  x: number;
  baseGapY: number;
  gapY: number;
  gapHeight: number;
  passed: boolean;
  bobAmp: number;
  bobSpeed: number;
  bobPhase: number;
}

export interface CoinItem {
  mesh: THREE.Group;
  active: boolean;
  x: number;
  y: number;
  z: number;
  baseY: number;
  phase: number;
}

export interface PowerUpItem {
  group: THREE.Group;
  type: PowerUpType;
  active: boolean;
  x: number;
  y: number;
  phase: number;
  shieldMesh: THREE.Group;
  magnetMesh: THREE.Group;
  slowMoMesh: THREE.Group;
}

interface Particle {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  spin: number;
}

interface SkyIsland {
  group: THREE.Group;
  speedFactor: number;
  baseY: number;
  phase: number;
}

interface CloudCluster {
  group: THREE.Group;
  speedFactor: number;
  baseY: number;
  phase: number;
}

export interface WorldObjects {
  skyMat: THREE.ShaderMaterial;
  sunDisc: THREE.Mesh;
  moonDisc: THREE.Mesh;
  pipePairs: PipePair[];
  coins: CoinItem[];
  powerUps: PowerUpItem[];
  islands: SkyIsland[];
  clouds: CloudCluster[];
  cloudFloorSegments: THREE.Group[];
  birdShadow: THREE.Mesh;
  pipeGlowMat: THREE.MeshStandardMaterial;
  cloudMat: THREE.MeshStandardMaterial;
  emitParticles: (
    x: number,
    y: number,
    z: number,
    colorHex: string | number,
    count: number,
    speed?: number,
    gravity?: number,
  ) => void;
  updateParticles: (dt: number) => void;
  updateDayNight: (
    cyclePhase: number,
    time: number,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    fog: THREE.FogExp2,
  ) => string;
  dispose: () => void;
}

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = `
  varying vec3 vWorldDir;
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uNightFactor;
  uniform float uTime;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    float skyGrad = smoothstep(0.42, 0.92, h);
    vec3 col = mix(uHorizonColor, uZenithColor, skyGrad);

    // Lower mist fade below horizon
    float below = smoothstep(0.48, 0.18, h);
    col = mix(col, uHorizonColor * 0.92, below * 0.65);

    // Sun halo scattering
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * pow(sunDot, 10.0) * (0.35 * (1.0 - uNightFactor * 0.7));
    col += uSunColor * pow(sunDot, 90.0) * (0.65 * (1.0 - uNightFactor * 0.85));

    // Procedural starfield at dusk/night
    if (uNightFactor > 0.15 && dir.y > -0.05) {
      vec3 starGrid = floor(dir * 185.0);
      float rnd = hash31(starGrid);
      if (rnd > 0.992) {
        float twinkle = 0.55 + 0.45 * sin(uTime * 2.8 + rnd * 120.0);
        float heightFade = smoothstep(-0.05, 0.28, dir.y);
        col += vec3(0.92, 0.95, 1.0) * twinkle * uNightFactor * heightFade * 0.95;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Scratch color objects for zero-GC interpolation
const _cZenith = new THREE.Color();
const _cHorizon = new THREE.Color();
const _cSun = new THREE.Color();
const _cHemiSky = new THREE.Color();
const _cHemiGround = new THREE.Color();
const _cCloud = new THREE.Color();
const _cTempA = new THREE.Color();
const _cTempB = new THREE.Color();

interface DayStage {
  t: number;
  name: string;
  zenith: string;
  horizon: string;
  sun: string;
  hemiSky: string;
  hemiGround: string;
  cloud: string;
  sunIntensity: number;
  hemiIntensity: number;
  nightFactor: number;
  sunElev: number;
}

const DAY_STAGES: DayStage[] = [
  {
    t: 0.0,
    name: 'Morning Sun',
    zenith: '#1d6fe8',
    horizon: '#cde9ff',
    sun: '#fff2d0',
    hemiSky: '#9bd3ff',
    hemiGround: '#54736c',
    cloud: '#ffffff',
    sunIntensity: 1.9,
    hemiIntensity: 0.95,
    nightFactor: 0.0,
    sunElev: 0.42,
  },
  {
    t: 0.28,
    name: 'High Noon',
    zenith: '#1460d1',
    horizon: '#dff2ff',
    sun: '#fff9eb',
    hemiSky: '#a8dcff',
    hemiGround: '#5d7c6a',
    cloud: '#ffffff',
    sunIntensity: 2.1,
    hemiIntensity: 1.0,
    nightFactor: 0.0,
    sunElev: 0.68,
  },
  {
    t: 0.56,
    name: 'Golden Sunset',
    zenith: '#3c2e78',
    horizon: '#fb9c56',
    sun: '#ffb36b',
    hemiSky: '#f59e72',
    hemiGround: '#3d3356',
    cloud: '#ffd8be',
    sunIntensity: 1.75,
    hemiIntensity: 0.85,
    nightFactor: 0.28,
    sunElev: 0.16,
  },
  {
    t: 0.8,
    name: 'Starlit Night',
    zenith: '#070f26',
    horizon: '#1a2a4f',
    sun: '#b8d0ff',
    hemiSky: '#3b5998',
    hemiGround: '#12182b',
    cloud: '#5f739c',
    sunIntensity: 0.95,
    hemiIntensity: 0.72,
    nightFactor: 1.0,
    sunElev: 0.48,
  },
];

function lerpStageColor(out: THREE.Color, aHex: string, bHex: string, alpha: number): THREE.Color {
  _cTempA.set(aHex);
  _cTempB.set(bHex);
  return out.copy(_cTempA).lerp(_cTempB, alpha);
}

export function createWorldObjects(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
): WorldObjects {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Dynamic Sky Dome
  const skyGeo = trackGeo(new THREE.SphereGeometry(280, 32, 24));
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      uniforms: {
        uZenithColor: { value: new THREE.Color('#1d6fe8') },
        uHorizonColor: { value: new THREE.Color('#cde9ff') },
        uSunDir: { value: new THREE.Vector3(0.55, 0.45, -0.7).normalize() },
        uSunColor: { value: new THREE.Color('#fff2d0') },
        uNightFactor: { value: 0 },
        uTime: { value: 0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Sun & Moon celestial discs
  const sunDiscGeo = trackGeo(new THREE.SphereGeometry(6.5, 20, 16));
  const sunDiscMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
  const sunDisc = new THREE.Mesh(sunDiscGeo, sunDiscMat);
  scene.add(sunDisc);

  const moonDiscGeo = trackGeo(new THREE.SphereGeometry(4.8, 20, 16));
  const moonDiscMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe2ecff }));
  const moonDisc = new THREE.Mesh(moonDiscGeo, moonDiscMat);
  scene.add(moonDisc);

  // 2. Shared Pipe Materials & Geometries (Composite multi-part pipes)
  const pipeShaftMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.pipeColorMap,
      roughnessMap: textures.pipeRoughnessMap,
      roughness: 0.45,
      metalness: 0.14,
    }),
  );
  const pipeCollarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.28,
      metalness: 0.22,
    }),
  );
  const pipeTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.3,
      metalness: 0.72,
    }),
  );
  const pipeGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa7f3d0,
      emissive: 0x34d399,
      emissiveIntensity: 0.25,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  // Fluted main shaft (length 22)
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(1.12, 1.12, 22, 24, 1));
  // Beveled LatheGeometry collar lip
  const collarPoints = [
    new THREE.Vector2(1.02, 0),
    new THREE.Vector2(1.32, 0),
    new THREE.Vector2(1.36, 0.18),
    new THREE.Vector2(1.36, 0.68),
    new THREE.Vector2(1.26, 0.82),
    new THREE.Vector2(1.06, 0.82),
    new THREE.Vector2(1.02, 0.52),
  ];
  const collarGeo = trackGeo(new THREE.LatheGeometry(collarPoints, 28));
  const trimRingGeo = trackGeo(new THREE.TorusGeometry(1.2, 0.055, 8, 28));
  trimRingGeo.rotateX(Math.PI / 2);
  const glowRingGeo = trackGeo(new THREE.TorusGeometry(1.35, 0.045, 8, 28));
  glowRingGeo.rotateX(Math.PI / 2);

  const buildPipeHalf = (isTop: boolean): THREE.Group => {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(shaftGeo, pipeShaftMat);
    // Collar sits at y = 0 pointing toward the gap; shaft extends away
    shaft.position.y = isTop ? 11.4 : -11.4;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);

    const collar = new THREE.Mesh(collarGeo, pipeCollarMat);
    if (isTop) {
      collar.rotation.x = 0;
      collar.position.y = 0;
    } else {
      collar.rotation.x = Math.PI;
      collar.position.y = 0;
    }
    collar.castShadow = true;
    collar.receiveShadow = true;
    g.add(collar);

    const trimRing = new THREE.Mesh(trimRingGeo, pipeTrimMat);
    trimRing.position.y = isTop ? 0.92 : -0.92;
    g.add(trimRing);

    const glowRing = new THREE.Mesh(glowRingGeo, pipeGlowMat);
    glowRing.position.y = isTop ? 0.14 : -0.14;
    g.add(glowRing);

    return g;
  };

  const PIPE_COUNT = 8;
  const pipePairs: PipePair[] = [];
  for (let i = 0; i < PIPE_COUNT; i++) {
    const group = new THREE.Group();
    const topGroup = buildPipeHalf(true);
    const bottomGroup = buildPipeHalf(false);
    group.add(topGroup, bottomGroup);
    scene.add(group);
    pipePairs.push({
      group,
      topGroup,
      bottomGroup,
      x: 18 + i * 9,
      baseGapY: 0,
      gapY: 0,
      gapHeight: 4.5,
      passed: false,
      bobAmp: 0,
      bobSpeed: 0,
      bobPhase: i * 0.9,
    });
  }

  // 3. Pooled Sky Coins (Composite disc + outer beveled rim)
  const coinBodyGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20));
  coinBodyGeo.rotateX(Math.PI / 2);
  const coinRimGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.05, 8, 20));
  const coinFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.coinFaceMap,
      roughness: 0.22,
      metalness: 0.78,
      emissive: 0xb45309,
      emissiveIntensity: 0.18,
    }),
  );
  const coinRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.18,
      metalness: 0.85,
    }),
  );

  const coins: CoinItem[] = [];
  for (let i = 0; i < 28; i++) {
    const mesh = new THREE.Group();
    const face = new THREE.Mesh(coinBodyGeo, coinFaceMat);
    const rim = new THREE.Mesh(coinRimGeo, coinRimMat);
    face.castShadow = true;
    mesh.add(face, rim);
    mesh.visible = false;
    scene.add(mesh);
    coins.push({
      mesh,
      active: false,
      x: 0,
      y: 0,
      z: 0,
      baseY: 0,
      phase: i * 0.6,
    });
  }

  // 4. Pooled Power-Up Tokens (Composite 3D emblems)
  const shieldCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
  const shieldHaloGeo = trackGeo(new THREE.TorusGeometry(0.62, 0.05, 8, 24));
  const shieldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.15,
      metalness: 0.35,
    }),
  );

  const magnetArcGeo = trackGeo(new THREE.TorusGeometry(0.38, 0.1, 10, 20, Math.PI));
  const magnetTipGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.18, 12));
  const magnetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xbe123c,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.55,
    }),
  );
  const magnetTipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.2,
      metalness: 0.85,
    }),
  );

  const slowMoConeGeo = trackGeo(new THREE.ConeGeometry(0.32, 0.42, 12));
  const slowMoRingGeo = trackGeo(new THREE.TorusGeometry(0.56, 0.045, 8, 24));
  const slowMoMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      metalness: 0.45,
    }),
  );

  const powerUps: PowerUpItem[] = [];
  for (let i = 0; i < 4; i++) {
    const group = new THREE.Group();

    const shieldMesh = new THREE.Group();
    const sCore = new THREE.Mesh(shieldCoreGeo, shieldMat);
    const sHalo = new THREE.Mesh(shieldHaloGeo, coinRimMat);
    sHalo.rotation.x = Math.PI / 3;
    shieldMesh.add(sCore, sHalo);

    const magnetMesh = new THREE.Group();
    const mArc = new THREE.Mesh(magnetArcGeo, magnetMat);
    const tipL = new THREE.Mesh(magnetTipGeo, magnetTipMat);
    tipL.position.set(-0.38, -0.09, 0);
    const tipR = new THREE.Mesh(magnetTipGeo, magnetTipMat);
    tipR.position.set(0.38, -0.09, 0);
    magnetMesh.add(mArc, tipL, tipR);

    const slowMoMesh = new THREE.Group();
    const topCone = new THREE.Mesh(slowMoConeGeo, slowMoMat);
    topCone.position.y = 0.2;
    topCone.rotation.x = Math.PI;
    const botCone = new THREE.Mesh(slowMoConeGeo, slowMoMat);
    botCone.position.y = -0.2;
    const gRing = new THREE.Mesh(slowMoRingGeo, coinRimMat);
    slowMoMesh.add(topCone, botCone, gRing);

    group.add(shieldMesh, magnetMesh, slowMoMesh);
    group.visible = false;
    scene.add(group);

    powerUps.push({
      group,
      type: 'shield',
      active: false,
      x: 0,
      y: 0,
      phase: i * 1.3,
      shieldMesh,
      magnetMesh,
      slowMoMesh,
    });
  }

  // 5. Composite Floating Sky Kingdom Islands (background parallax)
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.88,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  const grassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.75,
      metalness: 0.02,
      flatShading: true,
    }),
  );
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.65,
      metalness: 0.08,
    }),
  );

  const rockBaseGeo = trackGeo(new THREE.ConeGeometry(3.2, 4.8, 7));
  rockBaseGeo.rotateX(Math.PI);
  const grassCapGeo = trackGeo(new THREE.CylinderGeometry(3.45, 3.25, 0.75, 9));
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 1.1, 6));
  const treeConeGeo = trackGeo(new THREE.ConeGeometry(0.75, 1.5, 7));
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.38, 1.6, 0.38));

  const islands: SkyIsland[] = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(rockBaseGeo, rockMat);
    rock.position.y = -2.4;
    const cap = new THREE.Mesh(grassCapGeo, grassMat);
    cap.position.y = 0.2;
    g.add(rock, cap);

    // Add 2-3 miniature composite trees
    const treeCount = 2 + (i % 2);
    for (let t = 0; t < treeCount; t++) {
      const tx = (t - 1) * 1.15;
      const tz = (t % 2 === 0 ? 1 : -1) * 0.75;
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(tx, 1.0, tz);
      const leaves = new THREE.Mesh(treeConeGeo, foliageMat);
      leaves.position.set(tx, 1.9, tz);
      g.add(trunk, leaves);
    }

    // Ruin arch pillar on alternating islands
    if (i % 2 === 0) {
      const p1 = new THREE.Mesh(pillarGeo, stoneMat);
      p1.position.set(-0.6, 1.35, -0.5);
      const p2 = new THREE.Mesh(pillarGeo, stoneMat);
      p2.position.set(0.6, 1.35, -0.5);
      const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.3, 0.45)), stoneMat);
      lintel.position.set(0, 2.2, -0.5);
      g.add(p1, p2, lintel);
    }

    const scale = 0.8 + (i % 3) * 0.42;
    g.scale.setScalar(scale);
    const zDepth = -16 - (i % 4) * 9.5;
    const baseY = -3.5 + (i % 3) * 3.2;
    g.position.set(-20 + i * 16, baseY, zDepth);
    scene.add(g);

    islands.push({
      group: g,
      speedFactor: 0.22 + (30 + zDepth) * 0.004,
      baseY,
      phase: i * 1.1,
    });
  }

  // 6. Stylized Cloud Clusters & Continuous Cloud Sea Floor
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const puffGeo = trackGeo(new THREE.IcosahedronGeometry(1.0, 2));

  const clouds: CloudCluster[] = [];
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const puffs = 4 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      const px = (p - (puffs - 1) / 2) * 1.15;
      const py = p === 1 || p === 2 ? 0.35 : 0;
      const ps = p === 1 || p === 2 ? 1.25 : 0.85;
      puff.position.set(px, py, (p % 2) * 0.3);
      puff.scale.set(ps * 1.2, ps * 0.82, ps * 0.95);
      cg.add(puff);
    }
    const zPos = -10 - (i % 5) * 7.5;
    const baseY = 3.5 + (i % 4) * 2.4;
    cg.position.set(-28 + i * 9.5, baseY, zPos);
    cg.scale.setScalar(0.85 + (i % 3) * 0.35);
    scene.add(cg);

    clouds.push({
      group: cg,
      speedFactor: 0.14 + (i % 3) * 0.06,
      baseY,
      phase: i * 0.7,
    });
  }

  // Lower cloud-sea ribbon so there is always a soft physical floor boundary
  const cloudFloorSegments: THREE.Group[] = [];
  const floorBaseGeo = trackGeo(new THREE.BoxGeometry(16, 4.5, 22));
  const floorCrestGeo = trackGeo(new THREE.SphereGeometry(2.6, 14, 10));
  for (let s = 0; s < 7; s++) {
    const fg = new THREE.Group();
    const base = new THREE.Mesh(floorBaseGeo, cloudMat);
    base.position.y = -2.25;
    base.receiveShadow = true;
    fg.add(base);

    for (let c = 0; c < 5; c++) {
      const crest = new THREE.Mesh(floorCrestGeo, cloudMat);
      crest.position.set(-6 + c * 3.1, -0.35 + (c % 2) * 0.3, (c % 3 - 1) * 3.2);
      crest.scale.set(1.3, 0.55, 1.4);
      crest.receiveShadow = true;
      fg.add(crest);
    }
    fg.position.set(-32 + s * 16, -9.2, 0);
    scene.add(fg);
    cloudFloorSegments.push(fg);
  }

  // Soft bird contact shadow on the lower cloud deck
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(2.4, 2.4));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.shadowDiscMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  const birdShadow = new THREE.Mesh(shadowGeo, shadowMat);
  birdShadow.position.set(0, -8.85, 0);
  scene.add(birdShadow);

  // 7. Pooled Particle System (feathers, coin bursts, shield shards, wind streaks)
  const particleGeo = trackGeo(new THREE.OctahedronGeometry(0.14, 0));
  const particles: Particle[] = [];
  for (let i = 0; i < 72; i++) {
    const pMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 1,
      }),
    );
    const pMesh = new THREE.Mesh(particleGeo, pMat);
    pMesh.visible = false;
    scene.add(pMesh);
    particles.push({
      mesh: pMesh,
      active: false,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.6,
      gravity: -12,
      spin: 4,
    });
  }

  const emitParticles = (
    x: number,
    y: number,
    z: number,
    colorHex: string | number,
    count: number,
    speed = 5,
    gravity = -11,
  ) => {
    let spawned = 0;
    for (let i = 0; i < particles.length && spawned < count; i++) {
      const p = particles[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.42 + Math.random() * 0.32;
      p.gravity = gravity;
      p.spin = (Math.random() - 0.5) * 14;

      const angle = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.35) * Math.PI;
      const spd = speed * (0.55 + Math.random() * 0.75);
      p.vx = Math.cos(angle) * Math.cos(elev) * spd - 1.5;
      p.vy = Math.sin(elev) * spd + 1.4;
      p.vz = Math.sin(angle) * Math.cos(elev) * spd;

      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(0.75 + Math.random() * 0.7);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(colorHex);
      mat.opacity = 1;
      p.mesh.visible = true;
      spawned++;
    }
  };

  const updateParticles = (dt: number) => {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.8 * dt;
      const ratio = 1 - p.life / p.maxLife;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = ratio;
      p.mesh.scale.setScalar(0.5 + ratio * 0.75);
    }
  };

  const updateDayNight = (
    cyclePhase: number,
    time: number,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    fog: THREE.FogExp2,
  ): string => {
    const p = ((cyclePhase % 1) + 1) % 1;
    let idxA = DAY_STAGES.length - 1;
    let idxB = 0;
    let alpha = 0;

    for (let i = 0; i < DAY_STAGES.length; i++) {
      const nextIdx = (i + 1) % DAY_STAGES.length;
      const startT = DAY_STAGES[i].t;
      const endT = nextIdx === 0 ? 1.0 : DAY_STAGES[nextIdx].t;
      if (p >= startT && p <= endT) {
        idxA = i;
        idxB = nextIdx;
        alpha = (p - startT) / Math.max(0.0001, endT - startT);
        break;
      }
    }

    const a = DAY_STAGES[idxA];
    const b = DAY_STAGES[idxB];
    const smoothAlpha = alpha * alpha * (3 - 2 * alpha);

    lerpStageColor(_cZenith, a.zenith, b.zenith, smoothAlpha);
    lerpStageColor(_cHorizon, a.horizon, b.horizon, smoothAlpha);
    lerpStageColor(_cSun, a.sun, b.sun, smoothAlpha);
    lerpStageColor(_cHemiSky, a.hemiSky, b.hemiSky, smoothAlpha);
    lerpStageColor(_cHemiGround, a.hemiGround, b.hemiGround, smoothAlpha);
    lerpStageColor(_cCloud, a.cloud, b.cloud, smoothAlpha);

    const nightFactor = THREE.MathUtils.lerp(a.nightFactor, b.nightFactor, smoothAlpha);
    const sunElev = THREE.MathUtils.lerp(a.sunElev, b.sunElev, smoothAlpha);

    skyMat.uniforms.uZenithColor.value.copy(_cZenith);
    skyMat.uniforms.uHorizonColor.value.copy(_cHorizon);
    skyMat.uniforms.uSunColor.value.copy(_cSun);
    skyMat.uniforms.uNightFactor.value = nightFactor;
    skyMat.uniforms.uTime.value = time;

    const sunAzimuth = p * Math.PI * 2 - 0.6;
    skyMat.uniforms.uSunDir.value
      .set(Math.cos(sunAzimuth) * 0.55, sunElev, -0.78)
      .normalize();

    sunDisc.position.copy(skyMat.uniforms.uSunDir.value).multiplyScalar(190);
    sunDisc.visible = nightFactor < 0.72;
    (sunDisc.material as THREE.MeshBasicMaterial).color.copy(_cSun);

    moonDisc.position
      .set(-skyMat.uniforms.uSunDir.value.x * 0.6, 0.38, -0.82)
      .normalize()
      .multiplyScalar(190);
    moonDisc.visible = nightFactor > 0.28;

    sunLight.color.copy(_cSun);
    sunLight.intensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, smoothAlpha);
    sunLight.position.set(14, 16 + sunElev * 16, 12);

    hemiLight.color.copy(_cHemiSky);
    hemiLight.groundColor.copy(_cHemiGround);
    hemiLight.intensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, smoothAlpha);

    fog.color.copy(_cHorizon);
    cloudMat.color.copy(_cCloud);

    // Night-time emissive pipe rim lanterns glow brightly when dark
    pipeGlowMat.emissiveIntensity = 0.22 + nightFactor * 1.35;

    return smoothAlpha < 0.5 ? a.name : b.name;
  };

  return {
    skyMat,
    sunDisc,
    moonDisc,
    pipePairs,
    coins,
    powerUps,
    islands,
    clouds,
    cloudFloorSegments,
    birdShadow,
    pipeGlowMat,
    cloudMat,
    emitParticles,
    updateParticles,
    updateDayNight,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
