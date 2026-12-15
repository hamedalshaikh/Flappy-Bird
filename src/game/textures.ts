import * as THREE from 'three';

export interface ProceduralTextureSet {
  pipeColorMap: THREE.CanvasTexture;
  pipeRoughnessMap: THREE.CanvasTexture;
  featherRoughnessMap: THREE.CanvasTexture;
  coinFaceMap: THREE.CanvasTexture;
  shadowDiscMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Fluted enameled sky-pipe color texture (SRGB)
  const pipeCanvas = document.createElement('canvas');
  pipeCanvas.width = 512;
  pipeCanvas.height = 512;
  const pCtx = pipeCanvas.getContext('2d')!;

  const pipeGrad = pCtx.createLinearGradient(0, 0, 512, 0);
  pipeGrad.addColorStop(0.0, '#0f8c5c');
  pipeGrad.addColorStop(0.18, '#17b978');
  pipeGrad.addColorStop(0.35, '#4ee09c');
  pipeGrad.addColorStop(0.58, '#14a76c');
  pipeGrad.addColorStop(0.85, '#0b6e47');
  pipeGrad.addColorStop(1.0, '#0f8c5c');
  pCtx.fillStyle = pipeGrad;
  pCtx.fillRect(0, 0, 512, 512);

  // Subtle vertical fluting stripes & specular bands
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * 512;
    pCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    pCtx.fillRect(x, 0, 14, 512);
  }
  // Horizontal seam grooves
  pCtx.fillStyle = 'rgba(0, 32, 20, 0.22)';
  pCtx.fillRect(0, 126, 512, 4);
  pCtx.fillRect(0, 382, 512, 4);

  const pipeColorMap = new THREE.CanvasTexture(pipeCanvas);
  pipeColorMap.colorSpace = THREE.SRGBColorSpace;
  pipeColorMap.wrapS = THREE.RepeatWrapping;
  pipeColorMap.wrapT = THREE.RepeatWrapping;
  pipeColorMap.anisotropy = maxAnisotropy;

  // 2. Pipe roughness map (linear NoColorSpace)
  const pipeRoughCanvas = document.createElement('canvas');
  pipeRoughCanvas.width = 256;
  pipeRoughCanvas.height = 256;
  const prCtx = pipeRoughCanvas.getContext('2d')!;
  prCtx.fillStyle = '#585858';
  prCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * 256;
    prCtx.fillStyle = i % 2 === 0 ? '#424242' : '#707070';
    prCtx.fillRect(x, 0, 7, 256);
  }
  const pipeRoughnessMap = new THREE.CanvasTexture(pipeRoughCanvas);
  pipeRoughnessMap.wrapS = THREE.RepeatWrapping;
  pipeRoughnessMap.wrapT = THREE.RepeatWrapping;
  pipeRoughnessMap.anisotropy = maxAnisotropy;

  // 3. Feather micro-grain roughness map (linear)
  const featherCanvas = document.createElement('canvas');
  featherCanvas.width = 256;
  featherCanvas.height = 256;
  const fCtx = featherCanvas.getContext('2d')!;
  fCtx.fillStyle = '#707070';
  fCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    fCtx.strokeStyle = y % 12 === 0 ? '#929292' : '#585858';
    fCtx.lineWidth = 2;
    fCtx.beginPath();
    fCtx.moveTo(0, y);
    fCtx.lineTo(128, y + 4);
    fCtx.lineTo(256, y);
    fCtx.stroke();
  }
  const featherRoughnessMap = new THREE.CanvasTexture(featherCanvas);
  featherRoughnessMap.wrapS = THREE.RepeatWrapping;
  featherRoughnessMap.wrapT = THREE.RepeatWrapping;
  featherRoughnessMap.anisotropy = maxAnisotropy;

  // 4. Sky Coin sun-emblem texture (SRGB)
  const coinCanvas = document.createElement('canvas');
  coinCanvas.width = 256;
  coinCanvas.height = 256;
  const cCtx = coinCanvas.getContext('2d')!;
  cCtx.fillStyle = '#f59e0b';
  cCtx.fillRect(0, 0, 256, 256);
  cCtx.strokeStyle = '#fef3c7';
  cCtx.lineWidth = 14;
  cCtx.beginPath();
  cCtx.arc(128, 128, 102, 0, Math.PI * 2);
  cCtx.stroke();

  cCtx.fillStyle = '#fde68a';
  cCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 64 : 30;
    const px = 128 + Math.cos(a) * r;
    const py = 128 + Math.sin(a) * r;
    if (i === 0) cCtx.moveTo(px, py);
    else cCtx.lineTo(px, py);
  }
  cCtx.closePath();
  cCtx.fill();

  const coinFaceMap = new THREE.CanvasTexture(coinCanvas);
  coinFaceMap.colorSpace = THREE.SRGBColorSpace;
  coinFaceMap.anisotropy = maxAnisotropy;

  // 5. Soft radial contact shadow map (SRGB alpha)
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(12, 24, 48, 0.55)');
  sGrad.addColorStop(0.55, 'rgba(12, 24, 48, 0.22)');
  sGrad.addColorStop(1, 'rgba(12, 24, 48, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 128, 128);
  const shadowDiscMap = new THREE.CanvasTexture(shadowCanvas);
  shadowDiscMap.colorSpace = THREE.SRGBColorSpace;

  return {
    pipeColorMap,
    pipeRoughnessMap,
    featherRoughnessMap,
    coinFaceMap,
    shadowDiscMap,
    dispose: () => {
      pipeColorMap.dispose();
      pipeRoughnessMap.dispose();
      featherRoughnessMap.dispose();
      coinFaceMap.dispose();
      shadowDiscMap.dispose();
    },
  };
}
