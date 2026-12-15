import * as THREE from 'three';
import { getSkinById, type BirdSkinDef, type BirdSkinId } from './types';

export interface BirdRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  tailGroup: THREE.Group;
  crestGroup: THREE.Group;
  shieldAura: THREE.Mesh;
  applySkin: (skinId: BirdSkinId) => void;
  dispose: () => void;
}

export function createBirdRig(
  initialSkinId: BirdSkinId,
  featherRoughnessMap: THREE.Texture,
): BirdRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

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

  // Materials updated dynamically per skin
  const bodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      roughnessMap: featherRoughnessMap,
      roughness: 0.42,
      metalness: 0.08,
    }),
  );
  const bellyMat = trackMat(
    new THREE.MeshStandardMaterial({
      roughness: 0.65,
      metalness: 0.02,
    }),
  );
  const wingMat = trackMat(
    new THREE.MeshStandardMaterial({
      roughnessMap: featherRoughnessMap,
      roughness: 0.36,
      metalness: 0.14,
    }),
  );
  const beakMat = trackMat(
    new THREE.MeshStandardMaterial({
      roughness: 0.28,
      metalness: 0.12,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      roughness: 0.25,
      metalness: 0.6,
    }),
  );
  const eyeWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0.02 }),
  );
  const eyePupilMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.1 }),
  );
  const eyeHighlightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );

  // 1. Primary sculpted body (LatheGeometry plump aerodynamic teardrop along X)
  const lathePts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 tail -> 1 nose
    const y = (t - 0.5) * 1.15;
    const r = Math.sin(Math.pow(t, 0.78) * Math.PI) * 0.52;
    lathePts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  const bodyGeo = trackGeo(new THREE.LatheGeometry(lathePts, 24));
  bodyGeo.rotateZ(-Math.PI / 2); // Align nose toward +X
  bodyGeo.scale(1.06, 0.96, 0.92);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyGroup.add(bodyMesh);

  // 2. Soft cream belly breast patch
  const bellyGeo = trackGeo(new THREE.SphereGeometry(0.42, 20, 16));
  bellyGeo.scale(1.05, 0.76, 0.88);
  const bellyMesh = new THREE.Mesh(bellyGeo, bellyMat);
  bellyMesh.position.set(0.08, -0.17, 0);
  bellyMesh.castShadow = true;
  bodyGroup.add(bellyMesh);

  // 3. Sculpted Upper & Lower Beak (ExtrudeGeometry wedge)
  const beakShape = new THREE.Shape();
  beakShape.moveTo(0, 0.08);
  beakShape.lineTo(0.42, 0.0);
  beakShape.lineTo(0, -0.04);
  beakShape.closePath();
  const upperBeakGeo = trackGeo(
    new THREE.ExtrudeGeometry(beakShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 2,
    }),
  );
  upperBeakGeo.translate(0, 0, -0.08);
  const upperBeak = new THREE.Mesh(upperBeakGeo, beakMat);
  upperBeak.position.set(0.5, 0.04, 0);
  upperBeak.castShadow = true;
  bodyGroup.add(upperBeak);

  const lowerBeakGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.3, 12));
  lowerBeakGeo.rotateZ(-Math.PI / 2);
  const lowerBeak = new THREE.Mesh(lowerBeakGeo, beakMat);
  lowerBeak.position.set(0.58, -0.055, 0);
  lowerBeak.scale.set(1, 0.55, 0.95);
  bodyGroup.add(lowerBeak);

  // 4. Expressive Eyes (left & right with sclera, pupil, and bright catchlight)
  const scleraGeo = trackGeo(new THREE.SphereGeometry(0.13, 16, 14));
  const pupilGeo = trackGeo(new THREE.SphereGeometry(0.072, 14, 12));
  const glintGeo = trackGeo(new THREE.SphereGeometry(0.028, 8, 8));

  [-1, 1].forEach((side) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(0.32, 0.16, side * 0.27);
    eyeGroup.rotation.y = side * -0.35;

    const sclera = new THREE.Mesh(scleraGeo, eyeWhiteMat);
    sclera.scale.set(0.85, 1.05, 0.65);
    eyeGroup.add(sclera);

    const pupil = new THREE.Mesh(pupilGeo, eyePupilMat);
    pupil.position.set(0.055, 0.0, side * 0.048);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(glintGeo, eyeHighlightMat);
    glint.position.set(0.09, 0.038, side * 0.078);
    eyeGroup.add(glint);

    bodyGroup.add(eyeGroup);
  });

  // 5. Articulated Beveled Wings (left & right shoulder pivots)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.16, 0);
  wingShape.quadraticCurveTo(0.24, 0.28, -0.06, 0.54);
  wingShape.quadraticCurveTo(-0.34, 0.42, -0.24, 0.02);
  wingShape.closePath();

  const wingGeo = trackGeo(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    }),
  );
  wingGeo.rotateX(Math.PI / 2);

  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(0.02, 0.04, 0.41);
  const leftWingMesh = new THREE.Mesh(wingGeo, wingMat);
  leftWingMesh.castShadow = true;
  leftWingPivot.add(leftWingMesh);
  bodyGroup.add(leftWingPivot);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.02, 0.04, -0.41);
  const rightWingMesh = new THREE.Mesh(wingGeo, wingMat);
  rightWingMesh.scale.z = -1;
  rightWingMesh.castShadow = true;
  rightWingPivot.add(rightWingMesh);
  bodyGroup.add(rightWingPivot);

  // 6. Sculpted Tail Fan (3 layered feathers)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-0.56, 0.03, 0);
  const tailFeatherGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.045, 0.14));
  [-0.22, 0, 0.22].forEach((yaw, idx) => {
    const feather = new THREE.Mesh(tailFeatherGeo, idx === 1 ? accentMat : wingMat);
    feather.position.set(-0.14, idx === 1 ? 0.02 : 0, yaw * 0.48);
    feather.rotation.y = -yaw;
    feather.rotation.z = -0.14;
    feather.castShadow = true;
    tailGroup.add(feather);
  });
  bodyGroup.add(tailGroup);

  // 7. Skin-specific Crest / Crown / Goggles Group
  const crestGroup = new THREE.Group();
  bodyGroup.add(crestGroup);

  const tuftMeshA = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.09, 0.28, 10)), wingMat);
  tuftMeshA.position.set(0.1, 0.52, 0);
  tuftMeshA.rotation.z = 0.35;

  const tuftMeshB = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.07, 0.22, 10)), accentMat);
  tuftMeshB.position.set(0.02, 0.48, 0);
  tuftMeshB.rotation.z = 0.65;

  const sweptCrest = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.42, 12)), wingMat);
  sweptCrest.position.set(-0.02, 0.48, 0);
  sweptCrest.rotation.z = 0.95;

  const crownBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.15, 0.03, 8, 20)), accentMat);
  crownBand.rotation.x = Math.PI / 2;
  crownBand.position.set(0.12, 0.48, 0);

  const crownSpire = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.09, 0)), accentMat);
  crownSpire.position.set(0.12, 0.58, 0);

  const visorStrap = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.38, 0.032, 8, 24)), accentMat);
  visorStrap.rotation.x = Math.PI / 2;
  visorStrap.position.set(0.12, 0.16, 0);
  visorStrap.scale.set(1.1, 0.92, 1);

  const hornL = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.065, 0.26, 10)), accentMat);
  hornL.position.set(0.14, 0.47, 0.19);
  hornL.rotation.x = -0.35;
  hornL.rotation.z = 0.28;
  const hornR = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.065, 0.26, 10)), accentMat);
  hornR.position.set(0.14, 0.47, -0.19);
  hornR.rotation.x = 0.35;
  hornR.rotation.z = 0.28;

  crestGroup.add(tuftMeshA, tuftMeshB, sweptCrest, crownBand, crownSpire, visorStrap, hornL, hornR);

  // 8. Feather Shield Aura (translucent icosahedral energy shell)
  const shieldGeo = trackGeo(new THREE.IcosahedronGeometry(0.84, 1));
  const shieldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.65,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.32,
      wireframe: true,
      depthWrite: false,
    }),
  );
  const shieldAura = new THREE.Mesh(shieldGeo, shieldMat);
  shieldAura.visible = false;
  root.add(shieldAura);

  const applySkin = (skinId: BirdSkinId) => {
    const skin: BirdSkinDef = getSkinById(skinId);
    bodyMat.color.set(skin.bodyColor);
    bodyMat.roughness = skin.roughness;
    bodyMat.metalness = skin.metalness;

    bellyMat.color.set(skin.bellyColor);
    wingMat.color.set(skin.wingColor);
    wingMat.roughness = Math.max(0.18, skin.roughness - 0.06);
    wingMat.metalness = skin.metalness + 0.06;

    beakMat.color.set(skin.beakColor);
    accentMat.color.set(skin.accentColor);

    tuftMeshA.visible = skin.crestStyle === 'tuft';
    tuftMeshB.visible = skin.crestStyle === 'tuft';
    sweptCrest.visible = skin.crestStyle === 'swept';
    crownBand.visible = skin.crestStyle === 'crown';
    crownSpire.visible = skin.crestStyle === 'crown';
    visorStrap.visible = skin.crestStyle === 'visor';
    hornL.visible = skin.crestStyle === 'horns';
    hornR.visible = skin.crestStyle === 'horns';
  };

  applySkin(initialSkinId);

  return {
    root,
    bodyGroup,
    leftWingPivot,
    rightWingPivot,
    tailGroup,
    crestGroup,
    shieldAura,
    applySkin,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
