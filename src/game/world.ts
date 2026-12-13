import * as THREE from 'three';
import type { ObstacleBox } from './types';
import type { ProceduralTextureSet } from './textures';

export interface WorldBuildResult {
  group: THREE.Group;
  obstacles: ObstacleBox[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  colliderMeshes: THREE.Object3D[];
  dungeonGatePos?: THREE.Vector3;
  dungeonGateGlow?: THREE.Mesh;
  torchFlames: THREE.Mesh[];
  ambientMotes?: {
    mesh: THREE.InstancedMesh;
    seeds: Float32Array;
  };
  dispose: () => void;
}

function addBoxObstacle(
  obstacles: ObstacleBox[],
  x: number,
  z: number,
  halfW: number,
  halfD: number
) {
  obstacles.push({ x, z, halfW, halfD });
}

function makeSoftMistTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,235,205,0.4)');
  grad.addColorStop(0.55, 'rgba(230,195,155,0.14)');
  grad.addColorStop(1, 'rgba(230,195,155,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeStoneLantern(
  stoneMat: THREE.Material,
  flameColor: number,
  withPointLight = false
): {
  group: THREE.Group;
  flame: THREE.Mesh;
} {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.3, 0.86), stoneMat);
  base.position.y = 0.15;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.62), stoneMat);
  plinth.position.y = 0.4;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.15, 8), stoneMat);
  shaft.position.y = 1.08;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.72), stoneMat);
  deck.position.y = 1.72;

  // 4 carved corner stone posts framing an open glowing amber fire-box
  [
    [-0.21, -0.21],
    [0.21, -0.21],
    [-0.21, 0.21],
    [0.21, 0.21],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.09), stoneMat);
    post.position.set(px, 2.01, pz);
    group.add(post);
  });

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.42, 4), stoneMat);
  roof.position.y = 2.44;
  roof.rotation.y = Math.PI / 4;
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), stoneMat);
  finial.position.y = 2.7;

  const flame = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.34, 0.28),
    new THREE.MeshBasicMaterial({ color: flameColor })
  );
  flame.position.y = 2.01;

  base.castShadow = true;
  shaft.castShadow = true;
  roof.castShadow = true;
  group.add(base, plinth, shaft, deck, roof, finial, flame);

  if (withPointLight) {
    const pt = new THREE.PointLight(flameColor, 2.6, 15, 1.6);
    pt.position.y = 2.05;
    group.add(pt);
  }

  return { group, flame };
}

function makeWarBannerPole(
  woodMat: THREE.Material,
  bannerMat: THREE.Material,
  goldMat: THREE.Material,
  height = 5.4
): THREE.Group {
  const grp = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, height, 7), woodMat);
  pole.position.y = height / 2;
  pole.castShadow = true;
  const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.32, 6), woodMat);
  cross.rotation.z = Math.PI / 2;
  cross.position.set(0.55, height - 0.35, 0);
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 6), goldMat);
  finial.position.y = height + 0.14;

  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 2.45), bannerMat);
  cloth.position.set(0.56, height - 1.62, 0.02);
  cloth.castShadow = true;
  grp.add(pole, cross, finial, cloth);
  return grp;
}

function makeWatchtower(
  woodMat: THREE.Material,
  roofMat: THREE.Material,
  bannerMat: THREE.Material,
  goldMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  const posts = [
    [-1.45, -1.45],
    [1.45, -1.45],
    [-1.45, 1.45],
    [1.45, 1.45],
  ];
  posts.forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 7.2, 8), woodMat);
    post.position.set(px, 3.6, pz);
    post.castShadow = true;
    grp.add(post);
  });

  // Lower & Upper Timber Platforms + Railings
  [2.6, 5.2].forEach((py, idx) => {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.22, 3.5), woodMat);
    deck.position.y = py;
    deck.castShadow = true;
    deck.receiveShadow = true;
    grp.add(deck);

    // Railings on 4 edges
    [
      [0, 1.65, 3.4, 0.14],
      [0, -1.65, 3.4, 0.14],
      [-1.65, 0, 0.14, 3.4],
      [1.65, 0, 0.14, 3.4],
    ].forEach(([rx, rz, rw, rd]) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.12, rd), woodMat);
      rail.position.set(rx, py + 0.72, rz);
      grp.add(rail);
    });

    if (idx === 0) {
      // Cross braces between ground and lower platform
      const brace = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.14), woodMat);
      brace.position.set(0, 1.35, 1.45);
      brace.rotation.z = 0.62;
      const brace2 = brace.clone();
      brace2.rotation.z = -0.62;
      grp.add(brace, brace2);
    }
  });

  // Swept Dual-Eave Symmetrical Pagoda Roof (no skewed scaling)
  const roofTrim1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 4.4), woodMat);
  roofTrim1.position.y = 6.92;
  const lowerEave = new THREE.Mesh(new THREE.ConeGeometry(3.25, 1.0, 4), roofMat);
  lowerEave.position.y = 7.46;
  lowerEave.rotation.y = Math.PI / 4;
  lowerEave.castShadow = true;

  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 2.4), woodMat);
  upperDeck.position.y = 7.75;
  const upperEave = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.92, 4), roofMat);
  upperEave.position.y = 8.42;
  upperEave.rotation.y = Math.PI / 4;
  upperEave.castShadow = true;

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 6), goldMat);
  finial.position.y = 9.15;

  // Hanging Banner on Watchtower Front
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.0), bannerMat);
  banner.position.set(0, 4.1, 1.78);

  grp.add(roofTrim1, lowerEave, upperDeck, upperEave, finial, banner);
  return grp;
}

function makeTrainingDummy(woodMat: THREE.Material, strawMat: THREE.Material, ropeMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.14, 10), woodMat);
  base.position.y = 0.07;
  const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.85, 8), woodMat);
  stake.position.y = 0.96;
  stake.castShadow = true;

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.78, 10), strawMat);
  torso.position.y = 1.25;
  torso.castShadow = true;

  const crossArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.08, 8), woodMat);
  crossArm.rotation.z = Math.PI / 2;
  crossArm.position.y = 1.46;
  crossArm.castShadow = true;

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.34, 10), strawMat);
  head.position.y = 1.84;
  head.castShadow = true;

  // Rope bindings
  [1.06, 1.38, 1.74].forEach((ry) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(ry > 1.6 ? 0.16 : 0.23, 0.024, 6, 14), ropeMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = ry;
    grp.add(band);
  });

  grp.add(base, stake, torso, crossArm, head);
  return grp;
}

function makeWeaponRackWithWeapons(woodMat: THREE.Material, steelMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.65, 0.15), woodMat);
  postL.position.set(0, 0.82, -1.05);
  postL.castShadow = true;
  const postR = postL.clone();
  postR.position.z = 1.05;

  const barLow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.35), woodMat);
  barLow.position.y = 0.55;
  const barHigh = barLow.clone();
  barHigh.position.y = 1.35;

  grp.add(postL, postR, barLow, barHigh);

  // Spears & Training Polearms leaning in the rack
  [-0.7, -0.35, 0, 0.35, 0.7].forEach((sz, idx) => {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 2.35, 6), woodMat);
    shaft.position.set(-0.08, 1.15, sz);
    shaft.rotation.z = 0.18 + (idx % 2) * 0.06;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.32, 4), steelMat);
    tip.position.set(-0.28, 2.32, sz);
    tip.rotation.z = 0.18;
    grp.add(shaft, tip);
  });
  return grp;
}

function makeBarrelCluster(woodMat: THREE.Material, ironMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const makeBarrel = (bx: number, bz: number, sc = 1) => {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.31, 0.86, 10), woodMat);
    body.position.y = 0.43;
    body.castShadow = true;
    const hoop1 = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.018, 5, 14), ironMat);
    hoop1.rotation.x = Math.PI / 2;
    hoop1.position.y = 0.2;
    const hoop2 = hoop1.clone();
    hoop2.position.y = 0.66;
    b.add(body, hoop1, hoop2);
    b.position.set(bx, 0, bz);
    b.scale.setScalar(sc);
    return b;
  };
  grp.add(makeBarrel(0, 0, 1), makeBarrel(0.75, 0.25, 0.92), makeBarrel(0.32, -0.68, 0.95));
  return grp;
}

function makePalisadeSegment(woodMat: THREE.Material, length: number, height = 3.6): THREE.Group {
  const grp = new THREE.Group();
  const logRadius = 0.21;
  const count = Math.max(2, Math.floor(length / (logRadius * 1.95)));
  const step = length / count;
  for (let i = 0; i < count; i++) {
    const h = height + ((i * 37) % 5) * 0.14;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(logRadius * 0.86, logRadius, h, 7), woodMat);
    log.position.set(-length / 2 + step * (i + 0.5), h / 2, (i % 2 === 0 ? 1 : -1) * 0.03);
    log.castShadow = true;
    log.receiveShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(logRadius * 0.88, 0.44, 7), woodMat);
    tip.position.set(log.position.x, h + 0.22, log.position.z);
    grp.add(log, tip);
  }
  const rail1 = new THREE.Mesh(new THREE.BoxGeometry(length, 0.18, 0.16), woodMat);
  rail1.position.set(0, 1.15, 0.16);
  const rail2 = rail1.clone();
  rail2.position.y = 2.65;
  grp.add(rail1, rail2);
  return grp;
}

function makeRuinedPillar(stoneMat: THREE.Material, height: number): THREE.Group {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.45, 1.45), stoneMat);
  base.position.y = 0.225;
  base.castShadow = true;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, height, 8), stoneMat);
  shaft.position.y = 0.45 + height / 2;
  shaft.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.34, 1.22), stoneMat);
  cap.position.y = 0.45 + height + 0.14;
  cap.rotation.y = 0.14;
  grp.add(base, shaft, cap);
  return grp;
}

function makeSkyDome(tex: THREE.Texture): THREE.Mesh {
  const geo = new THREE.SphereGeometry(122, 28, 18);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(geo, mat);
  dome.renderOrder = -10;
  return dome;
}

function makeAmbientMotes(
  count: number,
  colorHex: number,
  radiusX: number,
  minZ: number,
  maxZ: number
): { mesh: THREE.InstancedMesh; seeds: Float32Array } {
  const geo = new THREE.OctahedronGeometry(0.06, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const seeds = new Float32Array(count * 4);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const x = ((Math.sin(i * 19.7) * 0.5 + 0.5) * 2 - 1) * radiusX;
    const y = 0.5 + ((i * 73) % 100) / 18;
    const z = minZ + ((Math.cos(i * 11.3) * 0.5 + 0.5) * (maxZ - minZ));
    seeds[i * 4 + 0] = x;
    seeds[i * 4 + 1] = y;
    seeds[i * 4 + 2] = z;
    seeds[i * 4 + 3] = 0.5 + (i % 7) * 0.15;

    dummy.position.set(x, y, z);
    dummy.scale.setScalar(0.8 + (i % 4) * 0.25);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return { mesh, seeds };
}

/**
 * Golden-Hour Ashina Mountain Training Courtyard modeled directly from the reference video:
 * - Warm sunlit packed-earth arena scattered with fallen autumn maple leaves
 * - Wide mossy stone staircase ascending to a curved-eave Citadel Gatehouse
 * - Dual 2-tier wooden Watchtowers, timber Palisade Walls, 3 straw Training Dummies
 * - Weapon racks, barrels, stone lanterns, crimson clan banners, autumn maples & golden mountain mist
 */
export function createCourtyardWorld(
  tex: ProceduralTextureSet,
  dungeonUnlocked: boolean,
  isSoftwareGl = false
): WorldBuildResult {
  const group = new THREE.Group();
  const obstacles: ObstacleBox[] = [];
  const colliderMeshes: THREE.Object3D[] = [];
  const torchFlames: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const mistTex = makeSoftMistTexture();
  textures.push(mistTex);

  const skyDome = makeSkyDome(tex.courtyardSky);
  geometries.push(skyDome.geometry);
  materials.push(skyDome.material as THREE.Material);
  group.add(skyDome);

  // Sunlit packed ochre earth & fallen leaf courtyard ground
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xe6d6c0,
    map: tex.groundColor,
    bumpMap: tex.groundBump,
    bumpScale: 0.06,
    roughnessMap: tex.groundRoughness,
    roughness: 0.9,
    metalness: 0.03,
  });
  materials.push(groundMat);

  const groundGeo = new THREE.PlaneGeometry(165, 165);
  geometries.push(groundGeo);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle sunlit sparring clearing dust ring (blended warm earth, no grey slabs)
  const clearingRingGeo = new THREE.RingGeometry(0.1, 8.8, 48);
  const clearingRingMat = new THREE.MeshBasicMaterial({
    color: 0xc99c62,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  geometries.push(clearingRingGeo);
  materials.push(clearingRingMat);
  const clearing = new THREE.Mesh(clearingRingGeo, clearingRingMat);
  clearing.rotation.x = -Math.PI / 2;
  clearing.position.y = 0.012;
  group.add(clearing);

  // Shared Architectural Materials matching the video palette
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.woodColor,
    bumpMap: tex.woodBump,
    bumpScale: 0.04,
    roughness: 0.8,
    metalness: 0.05,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b281c,
    map: tex.woodColor,
    bumpMap: tex.woodBump,
    bumpScale: 0.045,
    roughness: 0.85,
    metalness: 0.04,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.barkColor,
    bumpMap: tex.barkBump,
    bumpScale: 0.08,
    roughness: 0.92,
    metalness: 0.02,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xb5a896,
    map: tex.stoneColor,
    bumpMap: tex.stoneBump,
    bumpScale: 0.065,
    roughness: 0.88,
    metalness: 0.06,
  });
  const mossStoneMat = new THREE.MeshStandardMaterial({
    color: 0x8d8d76,
    map: tex.stoneColor,
    bumpMap: tex.stoneBump,
    bumpScale: 0.065,
    roughness: 0.92,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x26211f,
    roughness: 0.65,
    metalness: 0.22,
  });
  const crimsonWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c221d,
    roughness: 0.62,
    metalness: 0.1,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a359,
    roughness: 0.32,
    metalness: 0.82,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2a2422,
    roughness: 0.42,
    metalness: 0.78,
  });
  const strawMat = new THREE.MeshStandardMaterial({
    color: 0xc29855,
    roughness: 0.92,
    metalness: 0.02,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0x6b4d32,
    roughness: 0.9,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: tex.bannerColor,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  materials.push(
    woodMat,
    darkWoodMat,
    barkMat,
    stoneMat,
    mossStoneMat,
    roofMat,
    crimsonWoodMat,
    goldMat,
    ironMat,
    strawMat,
    ropeMat,
    bannerMat
  );

  // =========================================================================
  // 1. NORTH GRAND STONE STAIRCASE & CITADEL GATEHOUSE (z = -18.5)
  // =========================================================================
  const citadel = new THREE.Group();
  citadel.position.set(0, 0, -18.5);

  // Elevated stone terrace & wide stepped stone staircase descending into courtyard
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(22.0, 1.8, 8.2), mossStoneMat);
  terrace.position.set(0, 0.9, -1.2);
  terrace.castShadow = true;
  terrace.receiveShadow = true;
  citadel.add(terrace);

  // 7 wide mossy stone steps
  for (let s = 0; s < 7; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.26, 0.62), stoneMat);
    step.position.set(0, 0.13 + s * 0.25, 6.4 - s * 0.58);
    step.receiveShadow = true;
    step.castShadow = true;
    citadel.add(step);
  }

  // Natural sunken mossy flagstones leading from sparring clearing toward staircase
  for (let p = 0; p < 5; p++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8 + (p % 2) * 0.5, 0.06, 1.15), mossStoneMat);
    slab.position.set((p % 2 === 0 ? -0.18 : 0.2), 0.02, 7.6 + p * 1.45);
    slab.rotation.y = (p % 2 === 0 ? 1 : -1) * 0.04;
    slab.receiveShadow = true;
    citadel.add(slab);
  }

  // Stepped Stone Retaining Walls flanking the Gatehouse & Staircase
  [-8.2, 8.2].forEach((wx) => {
    const flankWall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 2.5, 1.4), mossStoneMat);
    flankWall.position.set(wx, 1.25, 3.2);
    flankWall.castShadow = true;
    flankWall.receiveShadow = true;
    citadel.add(flankWall);
  });
  [-4.4, 4.4].forEach((bx) => {
    const stairBanister = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.2, 4.6), stoneMat);
    stairBanister.position.set(bx, 0.85, 4.6);
    stairBanister.rotation.x = 0.34;
    stairBanister.castShadow = true;
    citadel.add(stairBanister);
  });

  // Gatehouse Timber Framing, Open Center Arch & Dark Tiled Swept Roofs
  [-5.2, -2.5, 2.5, 5.2].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.8, 8), crimsonWoodMat);
    pillar.position.set(px, 4.1, 1.2);
    pillar.castShadow = true;
    const backPillar = pillar.clone();
    backPillar.position.z = -1.6;
    citadel.add(pillar, backPillar);
  });

  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.4, 3.0), darkWoodMat);
  wallLeft.position.set(-4.1, 3.9, -0.2);
  wallLeft.castShadow = true;
  const wallRight = wallLeft.clone();
  wallRight.position.x = 4.1;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.82, 3.3), crimsonWoodMat);
  lintel.position.set(0, 5.95, -0.2);
  lintel.castShadow = true;

  // Recessed Timber Citadel Double Doors & Warm Threshold (replacing pitch black box)
  const doorBacking = new THREE.Mesh(new THREE.BoxGeometry(5.0, 4.1, 0.6), darkWoodMat);
  doorBacking.position.set(0, 3.85, -1.1);
  [-1.22, 1.22].forEach((dx) => {
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.9, 0.24), crimsonWoodMat);
    doorLeaf.position.set(dx, 3.75, -0.78);
    doorLeaf.castShadow = true;
    const bossRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 6, 14), goldMat);
    bossRing.position.set(dx * 0.65, 3.65, -0.64);
    citadel.add(doorLeaf, bossRing);
  });

  // Symmetrical Gabled Dual-Tier Japanese Irimoya Citadel Roof (clean pitched slopes, zero skew!)
  const makeGabledTier = (width: number, depth: number, yBase: number, peakH: number) => {
    const tier = new THREE.Group();
    tier.position.set(0, yBase, -0.2);

    const eaveFascia = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, depth), darkWoodMat);
    eaveFascia.castShadow = true;
    tier.add(eaveFascia);

    // Front & back symmetrical pitched roof slopes
    const slopeAngle = Math.atan2(peakH, depth * 0.5);
    const slopeDepth = Math.hypot(depth * 0.54, peakH);
    const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.22, slopeDepth), roofMat);
    frontSlope.position.set(0, peakH * 0.52, depth * 0.24);
    frontSlope.rotation.x = slopeAngle;
    frontSlope.castShadow = true;

    const backSlope = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.22, slopeDepth), roofMat);
    backSlope.position.set(0, peakH * 0.52, -depth * 0.24);
    backSlope.rotation.x = -slopeAngle;
    backSlope.castShadow = true;

    // Upturned outer corner eave tips
    [-width * 0.52, width * 0.52].forEach((ex) => {
      [-depth * 0.48, depth * 0.48].forEach((ez) => {
        const cornerTip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.72), roofMat);
        cornerTip.position.set(ex, 0.14, ez);
        cornerTip.rotation.z = ex > 0 ? 0.24 : -0.24;
        tier.add(cornerTip);
      });
    });

    // Timber gable pediment & ridge beam
    const gableCore = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, peakH * 0.85, depth * 0.52), darkWoodMat);
    gableCore.position.y = peakH * 0.4;
    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.85, 0.32, 0.44), roofMat);
    ridgeBeam.position.y = peakH + 0.08;
    tier.add(frontSlope, backSlope, gableCore, ridgeBeam);

    return tier;
  };

  const lowerRoofTier = makeGabledTier(15.2, 5.4, 6.42, 1.38);
  const upperStory = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.25, 3.2), darkWoodMat);
  upperStory.position.set(0, 7.95, -0.2);
  const upperRoofTier = makeGabledTier(10.8, 3.8, 8.6, 1.15);
  [-5.6, 5.6].forEach((ox) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 5), goldMat);
    horn.position.set(ox, 10.05, -0.2);
    citadel.add(horn);
  });

  // Hanging Crimson Clan Banners on Gatehouse Flanks
  [-3.8, 3.8].forEach((bx) => {
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.5), bannerMat);
    ban.position.set(bx, 4.45, 1.55);
    citadel.add(ban);
  });

  citadel.add(wallLeft, wallRight, lintel, doorBacking, lowerRoofTier, upperStory, upperRoofTier);
  group.add(citadel);
  colliderMeshes.push(terrace, wallLeft, wallRight, lowerRoofTier);
  addBoxObstacle(obstacles, 0, -16.8, 10.8, 4.4);

  // =========================================================================
  // 2. WEST & EAST 2-TIER WOODEN WATCHTOWERS
  // =========================================================================
  const westTower = makeWatchtower(darkWoodMat, roofMat, bannerMat, goldMat);
  westTower.position.set(-14.2, 0, -12.8);
  westTower.rotation.y = 0.25;
  group.add(westTower);
  colliderMeshes.push(westTower);
  addBoxObstacle(obstacles, -14.2, -12.8, 2.0, 2.0);

  const eastTower = makeWatchtower(darkWoodMat, roofMat, bannerMat, goldMat);
  eastTower.position.set(14.2, 0, -12.2);
  eastTower.rotation.y = -0.32;
  group.add(eastTower);
  colliderMeshes.push(eastTower);
  addBoxObstacle(obstacles, 14.2, -12.2, 2.0, 2.0);

  // =========================================================================
  // 3. THREE STRAW/WOOD TRAINING DUMMIES ON THE WEST FLANK
  // =========================================================================
  [-3.4, 0, 3.4].forEach((dz) => {
    const dummyTarget = makeTrainingDummy(woodMat, strawMat, ropeMat);
    dummyTarget.position.set(-12.6, 0, dz);
    dummyTarget.rotation.y = Math.PI * 0.48;
    group.add(dummyTarget);
    colliderMeshes.push(dummyTarget);
    addBoxObstacle(obstacles, -12.6, dz, 0.72, 0.72);
  });

  // Low Western Stone Retaining Wall behind the Dummies
  const westWall = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.65, 16.5), mossStoneMat);
  westWall.position.set(-15.5, 0.825, -1.5);
  westWall.castShadow = true;
  westWall.receiveShadow = true;
  group.add(westWall);
  colliderMeshes.push(westWall);
  addBoxObstacle(obstacles, -15.5, -1.5, 0.85, 8.4);

  // =========================================================================
  // 4. EAST TIMBER PALISADE FENCE, WEAPON RACKS, BARRELS & DUNGEON GATE
  // =========================================================================
  const palisadeNorth = makePalisadeSegment(darkWoodMat, 8.2, 3.6);
  palisadeNorth.position.set(16.2, 0, -7.2);
  palisadeNorth.rotation.y = Math.PI / 2;
  group.add(palisadeNorth);
  colliderMeshes.push(palisadeNorth);
  addBoxObstacle(obstacles, 16.2, -7.2, 0.6, 4.2);

  const palisadeSouth = makePalisadeSegment(darkWoodMat, 9.0, 3.5);
  palisadeSouth.position.set(16.2, 0, 7.8);
  palisadeSouth.rotation.y = Math.PI / 2;
  group.add(palisadeSouth);
  colliderMeshes.push(palisadeSouth);
  addBoxObstacle(obstacles, 16.2, 7.8, 0.6, 4.6);

  // West Palisade Section (south of dummies)
  const palisadeWestSouth = makePalisadeSegment(darkWoodMat, 7.8, 3.4);
  palisadeWestSouth.position.set(-15.8, 0, 10.6);
  palisadeWestSouth.rotation.y = Math.PI / 2;
  group.add(palisadeWestSouth);
  colliderMeshes.push(palisadeWestSouth);
  addBoxObstacle(obstacles, -15.8, 10.6, 0.6, 4.0);

  // Weapon Racks & Barrel Clusters on East & Southeast Flanks (matching 00:03-00:05)
  [
    [13.4, -5.8, -0.25],
    [13.4, 5.8, 0.25],
  ].forEach(([rx, rz, rot]) => {
    const rack = makeWeaponRackWithWeapons(woodMat, ironMat);
    rack.position.set(rx, 0, rz);
    rack.rotation.y = rot;
    group.add(rack);
    colliderMeshes.push(rack);
    addBoxObstacle(obstacles, rx, rz, 0.55, 1.25);
  });

  [
    [12.8, 9.2],
    [-12.2, 11.4],
  ].forEach(([bx, bz]) => {
    const barrels = makeBarrelCluster(woodMat, ironMat);
    barrels.position.set(bx, 0, bz);
    group.add(barrels);
    colliderMeshes.push(barrels);
    addBoxObstacle(obstacles, bx, bz, 0.9, 0.9);
  });

  // Low South Foreground Rustic Log Railing (framed edges, center open for player spawn & camera)
  [-9.5, 9.5].forEach((fx) => {
    const rail = makePalisadeSegment(darkWoodMat, 7.5, 1.25);
    rail.position.set(fx, 0, 16.5);
    group.add(rail);
    colliderMeshes.push(rail);
    addBoxObstacle(obstacles, fx, 16.5, 3.8, 0.55);
  });

  // =========================================================================
  // 5. STONE LANTERNS & TALL CRIMSON WAR BANNERS
  // =========================================================================
  // Keep max 2 PointLights total for fast WebGL performance
  const lanternCoords: Array<[number, number, boolean]> = [
    [-4.6, -11.4, true],
    [4.6, -11.4, false],
    [-10.8, 6.2, false],
    [10.8, 6.2, true],
    [12.2, -2.8, false],
    [12.2, 2.8, false],
  ];
  lanternCoords.forEach(([lx, lz, addPt]) => {
    const { group: lan, flame } = makeStoneLantern(stoneMat, 0xffaa3b, !isSoftwareGl && addPt);
    lan.position.set(lx, 0, lz);
    group.add(lan);
    colliderMeshes.push(lan);
    torchFlames.push(flame);
    addBoxObstacle(obstacles, lx, lz, 0.62, 0.62);
  });

  [
    [-9.5, -13.5, 0.25],
    [9.5, -13.5, -0.25],
    [13.8, -9.2, -0.85],
    [-14.2, 6.4, 0.9],
  ].forEach(([bx, bz, rot]) => {
    const pole = makeWarBannerPole(darkWoodMat, bannerMat, goldMat, 5.5);
    pole.position.set(bx, 0, bz);
    pole.rotation.y = rot;
    group.add(pole);
  });

  // =========================================================================
  // 6. EAST DUNGEON GATEWAY ARCH (integrated seamlessly into East Palisade)
  // =========================================================================
  const gatePos = new THREE.Vector3(17.8, 0, 0);
  const gateGrp = new THREE.Group();
  gateGrp.position.copy(gatePos);
  gateGrp.rotation.y = Math.PI / 2;

  [-2.2, 2.2].forEach((gx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.9, 10), crimsonWoodMat);
    post.position.set(gx, 2.45, 0);
    post.castShadow = true;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.95), stoneMat);
    plinth.position.set(gx, 0.275, 0);
    gateGrp.add(post, plinth);
  });
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 0.65), crimsonWoodMat);
  topBeam.position.y = 4.9;
  const gateRoof = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.3, 1.35), roofMat);
  gateRoof.position.y = 5.25;
  gateGrp.add(topBeam, gateRoof);
  group.add(gateGrp);
  colliderMeshes.push(gateGrp);
  addBoxObstacle(obstacles, 17.8, -2.2, 0.55, 0.55);
  addBoxObstacle(obstacles, 17.8, 2.2, 0.55, 0.55);

  const portalGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 3.9),
    new THREE.MeshBasicMaterial({
      color: dungeonUnlocked ? 0xea580c : 0x57483c,
      transparent: true,
      opacity: dungeonUnlocked ? 0.48 : 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  portalGlow.position.set(17.8, 2.0, 0);
  portalGlow.rotation.y = Math.PI / 2;
  group.add(portalGlow);

  // =========================================================================
  // 7. INSTANCED FALLEN AUTUMN LEAVES ON THE COURTYARD EARTH
  // =========================================================================
  const fallenLeafGeo = new THREE.PlaneGeometry(0.24, 0.15);
  const fallenLeafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  geometries.push(fallenLeafGeo);
  materials.push(fallenLeafMat);

  const leafCount = 190;
  const leafInst = new THREE.InstancedMesh(fallenLeafGeo, fallenLeafMat, leafCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const leafPalette = [0xc86428, 0xd98236, 0x9e441c, 0xe0963e, 0x85391a];
  for (let i = 0; i < leafCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = 1.6 + Math.sqrt((i + 1) / leafCount) * 14.5;
    dummy.position.set(Math.cos(a) * r, 0.016, Math.sin(a) * r);
    dummy.rotation.set(-Math.PI / 2, 0, i * 1.13);
    const sc = 0.75 + (i % 5) * 0.22;
    dummy.scale.set(sc, sc, 1);
    dummy.updateMatrix();
    leafInst.setMatrixAt(i, dummy.matrix);
    color.setHex(leafPalette[i % leafPalette.length]);
    leafInst.setColorAt(i, color);
  }
  leafInst.computeBoundingSphere();
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  group.add(leafInst);

  // =========================================================================
  // 8. AUTUMN MAPLE & CONIFER PINE GROVE + WILD GRASS TUFTS + SCULPTED RIDGES
  // =========================================================================
  const rockGeo = new THREE.DodecahedronGeometry(1.5, 1);
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.48, 5.6, 8);
  const branchGeo = new THREE.CylinderGeometry(0.08, 0.17, 2.7, 6);
  const canopyGeo = new THREE.IcosahedronGeometry(1.55, 1);
  const pineGeo = new THREE.ConeGeometry(2.15, 3.6, 9);
  const grassBladeGeo = new THREE.ConeGeometry(0.055, 0.52, 4);
  grassBladeGeo.translate(0, 0.26, 0);
  geometries.push(rockGeo, trunkGeo, branchGeo, canopyGeo, pineGeo, grassBladeGeo);

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x61564a,
    map: tex.stoneColor,
    bumpMap: tex.stoneBump,
    bumpScale: 0.05,
    roughness: 0.92,
    metalness: 0.03,
  });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.02 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2c3b22, roughness: 0.9, metalness: 0.02 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02 });
  materials.push(rockMat, leafMat, pineMat, grassMat);

  const mapleCount = 24;
  const pineCount = 14;
  const rockCount = 24;
  const grassCount = 220;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, mapleCount + pineCount);
  const branchInst = new THREE.InstancedMesh(branchGeo, barkMat, mapleCount * 2);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, leafMat, mapleCount * 5);
  const pineInst = new THREE.InstancedMesh(pineGeo, pineMat, pineCount * 3);
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const grassInst = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassCount);
  trunkInst.castShadow = true;
  canopyInst.castShadow = true;
  pineInst.castShadow = true;

  const grassPalette = [0x4b5c2d, 0x627035, 0x766d34, 0x3e4d24];
  for (let g = 0; g < grassCount; g++) {
    const a = (g * 2.39996) % (Math.PI * 2);
    const dist = 12.6 + (g % 9) * 1.45;
    dummy.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    dummy.rotation.set(((g % 5) - 2) * 0.14, a + g, ((g % 3) - 1) * 0.16);
    const gs = 0.72 + (g % 4) * 0.24;
    dummy.scale.set(gs, gs * (0.85 + (g % 3) * 0.2), gs);
    dummy.updateMatrix();
    grassInst.setMatrixAt(g, dummy.matrix);
    color.setHex(grassPalette[g % grassPalette.length]);
    grassInst.setColorAt(g, color);
  }
  grassInst.computeBoundingSphere();
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  for (let i = 0; i < mapleCount; i++) {
    const angle = (i / mapleCount) * Math.PI * 2 + 0.08;
    const dist = 23.0 + (i % 4) * 3.2;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    const sc = 0.95 + (i % 5) * 0.14;
    const leanX = Math.sin(i * 1.7) * 0.12;
    const leanZ = Math.cos(i * 2.1) * 0.11;

    dummy.position.set(tx, 2.5 * sc, tz);
    dummy.rotation.set(leanX, angle, leanZ);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx + Math.cos(angle) * 0.72 * sc, 4.3 * sc, tz + Math.sin(angle) * 0.72 * sc);
    dummy.rotation.set(0.62, angle, 0.42);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    branchInst.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(tx - Math.cos(angle) * 0.65 * sc, 4.7 * sc, tz - Math.sin(angle) * 0.65 * sc);
    dummy.rotation.set(-0.56, angle + 1.2, -0.38);
    dummy.scale.set(sc * 0.9, sc * 0.9, sc * 0.9);
    dummy.updateMatrix();
    branchInst.setMatrixAt(i * 2 + 1, dummy.matrix);

    const basePalette = i % 3 === 0 ? 0xd47124 : i % 2 === 0 ? 0xb4481c : 0xe38f34;
    const crownOffsets: Array<[number, number, number, number, number]> = [
      [0, 5.7 * sc, 0, 1.35, 0.65],
      [Math.cos(angle) * 1.45 * sc, 5.0 * sc, Math.sin(angle) * 1.45 * sc, 1.15, 0.58],
      [-Math.cos(angle) * 1.3 * sc, 6.2 * sc, -Math.sin(angle) * 1.3 * sc, 1.1, 0.56],
      [Math.sin(angle) * 1.2 * sc, 5.5 * sc, -Math.cos(angle) * 1.2 * sc, 0.95, 0.54],
      [-Math.sin(angle) * 1.1 * sc, 6.7 * sc, Math.cos(angle) * 1.1 * sc, 0.88, 0.52],
    ];
    crownOffsets.forEach(([ox, oy, oz, sx, sy], cIdx) => {
      dummy.position.set(tx + ox, oy, tz + oz);
      dummy.rotation.set(0.35 * cIdx, angle + cIdx * 1.1, 0.25 * cIdx);
      dummy.scale.set(sc * sx, sc * sy, sc * sx * 0.95);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(i * 5 + cIdx, dummy.matrix);
      color.setHex(basePalette).offsetHSL((cIdx % 3) * 0.015 - 0.015, 0, (cIdx % 2) * 0.04 - 0.02);
      canopyInst.setColorAt(i * 5 + cIdx, color);
    });
  }

  for (let p = 0; p < pineCount; p++) {
    const angle = (p / pineCount) * Math.PI * 2 + 0.22;
    const dist = 25.5 + (p % 3) * 3.8;
    const px = Math.cos(angle) * dist;
    const pz = Math.sin(angle) * dist;
    const sc = 1.05 + (p % 4) * 0.18;

    dummy.position.set(px, 3.2 * sc, pz);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(sc * 0.9, sc * 1.35, sc * 0.9);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(mapleCount + p, dummy.matrix);

    [4.2, 5.8, 7.3].forEach((py, tierIdx) => {
      const tScale = 1.0 - tierIdx * 0.22;
      dummy.position.set(px, py * sc, pz);
      dummy.rotation.set(0, angle + tierIdx * 0.7, 0);
      dummy.scale.set(sc * tScale, sc * 0.92, sc * tScale);
      dummy.updateMatrix();
      pineInst.setMatrixAt(p * 3 + tierIdx, dummy.matrix);
    });
  }

  trunkInst.computeBoundingSphere();
  branchInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  pineInst.computeBoundingSphere();
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;

  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 2 + 0.15;
    const dist = 21.5 + (i % 3) * 2.4;
    const rx = Math.cos(angle) * dist;
    const rz = Math.sin(angle) * dist;
    const sc = 0.95 + (i % 4) * 0.25;
    dummy.position.set(rx, 0.72 * sc, rz);
    dummy.rotation.set(i * 0.3, angle, i * 0.2);
    dummy.scale.set(sc * 1.35, sc * 0.92, sc);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.computeBoundingSphere();
  group.add(trunkInst, branchInst, canopyInst, pineInst, rockInst);

  // Sculpted Distant Mountain Ridgeline Ring (broad jagged horizon crags, never sharp cones)
  const ridgeGeo = new THREE.CylinderGeometry(86, 94, 24, 56, 4, true);
  const rPos = ridgeGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i);
    const vy = rPos.getY(i);
    const vz = rPos.getZ(i);
    if (vy > 0) {
      const ang = Math.atan2(vz, vx);
      const ridgeH =
        Math.sin(ang * 5 + 0.4) * 6.5 +
        Math.cos(ang * 11 - 0.8) * 3.8 +
        Math.sin(ang * 19) * 2.1;
      rPos.setY(i, 7.5 + ridgeH);
      const radNoise = 1 + Math.sin(ang * 9) * 0.07;
      rPos.setX(i, vx * radNoise);
      rPos.setZ(i, vz * radNoise);
    } else {
      rPos.setY(i, -2);
    }
  }
  ridgeGeo.computeVertexNormals();
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x6b5645,
    roughness: 0.97,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  geometries.push(ridgeGeo);
  materials.push(ridgeMat);
  const mountainRidge = new THREE.Mesh(ridgeGeo, ridgeMat);
  group.add(mountainRidge);

  const farRidgeGeo = new THREE.CylinderGeometry(102, 108, 34, 48, 3, true);
  const frPos = farRidgeGeo.attributes.position;
  for (let i = 0; i < frPos.count; i++) {
    const vx = frPos.getX(i);
    const vy = frPos.getY(i);
    const vz = frPos.getZ(i);
    if (vy > 0) {
      const ang = Math.atan2(vz, vx);
      const ridgeH = Math.cos(ang * 4 + 1.1) * 9.5 + Math.sin(ang * 9) * 4.5;
      frPos.setY(i, 12.5 + ridgeH);
    } else {
      frPos.setY(i, -3);
    }
  }
  farRidgeGeo.computeVertexNormals();
  const farRidgeMat = new THREE.MeshStandardMaterial({
    color: 0x876c54,
    roughness: 0.98,
    metalness: 0.01,
    side: THREE.DoubleSide,
  });
  geometries.push(farRidgeGeo);
  materials.push(farRidgeMat);
  const farMountainRidge = new THREE.Mesh(farRidgeGeo, farRidgeMat);
  group.add(farMountainRidge);

  // Warm Golden Perimeter Valley Mist Discs
  const mistGeo = new THREE.CircleGeometry(8.5, 16);
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    color: 0xc2986b,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  geometries.push(mistGeo);
  materials.push(mistMat);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(Math.cos(a) * 25, 0.16, Math.sin(a) * 25);
    group.add(m);
  }

  // Drifting Golden-Hour Sun Dust & Floating Embers
  const ambientMotes = makeAmbientMotes(38, 0xffd084, 18, -16, 18);
  geometries.push(ambientMotes.mesh.geometry);
  materials.push(ambientMotes.mesh.material as THREE.Material);
  group.add(ambientMotes.mesh);

  return {
    group,
    obstacles,
    bounds: { minX: -14.4, maxX: 15.2, minZ: -12.0, maxZ: 15.6 },
    colliderMeshes,
    dungeonGatePos: gatePos,
    dungeonGateGlow: portalGlow,
    torchFlames,
    ambientMotes,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

/**
 * First Demon Dungeon harmonized with the reference video's warm umber/ember/crimson dark-fantasy palette.
 */
export function createDungeonWorld(
  tex: ProceduralTextureSet,
  isSoftwareGl = false
): WorldBuildResult {
  const group = new THREE.Group();
  const obstacles: ObstacleBox[] = [];
  const colliderMeshes: THREE.Object3D[] = [];
  const torchFlames: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const mistTex = makeSoftMistTexture();
  textures.push(mistTex);

  const skyDome = makeSkyDome(tex.dungeonSky);
  geometries.push(skyDome.geometry);
  materials.push(skyDome.material as THREE.Material);
  group.add(skyDome);

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x7d624c,
    map: tex.groundColor,
    bumpMap: tex.groundBump,
    bumpScale: 0.06,
    roughnessMap: tex.groundRoughness,
    roughness: 0.9,
    metalness: 0.05,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x615247,
    map: tex.stoneColor,
    bumpMap: tex.stoneBump,
    bumpScale: 0.065,
    roughness: 0.9,
    metalness: 0.1,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0x857363,
    map: tex.stoneColor,
    bumpMap: tex.stoneBump,
    bumpScale: 0.05,
    roughness: 0.84,
    metalness: 0.14,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: tex.bannerColor,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const runeMat = new THREE.MeshBasicMaterial({
    map: tex.runeCircle,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  materials.push(floorMat, wallMat, trimStoneMat, bannerMat, runeMat);

  const floorGeo = new THREE.PlaneGeometry(150, 170);
  geometries.push(floorGeo);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Dark Scorched Autumn Forest Entrance flanking the Gate
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x2a1b14, roughness: 0.92 });
  const scorchedLeafMat = new THREE.MeshStandardMaterial({ color: 0x6b2817, roughness: 0.85 });
  materials.push(barkMat, scorchedLeafMat);

  const dTrunkGeo = new THREE.CylinderGeometry(0.24, 0.44, 5.4, 7);
  const dCrownGeo = new THREE.IcosahedronGeometry(1.9, 1);
  geometries.push(dTrunkGeo, dCrownGeo);

  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 19 + Math.floor(i / 2) * 3.0;
    const x = side * (9.2 + (i % 3) * 1.5);
    const trunk = new THREE.Mesh(dTrunkGeo, barkMat);
    trunk.position.set(x, 2.7, z);
    trunk.rotation.z = side * -0.08;
    const crown1 = new THREE.Mesh(dCrownGeo, scorchedLeafMat);
    crown1.position.set(x, 5.5, z);
    crown1.scale.set(1.4, 0.48, 1.3);
    const crown2 = new THREE.Mesh(dCrownGeo, scorchedLeafMat);
    crown2.position.set(x - side * 0.9, 4.7, z + 0.6);
    crown2.scale.set(1.05, 0.42, 1.0);
    group.add(trunk, crown1, crown2);
  }

  const addWall = (x: number, z: number, w: number, h: number, d: number) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    geometries.push(geo);
    const m = new THREE.Mesh(geo, wallMat);
    m.position.set(x, h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    colliderMeshes.push(m);
    addBoxObstacle(obstacles, x, z, w / 2, d / 2);
  };

  // Entrance Jambs & Corniced Lintel
  addWall(-9.5, 17, 11, 5.6, 1.9);
  addWall(9.5, 17, 11, 5.6, 1.9);
  const entryLintel = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.25, 2.3), wallMat);
  entryLintel.position.set(0, 5.4, 17);
  const entryCornice = new THREE.Mesh(new THREE.BoxGeometry(30.4, 0.42, 2.6), trimStoneMat);
  entryCornice.position.set(0, 6.05, 17);
  group.add(entryLintel, entryCornice);

  // Outer Dungeon Hall Side Walls + Buttress Ribs
  addWall(-14.5, 7, 1.8, 5.4, 20);
  addWall(14.5, 7, 1.8, 5.4, 20);
  [-13.4, 13.4].forEach((bx) => {
    [12, 7, 2].forEach((bz) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.75, 5.6, 1.05), trimStoneMat);
      rib.position.set(bx, 2.8, bz);
      group.add(rib);
    });
  });

  // Mid Choke Gate + Cornice
  addWall(-9.8, -3, 10.6, 5.6, 1.9);
  addWall(9.8, -3, 10.6, 5.6, 1.9);
  const midLintel = new THREE.Mesh(new THREE.BoxGeometry(11.8, 1.2, 2.2), wallMat);
  midLintel.position.set(0, 5.4, -3);
  const midCornice = new THREE.Mesh(new THREE.BoxGeometry(30.4, 0.4, 2.5), trimStoneMat);
  midCornice.position.set(0, 6.0, -3);
  group.add(midLintel, midCornice);

  // Boss Sanctum Side & Back Walls + Buttresses + Ruined Sanctum Pillars + War Banners
  addWall(-16.5, -20.5, 1.8, 6.6, 35);
  addWall(16.5, -20.5, 1.8, 6.6, 35);
  addWall(0, -38.5, 34.8, 6.8, 2.2);

  [-15.3, 15.3].forEach((bx) => {
    [-11, -18, -25, -32].forEach((bz) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.8, 1.2), trimStoneMat);
      rib.position.set(bx, 3.4, bz);
      group.add(rib);
    });
  });

  [-7.5, 7.5].forEach((bx) => {
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), bannerMat);
    ban.position.set(bx, 4.2, -37.2);
    group.add(ban);
  });

  [
    [-10.5, -16, 4.8],
    [10.5, -16, 4.8],
    [-10.5, -31, 5.2],
    [10.5, -31, 5.2],
  ].forEach(([px, pz, ph]) => {
    const p = makeRuinedPillar(wallMat, ph);
    p.position.set(px, 0, pz);
    group.add(p);
    colliderMeshes.push(p);
    addBoxObstacle(obstacles, px, pz, 0.72, 0.72);
  });

  // Warm Ember Torch Sconces along halls & Sanctum (max 2 PointLights)
  const torchCoords: Array<[number, number, boolean]> = [
    [-4.5, 17, true],
    [4.5, 17, false],
    [-12.5, 7, false],
    [12.5, 7, false],
    [-5.0, -3, false],
    [5.0, -3, false],
    [-13.5, -18, true],
    [13.5, -18, false],
    [-13.5, -31, false],
    [13.5, -31, false],
  ];
  torchCoords.forEach(([lx, lz, addPt]) => {
    const { group: lan, flame } = makeStoneLantern(wallMat, 0xff7b2e, !isSoftwareGl && addPt);
    lan.position.set(lx, 0, lz);
    group.add(lan);
    colliderMeshes.push(lan);
    torchFlames.push(flame);
    addBoxObstacle(obstacles, lx, lz, 0.6, 0.6);
  });

  // Glowing Ember Boss Rune Dais in the Sanctum
  const bossRune = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), runeMat);
  bossRune.rotation.x = -Math.PI / 2;
  bossRune.position.set(0, 0.03, -24);
  group.add(bossRune);

  // Subtle Scorched Ember Floor Mist
  const mistGeo = new THREE.CircleGeometry(8.5, 16);
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    color: 0x5c2c1e,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  geometries.push(mistGeo);
  materials.push(mistMat);
  [
    [0, -24],
    [-9, -32],
    [9, -32],
    [0, 25],
  ].forEach(([mx, mz]) => {
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(mx, 0.14, mz);
    group.add(m);
  });

  // Drifting Ember Sparks
  const ambientMotes = makeAmbientMotes(38, 0xff7a2e, 14, -36, 30);
  geometries.push(ambientMotes.mesh.geometry);
  materials.push(ambientMotes.mesh.material as THREE.Material);
  group.add(ambientMotes.mesh);

  return {
    group,
    obstacles,
    bounds: { minX: -15.0, maxX: 15.0, minZ: -37.0, maxZ: 32.0 },
    colliderMeshes,
    torchFlames,
    ambientMotes,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
