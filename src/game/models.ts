import * as THREE from 'three';
import type { PlayerAvatarProfile } from './avatarPhoto';
import { GEAR_CATALOG } from './constants';
import type { EnemyKind, EquippedGear, StageId } from './types';

export interface ArticulatedActorRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm?: THREE.Group;
  rightForearm?: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin?: THREE.Group;
  rightShin?: THREE.Group;
  cloak?: THREE.Mesh;
  cloakStrips?: THREE.Mesh[];
  auraCore?: THREE.Mesh;
  jawPivot?: THREE.Group;
  archetype?: 'hero' | EnemyKind;
  weaponGroup?: THREE.Group;
  woodSwordMesh?: THREE.Group;
  steelSwordMesh?: THREE.Group;
  coatMat?: THREE.MeshStandardMaterial;
  mantleMat?: THREE.MeshStandardMaterial;
  trimMat?: THREE.MeshStandardMaterial;
  skinMat?: THREE.MeshStandardMaterial;
  hairMat?: THREE.MeshStandardMaterial;
  facePlate?: THREE.Mesh;
  defaultEyesGroup?: THREE.Group;
  hatSlots?: {
    ronin_kasa: THREE.Group;
    wolf_mask: THREE.Group;
    warlord_jingasa: THREE.Group;
  };
  slashArc?: THREE.Mesh;
  telegraphRing?: THREE.Mesh;
  hitFlashMeshes: THREE.Mesh[];
  contactShadow: THREE.Mesh;
}

export interface TreasureChestRig {
  root: THREE.Group;
  lidPivot: THREE.Group;
  glowBeam: THREE.Mesh;
  coreGem: THREE.Mesh;
}

function makeContactShadow(tex: THREE.Texture, radius = 0.85): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.018;
  return mesh;
}

function makeWoodenBokken(bladeLen = 1.14): THREE.Group {
  const grp = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xa47449,
    roughness: 0.62,
    metalness: 0.04,
  });
  const wrapMat = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    roughness: 0.82,
    metalness: 0.05,
  });

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.28, 8), wrapMat);
  hilt.position.y = -0.14;
  grp.add(hilt);

  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.024, 12), woodMat);
  guard.position.y = 0.01;
  grp.add(guard);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.036, 0);
  bladeShape.quadraticCurveTo(0.052, bladeLen * 0.55, 0.018, bladeLen);
  bladeShape.lineTo(-0.012, bladeLen * 0.94);
  bladeShape.quadraticCurveTo(0.016, bladeLen * 0.52, 0, 0);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 1,
  });
  bladeGeo.center();
  const blade = new THREE.Mesh(bladeGeo, woodMat);
  blade.position.y = bladeLen * 0.5 + 0.02;
  blade.rotation.y = Math.PI / 2;
  blade.castShadow = true;
  grp.add(blade);
  return grp;
}

function makeKatana(bladeLen = 1.2, bladeColor = 0xdbe4ee, glowColor = 0x000000): THREE.Group {
  const grp = new THREE.Group();

  const hilt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.027, 0.28, 8),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.82, metalness: 0.1 })
  );
  hilt.position.y = -0.14;
  grp.add(hilt);

  const tsuba = new THREE.Mesh(
    new THREE.CylinderGeometry(0.074, 0.074, 0.024, 12),
    new THREE.MeshStandardMaterial({ color: 0xc29343, roughness: 0.28, metalness: 0.88 })
  );
  tsuba.position.y = 0.01;
  grp.add(tsuba);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.038, 0);
  bladeShape.quadraticCurveTo(0.058, bladeLen * 0.55, 0.018, bladeLen);
  bladeShape.lineTo(-0.012, bladeLen * 0.94);
  bladeShape.quadraticCurveTo(0.018, bladeLen * 0.52, 0, 0);

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.013,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 1,
  });
  bladeGeo.center();
  const bladeMat = new THREE.MeshPhysicalMaterial({
    color: bladeColor,
    roughness: 0.14,
    metalness: 0.95,
    clearcoat: 0.35,
    clearcoatRoughness: 0.12,
    emissive: glowColor,
    emissiveIntensity: glowColor ? 0.9 : 0,
  });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.y = bladeLen * 0.5 + 0.02;
  blade.rotation.y = Math.PI / 2;
  blade.castShadow = true;
  grp.add(blade);

  return grp;
}

function makeSlashArc(color = 0xe2f1ff): THREE.Mesh {
  const geo = new THREE.RingGeometry(1.15, 2.45, 28, 1, -Math.PI * 0.45, Math.PI * 0.9);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const arc = new THREE.Mesh(geo, mat);
  arc.rotation.x = -Math.PI / 2;
  arc.position.y = 1.05;
  return arc;
}

function makeTelegraphRing(radius = 1.4): THREE.Mesh {
  const geo = new THREE.RingGeometry(radius * 0.8, radius, 28);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(geo, mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  return ring;
}

function makeTatteredStrip(
  width: number,
  length: number,
  mat: THREE.Material,
  flareFactor = 0.25,
  curveBack = -0.1
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, length, 3, 5);
  // Shift pivot to top edge so rotation.x swings naturally from shoulders
  geo.translate(0, -length * 0.5, 0);
  const posAttr = geo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    const frac = Math.min(1, Math.max(0, -py / length));
    posAttr.setX(i, posAttr.getX(i) * (1 + frac * flareFactor));
    posAttr.setZ(i, curveBack * Math.sin(frac * Math.PI * 0.75) - frac * 0.04);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

/**
 * Hero 3D model adapted from Ren portrait & reference video (00:01-00:05):
 * - Sleek athletic fitted charcoal-indigo tunic & martial trousers (no bulky bell mantle hiding stance)
 * - Fitted collar wrap, leather cross-baldric, bronze belt buckle & hip scabbard
 * - Articulated upper arms/forearms, agile thighs/shins & wrapped martial boots
 * - Multi-lock windswept dark-brown hair & equippable Hats/Coats
 */
export function createHeroModel(shadowTex: THREE.Texture, clothBump?: THREE.Texture): ArticulatedActorRig {
  const root = new THREE.Group();
  const hitFlashMeshes: THREE.Mesh[] = [];
  const contactShadow = makeContactShadow(shadowTex, 0.84);
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e222b,
    bumpMap: clothBump ?? null,
    bumpScale: 0.022,
    roughness: 0.76,
    metalness: 0.06,
    sheen: 0.55,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0x5a6578),
    side: THREE.DoubleSide,
  });
  const mantleMat = new THREE.MeshPhysicalMaterial({
    color: 0x262c36,
    bumpMap: clothBump ?? null,
    bumpScale: 0.024,
    roughness: 0.68,
    metalness: 0.1,
    sheen: 0.62,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0x707e94),
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xb88846,
    roughness: 0.28,
    metalness: 0.86,
  });
  const darkPantsMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c22,
    bumpMap: clothBump ?? null,
    bumpScale: 0.014,
    roughness: 0.84,
    metalness: 0.05,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x472c1b, roughness: 0.52, metalness: 0.14 });
  const bootCuffMat = new THREE.MeshStandardMaterial({ color: 0x5c3a23, roughness: 0.56, metalness: 0.1 });
  const steelTrimMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.3, metalness: 0.84 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe3b896, roughness: 0.58, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3b2418, roughness: 0.68, metalness: 0.08 });

  // Sleek athletic torso (waist anchor at y=0.92)
  const torso = new THREE.Group();
  torso.position.y = 0.92;
  bodyPivot.add(torso);

  const torsoProfile = [
    new THREE.Vector2(0.01, -0.04),
    new THREE.Vector2(0.20, 0.0),
    new THREE.Vector2(0.17, 0.14),
    new THREE.Vector2(0.19, 0.28),
    new THREE.Vector2(0.24, 0.46),
    new THREE.Vector2(0.22, 0.59),
    new THREE.Vector2(0.10, 0.64),
  ];
  const chestGeo = new THREE.LatheGeometry(torsoProfile, 16);
  const chest = new THREE.Mesh(chestGeo, coatMat);
  chest.scale.set(1.04, 1, 0.78);
  chest.castShadow = true;
  torso.add(chest);
  hitFlashMeshes.push(chest);

  // Fitted V-neck opening & subtle bronze pendant
  const neckSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.098, 0.18, 10), skinMat);
  neckSkin.position.set(0, 0.63, 0.015);
  torso.add(neckSkin);

  const chestV = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.18, 4), skinMat);
  chestV.position.set(0, 0.51, 0.13);
  chestV.rotation.x = Math.PI;
  chestV.scale.set(0.88, 1, 0.32);
  torso.add(chestV);

  const amulet = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), trimMat);
  amulet.position.set(0, 0.47, 0.185);
  amulet.scale.set(0.85, 1.35, 0.45);
  torso.add(amulet);

  // Fitted short martial tunic hem (keeps knees & crouching stance sharp and unobstructed!)
  const tunicHem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.195, 0.24, 0.26, 14, 1, true, Math.PI * 0.15, Math.PI * 1.7),
    coatMat
  );
  tunicHem.position.set(0, -0.05, 0);
  tunicHem.scale.set(1.04, 1, 0.84);
  tunicHem.castShadow = true;
  torso.add(tunicHem);

  // Leather waist sash & forged bronze buckle + hip pouch
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.21, 0.11, 14), leatherMat);
  belt.position.y = 0.06;
  belt.scale.set(1.05, 1, 0.84);
  torso.add(belt);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.064, 0.036), trimMat);
  beltBuckle.position.set(0, 0.065, 0.185);
  torso.add(beltBuckle);

  const hipPouch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.095), bootCuffMat);
  hipPouch.position.set(0.215, 0.01, 0.06);
  hipPouch.rotation.z = -0.14;
  torso.add(hipPouch);

  // Cross-chest leather baldric & shoulder clasp
  const crossStrap = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.58, 0.33), leatherMat);
  crossStrap.position.set(0, 0.34, 0.01);
  crossStrap.rotation.z = 0.55;
  torso.add(crossStrap);

  const strapBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.056, 0.032), trimMat);
  strapBuckle.position.set(0.11, 0.46, 0.175);
  strapBuckle.rotation.z = 0.55;
  torso.add(strapBuckle);

  // Sleek fitted high collar & diagonal tunic chest lapel (no boxy protruding shoulder ring)
  const highCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.125, 0.14, 12, 1, true, Math.PI * 0.2, Math.PI * 1.6),
    mantleMat
  );
  highCollar.position.set(0, 0.62, -0.02);
  torso.add(highCollar);

  const upperVest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.232, 0.22, 14, 1, true),
    mantleMat
  );
  upperVest.position.set(0, 0.45, -0.005);
  upperVest.scale.set(1.04, 1, 0.8);
  upperVest.castShadow = true;
  torso.add(upperVest);
  hitFlashMeshes.push(upperVest);

  const vestTrim = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.011, 6, 20), trimMat);
  vestTrim.rotation.x = Math.PI / 2;
  vestTrim.position.set(0, 0.34, -0.005);
  vestTrim.scale.set(1.04, 0.8, 1);
  torso.add(vestTrim);

  // Slim waist-sash ribbons trailing lightly from behind the shoulders
  const stripCenter = makeTatteredStrip(0.14, 0.44, mantleMat, 0.15, -0.05);
  stripCenter.position.set(0, 0.46, -0.18);
  const stripLeft = makeTatteredStrip(0.09, 0.36, mantleMat, 0.12, -0.04);
  stripLeft.position.set(-0.1, 0.46, -0.16);
  stripLeft.rotation.z = -0.08;
  const stripRight = makeTatteredStrip(0.09, 0.36, mantleMat, 0.12, -0.04);
  stripRight.position.set(0.1, 0.46, -0.16);
  stripRight.rotation.z = 0.08;
  torso.add(stripCenter, stripLeft, stripRight);
  const cloakStrips = [stripCenter, stripLeft, stripRight];

  // Katana Scabbard angled across left hip
  const scabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.018, 1.04, 8), leatherMat);
  scabbard.position.set(-0.23, -0.03, -0.06);
  scabbard.rotation.x = 1.1;
  scabbard.rotation.z = 0.2;
  torso.add(scabbard);

  // Head + sculpted anime jaw, brows, eyes & 16-strand windswept dark-brown hair
  const head = new THREE.Group();
  head.position.y = 0.7;
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.162, 14, 12), skinMat);
  skull.position.y = 0.16;
  skull.scale.set(0.92, 1.04, 0.96);
  skull.castShadow = true;
  head.add(skull);
  hitFlashMeshes.push(skull);

  const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.122, 0.15, 6), skinMat);
  jaw.position.set(0, 0.055, 0.035);
  jaw.rotation.x = Math.PI;
  jaw.scale.set(0.86, 1, 0.84);
  head.add(jaw);

  const defaultEyesGroup = new THREE.Group();
  head.add(defaultEyesGroup);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.052, 0.044), skinMat);
  nose.position.set(0, 0.135, 0.158);
  nose.rotation.x = -0.22;
  defaultEyesGroup.add(nose);

  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x3b2314 });
  const browMat = new THREE.MeshBasicMaterial({ color: 0x26150c });

  [-1, 1].forEach((side) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.016), scleraMat);
    s.position.set(side * 0.053, 0.16, 0.145);
    const iris = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.018), irisMat);
    iris.position.set(side * 0.052, 0.16, 0.148);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.012, 0.02), browMat);
    brow.position.set(side * 0.054, 0.184, 0.148);
    brow.rotation.z = side * -0.14;
    defaultEyesGroup.add(s, iris, brow);
  });

  const earGeo = new THREE.SphereGeometry(0.032, 8, 8);
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 0.15, 0.14, -0.01);
    ear.scale.set(0.55, 1.15, 0.75);
    head.add(ear);
  });

  // Curved front face UV patch for seamless dynamic player photo face mapping
  const facePlateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.02,
    transparent: true,
    alphaTest: 0.04,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const facePlate = new THREE.Mesh(
    new THREE.SphereGeometry(0.169, 22, 18, Math.PI * 0.27, Math.PI * 0.46, Math.PI * 0.24, Math.PI * 0.50),
    facePlateMat
  );
  facePlate.position.y = 0.158;
  facePlate.scale.set(0.92, 1.04, 0.96);
  facePlate.visible = false;
  head.add(facePlate);
  hitFlashMeshes.push(facePlate);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.position.set(0, 0.195, -0.02);
  head.add(hairCap);

  const spikeGeo = new THREE.ConeGeometry(0.044, 0.2, 5);
  const hairSpikes: Array<[number, number, number, number, number, number, number]> = [
    // Natural backward-swept samurai crown & nape locks framing forehead cleanly above facePlate
    [0, 0.3, -0.08, 1.15, 0, 0, 1.05],
    [-0.08, 0.29, -0.07, 1.12, 0.24, 0.34, 0.96],
    [0.08, 0.29, -0.07, 1.12, -0.24, -0.34, 0.96],
    [-0.135, 0.25, 0.045, -1.25, 0.3, 0.52, 0.84],
    [0.135, 0.25, 0.045, -1.25, -0.3, -0.52, 0.84],
    [-0.052, 0.272, 0.13, -1.42, 0.12, 0.15, 0.72],
    [0.054, 0.272, 0.13, -1.42, -0.12, -0.15, 0.72],
    [0.0, 0.268, 0.135, -1.48, 0.04, 0.08, 0.68],
    [-0.13, 0.14, 0.05, -1.9, 0.4, 0.2, 0.82],
    [0.13, 0.14, 0.05, -1.9, -0.4, -0.2, 0.82],
    [-0.12, 0.15, -0.135, 1.65, 0.28, 0.35, 1.12],
    [0.12, 0.15, -0.135, 1.65, -0.28, -0.35, 1.12],
    [-0.055, 0.12, -0.158, 1.82, 0.12, 0.12, 1.18],
    [0.055, 0.12, -0.158, 1.82, -0.12, -0.12, 1.18],
    [0, 0.1, -0.165, 1.92, 0, 0, 1.24],
    [-0.08, 0.04, -0.145, 2.38, 0.16, 0.12, 1.14],
    [0.08, 0.04, -0.145, 2.38, -0.16, -0.12, 1.14],
    [0, 0.03, -0.155, 2.52, 0, 0, 1.2],
  ];
  hairSpikes.forEach(([x, y, z, rx, ry, rz, sc]) => {
    const sp = new THREE.Mesh(spikeGeo, hairMat);
    sp.position.set(x, y, z);
    sp.rotation.set(rx, ry, rz);
    sp.scale.setScalar(sc);
    head.add(sp);
  });

  // Equippable 3D Hat Slots on Head
  const kasaGroup = new THREE.Group();
  const kasaCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 0.18, 18),
    new THREE.MeshStandardMaterial({ color: 0xb9945a, roughness: 0.78, metalness: 0.06, side: THREE.DoubleSide })
  );
  kasaCone.position.set(0, 0.34, 0);
  const kasaRim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.015, 6, 24), leatherMat);
  kasaRim.rotation.x = Math.PI / 2;
  kasaRim.position.set(0, 0.25, 0);
  kasaGroup.add(kasaCone, kasaRim);
  kasaGroup.visible = false;
  head.add(kasaGroup);

  const wolfMaskGroup = new THREE.Group();
  const maskShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.145, 0.14, 10, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
    new THREE.MeshStandardMaterial({ color: 0x1e2028, roughness: 0.36, metalness: 0.72 })
  );
  maskShell.position.set(0, 0.12, 0.03);
  const maskCrest = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), trimMat);
  maskCrest.position.set(0, 0.27, 0.16);
  maskCrest.rotation.x = 0.25;
  wolfMaskGroup.add(maskShell, maskCrest);
  wolfMaskGroup.visible = false;
  head.add(wolfMaskGroup);

  const jingasaGroup = new THREE.Group();
  const jinDome = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.16, 14),
    new THREE.MeshStandardMaterial({ color: 0x261216, roughness: 0.35, metalness: 0.72 })
  );
  jinDome.position.set(0, 0.34, 0);
  const jinRim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.018, 6, 20), trimMat);
  jinRim.rotation.x = Math.PI / 2;
  jinRim.position.set(0, 0.26, 0);
  const jinCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), trimMat);
  jinCrest.position.set(0, 0.38, 0.2);
  jingasaGroup.add(jinDome, jinRim, jinCrest);
  jingasaGroup.visible = false;
  head.add(jingasaGroup);

  // Articulated Shoulder -> Upper Arm -> Elbow Forearm -> Leather Vambrace + Hand
  const buildHeroArm = (side: -1 | 1): { arm: THREE.Group; forearm: THREE.Group } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.27, 0.5, 0);
    torso.add(arm);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.076, 10, 8), coatMat);
    shoulderCap.castShadow = true;
    const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.058, 0.27, 9), coatMat);
    upperSleeve.position.y = -0.135;
    upperSleeve.castShadow = true;
    arm.add(shoulderCap, upperSleeve);
    hitFlashMeshes.push(upperSleeve);

    const forearm = new THREE.Group();
    forearm.position.y = -0.27;
    arm.add(forearm);

    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), leatherMat);
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.046, 0.23, 9), leatherMat);
    bracer.position.y = -0.115;
    bracer.castShadow = true;
    const strapRing = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.008, 5, 12), trimMat);
    strapRing.rotation.x = Math.PI / 2;
    strapRing.position.y = -0.06;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), skinMat);
    hand.position.y = -0.25;
    forearm.add(elbowPad, bracer, strapRing, hand);
    hitFlashMeshes.push(bracer);

    return { arm, forearm };
  };

  const { arm: leftArm, forearm: leftForearm } = buildHeroArm(-1);
  const { arm: rightArm, forearm: rightForearm } = buildHeroArm(1);

  // Weapon mount attached to articulated rightForearm hand!
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.25, 0.06);
  weaponGroup.rotation.x = Math.PI * 0.45;
  weaponGroup.rotation.z = -0.18;
  rightForearm.add(weaponGroup);

  const woodSwordMesh = makeWoodenBokken(1.16);
  const steelSwordMesh = makeKatana(1.24, 0xe8e4dc, 0x000000);
  steelSwordMesh.visible = false;
  weaponGroup.add(woodSwordMesh, steelSwordMesh);

  // Articulated Hip -> Thigh -> Knee Shin -> Wrapped Martial Boots
  const buildHeroLeg = (side: -1 | 1): { leg: THREE.Group; shin: THREE.Group } => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.135, 0.88, 0);
    bodyPivot.add(leg);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.078, 0.42, 9), darkPantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Group();
    shin.position.y = -0.42;
    leg.add(shin);

    const kneeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.09, 0.055), steelTrimMat);
    kneeGuard.position.set(0, 0.0, 0.06);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.076, 0.09, 9), bootCuffMat);
    cuff.position.y = -0.04;
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.36, 9), leatherMat);
    boot.position.y = -0.24;
    boot.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.23), leatherMat);
    shoe.position.set(0, -0.41, 0.05);
    shin.add(kneeGuard, cuff, boot, shoe);

    return { leg, shin };
  };

  const { leg: leftLeg, shin: leftShin } = buildHeroLeg(-1);
  const { leg: rightLeg, shin: rightShin } = buildHeroLeg(1);

  const slashArc = makeSlashArc(0xfef3c7);
  root.add(slashArc);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    cloak: stripCenter,
    cloakStrips,
    archetype: 'hero',
    weaponGroup,
    woodSwordMesh,
    steelSwordMesh,
    coatMat,
    mantleMat,
    trimMat,
    skinMat,
    hairMat,
    facePlate,
    defaultEyesGroup,
    hatSlots: {
      ronin_kasa: kasaGroup,
      wolf_mask: wolfMaskGroup,
      warlord_jingasa: jingasaGroup,
    },
    slashArc,
    hitFlashMeshes,
    contactShadow,
  };
}

export function applyHeroEquipmentToRig(
  rig: ArticulatedActorRig,
  equipped: EquippedGear,
  stageId: StageId
): void {
  const coatItem = GEAR_CATALOG[equipped.coat];
  if (coatItem && rig.coatMat && rig.mantleMat && rig.trimMat) {
    rig.coatMat.color.setHex(coatItem.primaryColorHex ?? 0x1e222b);
    rig.mantleMat.color.setHex(coatItem.mantleColorHex ?? 0x262c36);
    rig.trimMat.color.setHex(coatItem.trimColorHex ?? 0xb88846);
  }
  if (rig.hatSlots) {
    rig.hatSlots.ronin_kasa.visible = equipped.hat === 'ronin_kasa';
    rig.hatSlots.wolf_mask.visible = equipped.hat === 'wolf_mask';
    rig.hatSlots.warlord_jingasa.visible = equipped.hat === 'warlord_jingasa';
  }
  if (rig.woodSwordMesh && rig.steelSwordMesh) {
    const useWood = stageId === 'stage1';
    rig.woodSwordMesh.visible = useWood;
    rig.steelSwordMesh.visible = !useWood;
  }
}

export function applyPlayerAvatarToRig(
  rig: ArticulatedActorRig,
  profile: PlayerAvatarProfile | null
): void {
  if (!rig.skinMat || !rig.hairMat || !rig.facePlate || !rig.defaultEyesGroup) return;
  const faceMat = rig.facePlate.material as THREE.MeshStandardMaterial;

  if (!profile) {
    rig.skinMat.color.setHex(0xe3b896);
    rig.hairMat.color.setHex(0x3b2418);
    if (faceMat.map) {
      faceMat.map.dispose();
      faceMat.map = null;
      faceMat.needsUpdate = true;
    }
    rig.facePlate.visible = false;
    rig.defaultEyesGroup.visible = true;
    return;
  }

  rig.skinMat.color.setHex(profile.skinHex);
  rig.hairMat.color.setHex(profile.hairHex);

  const img = new Image();
  img.onload = () => {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    if (faceMat.map) faceMat.map.dispose();
    faceMat.map = tex;
    faceMat.needsUpdate = true;
    if (rig.facePlate) rig.facePlate.visible = true;
    if (rig.defaultEyesGroup) rig.defaultEyesGroup.visible = false;
  };
  img.src = profile.faceTextureDataUrl;
}

/**
 * Elder Japanese Swordmaster matching Master Kenji in the reference video (00:03-00:05):
 * - Tall composed posture in a long dark-umber open overcoat/haori over charcoal hakama
 * - Angled katana scabbard at the left hip + split flowing coat tails
 * - Silver-white topknot & beard
 */
export function createMasterModel(shadowTex: THREE.Texture, clothBump?: THREE.Texture): ArticulatedActorRig {
  const root = new THREE.Group();
  const hitFlashMeshes: THREE.Mesh[] = [];
  const contactShadow = makeContactShadow(shadowTex, 0.88);
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: 0x261d17,
    bumpMap: clothBump ?? null,
    bumpScale: 0.02,
    roughness: 0.82,
    metalness: 0.05,
    sheen: 0.5,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0x635042),
    side: THREE.DoubleSide,
  });
  const kimonoMat = new THREE.MeshPhysicalMaterial({
    color: 0x161414,
    bumpMap: clothBump ?? null,
    bumpScale: 0.02,
    roughness: 0.86,
    metalness: 0.05,
    sheen: 0.42,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0x4a4542),
    side: THREE.DoubleSide,
  });
  const innerCollarMat = new THREE.MeshStandardMaterial({ color: 0xebe3d3, roughness: 0.65 });
  const sashMat = new THREE.MeshStandardMaterial({ color: 0x382a20, roughness: 0.65, metalness: 0.14 });
  const scabbardMat = new THREE.MeshStandardMaterial({ color: 0x1b1512, roughness: 0.42, metalness: 0.22 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb38262, roughness: 0.68, metalness: 0.02 });
  const whiteHairMat = new THREE.MeshStandardMaterial({ color: 0xbdb4a6, roughness: 0.72, metalness: 0.04 });

  const torso = new THREE.Group();
  torso.position.y = 0.94;
  bodyPivot.add(torso);

  const chestProfile = [
    new THREE.Vector2(0.01, -0.02),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.22, 0.22),
    new THREE.Vector2(0.25, 0.46),
    new THREE.Vector2(0.22, 0.62),
    new THREE.Vector2(0.10, 0.67),
  ];
  const chest = new THREE.Mesh(new THREE.LatheGeometry(chestProfile, 14), coatMat);
  chest.scale.set(1.06, 1, 0.84);
  chest.castShadow = true;
  torso.add(chest);
  hitFlashMeshes.push(chest);

  const innerCollar = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 4), innerCollarMat);
  innerCollar.position.set(0, 0.51, 0.168);
  innerCollar.rotation.x = Math.PI;
  innerCollar.scale.set(1.05, 1, 0.34);
  torso.add(innerCollar);

  const obi = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.26, 0.12, 14), sashMat);
  obi.position.y = 0.05;
  obi.scale.set(1.06, 1, 0.84);
  torso.add(obi);

  // Open-front long dark-umber overcoat + inner charcoal hakama (matching video 00:05)
  const hakama = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.78, 14, 1, true), kimonoMat);
  hakama.position.y = -0.37;
  hakama.castShadow = true;
  torso.add(hakama);

  const overcoat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.255, 0.39, 0.84, 14, 1, true, Math.PI * 0.18, Math.PI * 1.64),
    coatMat
  );
  overcoat.position.y = -0.34;
  overcoat.castShadow = true;
  torso.add(overcoat);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pleat = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.06), sashMat);
    pleat.position.set(Math.sin(a) * 0.29, -0.36, Math.cos(a) * 0.29);
    pleat.rotation.y = a;
    pleat.rotation.x = -0.12;
    torso.add(pleat);
  }

  // Prominent angled katana scabbard across Master's left hip (seen in 00:05)
  const scabbard = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 1.15, 8), scabbardMat);
  scabbard.position.set(-0.26, -0.05, -0.05);
  scabbard.rotation.x = 1.05;
  scabbard.rotation.z = 0.24;
  torso.add(scabbard);

  // Split overcoat tails framing the back
  const tailL = makeTatteredStrip(0.22, 0.68, coatMat, 0.16, -0.06);
  tailL.position.set(-0.14, 0.44, -0.22);
  const tailR = makeTatteredStrip(0.22, 0.68, coatMat, 0.16, -0.06);
  tailR.position.set(0.14, 0.44, -0.22);
  torso.add(tailL, tailR);
  const cloakStrips = [tailL, tailR];

  const head = new THREE.Group();
  head.position.y = 0.69;
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skinMat);
  skull.position.y = 0.14;
  skull.castShadow = true;
  head.add(skull);
  hitFlashMeshes.push(skull);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    whiteHairMat
  );
  hairCap.position.set(0, 0.165, -0.015);
  head.add(hairCap);

  const hairBand = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 6, 12), coatMat);
  hairBand.rotation.x = Math.PI / 2;
  hairBand.position.set(0, 0.31, -0.03);
  const topknot = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.12, 8), whiteHairMat);
  topknot.position.set(0, 0.36, -0.03);
  head.add(hairBand, topknot);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x181412 });
  const darkBrowMat = new THREE.MeshBasicMaterial({ color: 0x5c534b });
  [-1, 1].forEach((side) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.016, 0.024), darkBrowMat);
    brow.position.set(side * 0.056, 0.175, 0.155);
    brow.rotation.z = side * -0.18;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.018, 0.02), eyeMat);
    eye.position.set(side * 0.054, 0.148, 0.154);
    head.add(brow, eye);
  });

  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 0.045), whiteHairMat);
  mustache.position.set(0, 0.068, 0.154);
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.32, 8), whiteHairMat);
  beard.position.set(0, -0.07, 0.118);
  beard.rotation.x = Math.PI;
  head.add(mustache, beard);

  // Articulated overcoat sleeves + elbow forearms
  const buildMasterArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.3, 0.5, 0);
    torso.add(arm);

    const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.3, 9), coatMat);
    upperSleeve.position.y = -0.15;
    upperSleeve.castShadow = true;
    arm.add(upperSleeve);
    hitFlashMeshes.push(upperSleeve);

    const forearm = new THREE.Group();
    forearm.position.y = -0.28;
    arm.add(forearm);

    const lowerSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.24, 9), coatMat);
    lowerSleeve.position.y = -0.12;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
    hand.position.y = -0.25;
    forearm.add(lowerSleeve, hand);
    return { arm, forearm };
  };

  const { arm: leftArm, forearm: leftForearm } = buildMasterArm(-1);
  const { arm: rightArm, forearm: rightForearm } = buildMasterArm(1);

  const weaponGroup = makeKatana(1.24, 0xcbd5e1, 0x000000);
  weaponGroup.position.set(0, -0.25, 0.08);
  weaponGroup.rotation.x = Math.PI * 0.45;
  rightForearm.add(weaponGroup);

  const buildMasterLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, 0.85, 0);
    bodyPivot.add(leg);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.38, 8), kimonoMat);
    thigh.position.y = -0.19;
    leg.add(thigh);
    const shin = new THREE.Group();
    shin.position.y = -0.38;
    leg.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.24), sashMat);
    foot.position.set(0, -0.4, 0.04);
    shin.add(foot);
    return { leg, shin };
  };

  const { leg: leftLeg, shin: leftShin } = buildMasterLeg(-1);
  const { leg: rightLeg, shin: rightShin } = buildMasterLeg(1);

  const slashArc = makeSlashArc(0xfef3c7);
  const telegraphRing = makeTelegraphRing(1.75);
  root.add(slashArc, telegraphRing);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    cloak: tailL,
    cloakStrips,
    archetype: 'master',
    weaponGroup,
    slashArc,
    telegraphRing,
    hitFlashMeshes,
    contactShadow,
  };
}

/**
 * Ornate 3D iron-and-gold Treasure Chest that spawns after demon clearances & trials
 * and animates open automatically with a golden light burst.
 */
export function createTreasureChestModel(shadowTex: THREE.Texture): TreasureChestRig {
  const root = new THREE.Group();
  root.add(makeContactShadow(shadowTex, 0.95));

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.68, metalness: 0.1 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x242730, roughness: 0.35, metalness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a359,
    roughness: 0.25,
    metalness: 0.9,
    emissive: 0x6b4512,
    emissiveIntensity: 0.35,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.56, 0.74), woodMat);
  base.position.y = 0.28;
  base.castShadow = true;
  root.add(base);

  [-0.46, 0.46].forEach((bx) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.58, 0.77), ironMat);
    band.position.set(bx, 0.29, 0);
    root.add(band);
  });
  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.06), goldMat);
  lockPlate.position.set(0, 0.44, 0.38);
  root.add(lockPlate);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.56, -0.37);
  root.add(lidPivot);

  const lidArch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.37, 0.37, 1.16, 12, 1, false, 0, Math.PI),
    woodMat
  );
  lidArch.rotation.z = Math.PI / 2;
  lidArch.position.set(0, 0, 0.37);
  lidArch.castShadow = true;
  lidPivot.add(lidArch);

  [-0.46, 0.46].forEach((bx) => {
    const lidBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.385, 0.385, 0.09, 12, 1, false, 0, Math.PI),
      goldMat
    );
    lidBand.rotation.z = Math.PI / 2;
    lidBand.position.set(bx, 0, 0.37);
    lidPivot.add(lidBand);
  });

  const coreGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.2, 0),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  coreGem.position.set(0, 0.62, 0);
  coreGem.visible = false;
  root.add(coreGem);

  const glowBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.25, 2.4, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glowBeam.position.set(0, 1.4, 0);
  root.add(glowBeam);

  return { root, lidPivot, glowBeam, coreGem };
}

/**
 * Horrific Elden-Ring-grade 3D Demon models:
 * - stalker: flayed abyssal bone-hound with exposed beating heart, jagged ribcage, 4 blood-red eyes & snapping fanged jaw
 * - cultist: towering blood-ritual necromancer wearing a cracked laughing-oni bone mask & orbiting 3-skull hex halo
 * - elite: Dread Ronin executioner with blood-fissured cursed iron armor, shoulder trophy skulls, horned menpo & war-banners
 * - boss: Kurogane colossal Abyssal Sovereign with volcanic furnace chest, 4 magma eyes, mammoth horns & molten cleaver
 */
export function createDemonModel(kind: Exclude<EnemyKind, 'master'>, shadowTex: THREE.Texture): ArticulatedActorRig {
  const root = new THREE.Group();
  const hitFlashMeshes: THREE.Mesh[] = [];

  const scale = kind === 'boss' ? 2.05 : kind === 'elite' ? 1.38 : kind === 'cultist' ? 1.12 : 1.06;
  const contactShadow = makeContactShadow(shadowTex, 0.92 * scale);
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(scale);
  root.add(bodyPivot);

  const torso = new THREE.Group();
  torso.position.y = kind === 'stalker' ? 0.88 : 0.94;
  bodyPivot.add(torso);

  const head = new THREE.Group();
  head.position.set(0, kind === 'stalker' ? 0.56 : 0.66, kind === 'stalker' ? 0.14 : 0);
  torso.add(head);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 0.5, 0);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 0.5, 0);
  torso.add(rightArm);

  const leftForearm = new THREE.Group();
  leftForearm.position.y = -0.27;
  leftArm.add(leftForearm);

  const rightForearm = new THREE.Group();
  rightForearm.position.y = -0.27;
  rightArm.add(rightForearm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.88, 0);
  bodyPivot.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.88, 0);
  bodyPivot.add(rightLeg);

  const leftShin = new THREE.Group();
  leftShin.position.y = -0.42;
  leftLeg.add(leftShin);

  const rightShin = new THREE.Group();
  rightShin.position.y = -0.42;
  rightLeg.add(rightShin);

  const glowEyeMat = new THREE.MeshBasicMaterial({ color: 0xff1e2d });
  const fangMat = new THREE.MeshStandardMaterial({ color: 0xe7dec8, roughness: 0.35, metalness: 0.12 });

  if (kind === 'stalker') {
    const fleshMat = new THREE.MeshStandardMaterial({ color: 0x3b1518, roughness: 0.54, metalness: 0.12 });
    const sinewMat = new THREE.MeshStandardMaterial({ color: 0x1a0e10, roughness: 0.82, metalness: 0.08 });
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xcbbba0, roughness: 0.42, metalness: 0.18 });
    const heartMat = new THREE.MeshStandardMaterial({
      color: 0xff2a1f,
      emissive: 0xd91c14,
      emissiveIntensity: 1.75,
      roughness: 0.25,
    });

    const chest = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.01, -0.02),
          new THREE.Vector2(0.15, 0.04),
          new THREE.Vector2(0.24, 0.34),
          new THREE.Vector2(0.27, 0.52),
          new THREE.Vector2(0.11, 0.62),
        ],
        12
      ),
      sinewMat
    );
    chest.scale.set(1.04, 1, 0.88);
    chest.castShadow = true;
    torso.add(chest);
    hitFlashMeshes.push(chest);

    // Exposed glowing demon heart + jagged curved bone ribcage
    const auraCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 1), heartMat);
    auraCore.position.set(0, 0.36, 0.19);
    torso.add(auraCore);

    for (let r = 0; r < 3; r++) {
      [-1, 1].forEach((side) => {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.14 - r * 0.015, 0.022, 5, 10, Math.PI * 0.72), boneMat);
        rib.position.set(side * 0.03, 0.24 + r * 0.1, 0.09);
        rib.rotation.x = Math.PI / 2 + 0.15;
        rib.rotation.z = side === -1 ? Math.PI * 0.68 : -Math.PI * 0.04;
        torso.add(rib);
      });
    }

    // Jagged spine ridge + barbed tail with bone stinger
    for (let i = 0; i < 6; i++) {
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.24 - i * 0.01, 5), boneMat);
      spine.position.set(0, 0.08 + i * 0.1, -0.22);
      spine.rotation.x = -1.18;
      torso.add(spine);
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.068, 1.15, 7), fleshMat);
    tail.position.set(0, 0.04, -0.55);
    tail.rotation.x = -Math.PI * 0.44;
    const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.28, 5), boneMat);
    stinger.position.set(0, 0.14, -1.06);
    stinger.rotation.x = -Math.PI * 0.28;
    torso.add(tail, stinger);

    // Horrific gaunt skull + snapping fanged lower jaw + 4 bloodshot eyes + twisted horns
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), fleshMat);
    skull.position.y = 0.13;
    skull.scale.set(0.92, 0.96, 1.18);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.085, 0.24), boneMat);
    snout.position.set(0, 0.11, 0.17);
    head.add(skull, snout);
    hitFlashMeshes.push(skull);

    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, 0.045, 0.06);
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.22), boneMat);
    lowerJaw.position.set(0, 0, 0.11);
    jawPivot.add(lowerJaw);
    // Razor upper & lower fangs
    [-0.042, -0.015, 0.015, 0.042].forEach((fx) => {
      const upperFang = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.075, 4), fangMat);
      upperFang.position.set(fx, 0.055, 0.27);
      upperFang.rotation.x = Math.PI;
      const lowerFang = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.065, 4), fangMat);
      lowerFang.position.set(fx, 0.035, 0.2);
      head.add(upperFang);
      jawPivot.add(lowerFang);
    });
    head.add(jawPivot);

    [-1, 1].forEach((side) => {
      const hornA = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.42, 6), boneMat);
      hornA.position.set(side * 0.11, 0.3, -0.03);
      hornA.rotation.set(-0.5, 0, side * -0.48);
      const hornB = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.26, 5), sinewMat);
      hornB.position.set(side * 0.15, 0.22, -0.08);
      hornB.rotation.set(-0.85, 0, side * -0.78);
      // 4 glowing predator eyes
      const eyeMain = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.03), glowEyeMat);
      eyeMain.position.set(side * 0.062, 0.15, 0.175);
      const eyeSub = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, 0.028), glowEyeMat);
      eyeSub.position.set(side * 0.095, 0.19, 0.155);
      head.add(hornA, hornB, eyeMain, eyeSub);
    });

    // Elongated bone-plated claws on both arms
    const clawMat = new THREE.MeshStandardMaterial({ color: 0x151116, roughness: 0.2, metalness: 0.88 });
    [
      { arm: leftArm, forearm: leftForearm },
      { arm: rightArm, forearm: rightForearm },
    ].forEach(({ arm, forearm }) => {
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.056, 0.3, 8), fleshMat);
      upper.position.y = -0.15;
      const shoulderSpike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 5), boneMat);
      shoulderSpike.position.set(0, 0.05, -0.05);
      shoulderSpike.rotation.x = -0.7;
      arm.add(upper, shoulderSpike);
      hitFlashMeshes.push(upper);

      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.3, 8), sinewMat);
      lower.position.y = -0.15;
      forearm.add(lower);
      [-0.038, -0.012, 0.012, 0.038].forEach((cx) => {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.28, 5), clawMat);
        claw.position.set(cx, -0.37, 0.07);
        claw.rotation.x = Math.PI * 0.78;
        forearm.add(claw);
      });
    });

    [
      { leg: leftLeg, shin: leftShin },
      { leg: rightLeg, shin: rightShin },
    ].forEach(({ leg, shin }) => {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.072, 0.44, 8), fleshMat);
      thigh.position.y = -0.22;
      leg.add(thigh);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.052, 0.44, 8), sinewMat);
      lower.position.y = -0.22;
      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.24), clawMat);
      paw.position.set(0, -0.43, 0.07);
      shin.add(lower, paw);
    });

    const slashArc = makeSlashArc(0xf87171);
    const telegraphRing = makeTelegraphRing(1.65 * scale);
    root.add(slashArc, telegraphRing);

    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm,
      rightArm,
      leftForearm,
      rightForearm,
      leftLeg,
      rightLeg,
      leftShin,
      rightShin,
      auraCore,
      jawPivot,
      archetype: 'stalker',
      slashArc,
      telegraphRing,
      hitFlashMeshes,
      contactShadow,
    };
  }

  if (kind === 'cultist') {
    const robeMat = new THREE.MeshStandardMaterial({
      color: 0x470e16,
      roughness: 0.76,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const ashSkin = new THREE.MeshStandardMaterial({ color: 0x2d242a, roughness: 0.68, metalness: 0.12 });
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xd9ceb8, roughness: 0.48, metalness: 0.14 });
    const ritualFireMat = new THREE.MeshStandardMaterial({
      color: 0xff3b1f,
      emissive: 0xd9260f,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    const robe = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.01, -0.78),
          new THREE.Vector2(0.46, -0.74),
          new THREE.Vector2(0.28, -0.05),
          new THREE.Vector2(0.25, 0.46),
          new THREE.Vector2(0.12, 0.64),
        ],
        14
      ),
      robeMat
    );
    robe.castShadow = true;
    torso.add(robe);
    hitFlashMeshes.push(robe);

    // Jagged bone rib-harness over crimson shroud + spinal trophy crown
    const boneCollar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.048, 6, 14), boneMat);
    boneCollar.rotation.x = Math.PI / 2;
    boneCollar.position.y = 0.54;
    torso.add(boneCollar);

    for (let r = 0; r < 3; r++) {
      const spineRib = new THREE.Mesh(new THREE.BoxGeometry(0.32 - r * 0.04, 0.032, 0.08), boneMat);
      spineRib.position.set(0, 0.42 - r * 0.11, 0.2);
      torso.add(spineRib);
    }

    // Orbiting 3-Skull Ritual Halo behind shoulders
    const auraCore = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.03, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0xff3b1f, transparent: true, opacity: 0.9 })
    );
    auraCore.position.set(0, 0.46, -0.26);
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2 + Math.PI / 2;
      const miniSkull = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), boneMat);
      miniSkull.position.set(Math.cos(ang) * 0.54, Math.sin(ang) * 0.54, 0);
      const miniEye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.04), glowEyeMat);
      miniEye.position.set(0, 0.01, 0.075);
      miniSkull.add(miniEye);
      auraCore.add(miniSkull);
    }
    torso.add(auraCore);

    const cStrip1 = makeTatteredStrip(0.28, 1.08, robeMat, 0.38, -0.16);
    cStrip1.position.set(0, 0.46, -0.24);
    const cStrip2 = makeTatteredStrip(0.2, 0.96, robeMat, 0.32, -0.12);
    cStrip2.position.set(-0.22, 0.46, -0.18);
    const cStrip3 = makeTatteredStrip(0.2, 0.96, robeMat, 0.32, -0.12);
    cStrip3.position.set(0.22, 0.46, -0.18);
    torso.add(cStrip1, cStrip2, cStrip3);

    // Cracked Bone Demon Skull Mask + Jagged Hood + Spiked Crown
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), boneMat);
    skull.position.y = 0.14;
    skull.scale.set(0.9, 1.08, 0.98);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 8), robeMat);
    hood.position.set(0, 0.28, -0.04);
    head.add(skull, hood);
    hitFlashMeshes.push(skull);

    [-0.04, 0, 0.04].forEach((tx) => {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.075, 4), fangMat);
      fang.position.set(tx, 0.03, 0.16);
      fang.rotation.x = Math.PI;
      head.add(fang);
    });

    [-1, 1].forEach((side) => {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.024, 0.032), glowEyeMat);
      e.position.set(side * 0.058, 0.14, 0.165);
      e.rotation.z = side * 0.25;
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.34, 5), boneMat);
      horn.position.set(side * 0.12, 0.31, 0.04);
      horn.rotation.set(0.15, 0, side * -0.5);
      head.add(e, horn);
    });

    const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.28, 8), robeMat);
    lUpper.position.y = -0.14;
    leftArm.add(lUpper);
    const lLower = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.25, 8), robeMat);
    lLower.position.y = -0.125;
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 1.85, 6), boneMat);
    staff.position.set(0, 0.05, 0.12);
    const staffSkull = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), boneMat);
    staffSkull.position.set(0, 0.96, 0.12);
    const staffCrown = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 5, 10), ritualFireMat);
    staffCrown.position.set(0, 0.96, 0.12);
    leftForearm.add(lLower, staff, staffSkull, staffCrown);

    const rUpper = lUpper.clone();
    rightArm.add(rUpper);
    const rLower = lLower.clone();
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), ritualFireMat);
    orb.position.set(0, -0.28, 0.16);
    const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 5, 14), boneMat);
    orbRing.position.copy(orb.position);
    rightForearm.add(rLower, orb, orbRing);

    [
      { leg: leftLeg, shin: leftShin },
      { leg: rightLeg, shin: rightShin },
    ].forEach(({ leg, shin }) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.4, 7), ashSkin);
      t.position.y = -0.2;
      leg.add(t);
      const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.36, 7), ashSkin);
      boot.position.y = -0.18;
      shin.add(boot);
    });

    const slashArc = makeSlashArc(0xff4d2e);
    const telegraphRing = makeTelegraphRing(1.75);
    root.add(slashArc, telegraphRing);

    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm,
      rightArm,
      leftForearm,
      rightForearm,
      leftLeg,
      rightLeg,
      leftShin,
      rightShin,
      cloak: cStrip1,
      cloakStrips: [cStrip1, cStrip2, cStrip3],
      auraCore,
      archetype: 'cultist',
      slashArc,
      telegraphRing,
      hitFlashMeshes,
      contactShadow,
    };
  }

  if (kind === 'elite') {
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x1a1514, roughness: 0.3, metalness: 0.86 });
    const bloodIronMat = new THREE.MeshStandardMaterial({
      color: 0x8f1a16,
      emissive: 0x470b08,
      emissiveIntensity: 0.75,
      roughness: 0.44,
      metalness: 0.4,
      side: THREE.DoubleSide,
    });
    const goldAccent = new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.25, metalness: 0.92 });
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xd6cbb6, roughness: 0.45, metalness: 0.14 });

    const chest = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.01, -0.02),
          new THREE.Vector2(0.25, 0.02),
          new THREE.Vector2(0.29, 0.34),
          new THREE.Vector2(0.34, 0.56),
          new THREE.Vector2(0.14, 0.66),
        ],
        14
      ),
      armorMat
    );
    chest.scale.set(1.08, 1, 0.86);
    chest.castShadow = true;
    torso.add(chest);
    hitFlashMeshes.push(chest);

    // Blood-glowing fissure rune core on chest
    const auraCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), glowEyeMat);
    auraCore.position.set(0, 0.36, 0.28);
    torso.add(auraCore);

    // Tiered Spiked Sode Pauldrons + Mounted Trophy Skulls + Segmented Kusazuri Tassets
    [-1, 1].forEach((side) => {
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.31), armorMat);
      p1.position.set(side * 0.36, 0.58, 0);
      p1.rotation.z = side * -0.26;
      const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.1, 0.28), bloodIronMat);
      p2.position.set(side * 0.39, 0.45, 0);
      p2.rotation.z = side * -0.32;
      const skullTrophy = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), boneMat);
      skullTrophy.position.set(side * 0.38, 0.68, 0.06);
      const pauldronHorn = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.24, 5), armorMat);
      pauldronHorn.position.set(side * 0.44, 0.72, -0.04);
      pauldronHorn.rotation.z = side * -0.5;
      const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.38, 0.25), armorMat);
      tasset.position.set(side * 0.25, -0.1, 0);
      tasset.rotation.z = side * -0.18;
      torso.add(p1, p2, skullTrophy, pauldronHorn, tasset);

      // Tall shattered samurai war-banner sashimono poles behind back
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.35, 5), armorMat);
      pole.position.set(side * 0.24, 0.72, -0.26);
      pole.rotation.z = side * -0.14;
      const banner = makeTatteredStrip(0.2, 0.85, bloodIronMat, 0.15, -0.08);
      banner.position.set(side * 0.28, 1.26, -0.28);
      torso.add(pole, banner);
    });

    const cape1 = makeTatteredStrip(0.48, 1.18, bloodIronMat, 0.34, -0.15);
    cape1.position.set(0, 0.48, -0.26);
    const cape2 = makeTatteredStrip(0.25, 1.02, bloodIronMat, 0.26, -0.1);
    cape2.position.set(-0.23, 0.48, -0.22);
    const cape3 = makeTatteredStrip(0.25, 1.02, bloodIronMat, 0.26, -0.1);
    cape3.position.set(0.23, 0.48, -0.22);
    torso.add(cape1, cape2, cape3);

    // Horrific Horned Kabuto + Crescent Kuwagata + Tusks-and-Fangs Menpo
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), armorMat);
    helm.position.y = 0.16;
    const shikoro = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.3, 0.16, 10, 1, true, Math.PI * 0.25, Math.PI * 1.5),
      armorMat
    );
    shikoro.position.set(0, 0.08, -0.02);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 4), goldAccent);
    crest.position.set(0, 0.4, 0.11);
    const mempo = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.15), bloodIronMat);
    mempo.position.set(0, 0.06, 0.13);
    head.add(helm, shikoro, crest, mempo);
    hitFlashMeshes.push(helm);

    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.4, 5), goldAccent);
      horn.position.set(side * 0.14, 0.36, 0.1);
      horn.rotation.set(-0.25, 0, side * -0.58);
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.14, 5), fangMat);
      tusk.position.set(side * 0.078, 0.09, 0.21);
      tusk.rotation.set(0.35, 0, side * -0.25);
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.024, 0.03), glowEyeMat);
      e.position.set(side * 0.068, 0.155, 0.195);
      head.add(horn, tusk, e);
    });

    [
      { arm: leftArm, forearm: leftForearm },
      { arm: rightArm, forearm: rightForearm },
    ].forEach(({ arm, forearm }) => {
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.08, 0.28, 8), armorMat);
      upper.position.y = -0.14;
      arm.add(upper);
      hitFlashMeshes.push(upper);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.072, 0.26, 8), armorMat);
      lower.position.y = -0.13;
      forearm.add(lower);
    });

    const odachi = makeKatana(1.62, 0xfca5a5, 0xdc2626);
    odachi.position.set(0, -0.27, 0.08);
    odachi.rotation.x = Math.PI * 0.45;
    rightForearm.add(odachi);

    [
      { leg: leftLeg, shin: leftShin },
      { leg: rightLeg, shin: rightShin },
    ].forEach(({ leg, shin }) => {
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.42, 8), armorMat);
      thigh.position.y = -0.21;
      leg.add(thigh);
      const knee = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 5), bloodIronMat);
      knee.position.set(0, 0, 0.09);
      knee.rotation.x = Math.PI * 0.42;
      const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.42, 8), armorMat);
      greave.position.y = -0.21;
      shin.add(knee, greave);
    });

    const slashArc = makeSlashArc(0xef4444);
    const telegraphRing = makeTelegraphRing(2.1);
    root.add(slashArc, telegraphRing);

    return {
      root,
      bodyPivot,
      torso,
      head,
      leftArm,
      rightArm,
      leftForearm,
      rightForearm,
      leftLeg,
      rightLeg,
      leftShin,
      rightShin,
      cloak: cape1,
      cloakStrips: [cape1, cape2, cape3],
      auraCore,
      archetype: 'elite',
      weaponGroup: odachi,
      slashArc,
      telegraphRing,
      hitFlashMeshes,
      contactShadow,
    };
  }

  // BOSS: Kurogane, Colossus Sovereign of the First Gate
  const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x161110, roughness: 0.26, metalness: 0.88 });
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xff4d1a,
    emissive: 0xea2a0a,
    emissiveIntensity: 1.85,
    roughness: 0.3,
  });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xc9bca3, roughness: 0.45, metalness: 0.14 });
  const mantleMat = new THREE.MeshStandardMaterial({
    color: 0x3b110d,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });

  const chest = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, -0.04),
        new THREE.Vector2(0.28, 0.02),
        new THREE.Vector2(0.34, 0.35),
        new THREE.Vector2(0.41, 0.58),
        new THREE.Vector2(0.18, 0.7),
      ],
      14
    ),
    obsidianMat
  );
  chest.scale.set(1.12, 1, 0.9);
  chest.castShadow = true;
  torso.add(chest);
  hitFlashMeshes.push(chest);

  // Roaring volcanic abyssal furnace heart + 6 glowing chest rib-spurs
  const auraCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 1), magmaMat);
  auraCore.position.set(0, 0.38, 0.33);
  torso.add(auraCore);

  for (let r = 0; r < 3; r++) {
    [-1, 1].forEach((side) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 0.08), magmaMat);
      rib.position.set(side * 0.15, 0.25 + r * 0.11, 0.32);
      rib.rotation.z = side * -0.45;
      torso.add(rib);
    });
  }

  // Towering obsidian spike-ring behind shoulders (Warlord Shrine Halo)
  const backHalo = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.038, 6, 20), obsidianMat);
  backHalo.position.set(0, 0.68, -0.32);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 5), magmaMat);
    shard.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0);
    shard.rotation.z = a - Math.PI / 2;
    backHalo.add(shard);
  }
  torso.add(backHalo);

  // Colossal spiked pauldrons with twin demon-skull trophies + heavy hip tassets
  [-1, 1].forEach((side) => {
    const pauldron = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), obsidianMat);
    pauldron.position.set(side * 0.46, 0.6, 0);
    const spikeMain = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.38, 5), obsidianMat);
    spikeMain.position.set(side * 0.54, 0.82, 0);
    spikeMain.rotation.z = side * -0.48;
    const spikeFore = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 5), magmaMat);
    spikeFore.position.set(side * 0.48, 0.74, 0.14);
    spikeFore.rotation.set(0.35, 0, side * -0.32);
    const skullTrophy = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), boneMat);
    skullTrophy.position.set(side * 0.44, 0.66, 0.22);
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.28), obsidianMat);
    tasset.position.set(side * 0.3, -0.08, 0);
    tasset.rotation.z = side * -0.2;
    torso.add(pauldron, spikeMain, spikeFore, skullTrophy, tasset);
  });

  const bCape1 = makeTatteredStrip(0.62, 1.38, mantleMat, 0.38, -0.18);
  bCape1.position.set(0, 0.48, -0.32);
  const bCape2 = makeTatteredStrip(0.3, 1.18, mantleMat, 0.28, -0.12);
  bCape2.position.set(-0.28, 0.48, -0.26);
  const bCape3 = makeTatteredStrip(0.3, 1.18, mantleMat, 0.28, -0.12);
  bCape3.position.set(0.28, 0.48, -0.26);
  torso.add(bCape1, bCape2, bCape3);

  // Abyssal Demon Sovereign Crowned Helm + Fanged Jaw + 4 Blazing Magma Eyes + Mammoth Oni Horns
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), obsidianMat);
  helm.position.y = 0.17;
  const crownSpike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.36, 4), magmaMat);
  crownSpike.position.set(0, 0.45, 0.1);
  head.add(helm, crownSpike);
  hitFlashMeshes.push(helm);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.04, 0.08);
  const ironJaw = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.2), obsidianMat);
  ironJaw.position.set(0, 0, 0.1);
  jawPivot.add(ironJaw);
  [-0.06, -0.02, 0.02, 0.06].forEach((fx) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.08, 4), fangMat);
    f.position.set(fx, 0.05, 0.19);
    jawPivot.add(f);
  });
  head.add(jawPivot);

  [-1, 1].forEach((side) => {
    const hornMain = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.72, 7), obsidianMat);
    hornMain.position.set(side * 0.2, 0.38, -0.02);
    hornMain.rotation.set(-0.35, 0, side * -0.78);
    const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.34, 6), magmaMat);
    hornTip.position.set(side * 0.36, 0.52, -0.14);
    hornTip.rotation.set(-0.55, 0, side * -0.45);
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.22, 5), fangMat);
    tusk.position.set(side * 0.11, 0.08, 0.22);
    tusk.rotation.set(0.35, 0, side * -0.35);
    const eyeMain = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.026, 0.032), magmaMat);
    eyeMain.position.set(side * 0.075, 0.16, 0.22);
    const eyeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.03), magmaMat);
    eyeUpper.position.set(side * 0.11, 0.21, 0.2);
    head.add(hornMain, hornTip, tusk, eyeMain, eyeUpper);
  });

  [
    { arm: leftArm, forearm: leftForearm },
    { arm: rightArm, forearm: rightForearm },
  ].forEach(({ arm, forearm }) => {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.1, 0.32, 8), obsidianMat);
    upper.position.y = -0.16;
    arm.add(upper);
    hitFlashMeshes.push(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.092, 0.3, 8), obsidianMat);
    lower.position.y = -0.15;
    forearm.add(lower);
  });

  const greatsword = makeKatana(2.05, 0x262932, 0xea2a0a);
  const hiltSkull = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), boneMat);
  hiltSkull.position.set(0, 0.03, 0.04);
  greatsword.add(hiltSkull);
  greatsword.position.set(0, -0.28, 0.1);
  greatsword.rotation.x = Math.PI * 0.45;
  rightForearm.add(greatsword);

  [
    { leg: leftLeg, shin: leftShin },
    { leg: rightLeg, shin: rightShin },
  ].forEach(({ leg, shin }) => {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.11, 0.43, 8), obsidianMat);
    thigh.position.y = -0.21;
    leg.add(thigh);
    const knee = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 5), magmaMat);
    knee.position.set(0, 0, 0.11);
    knee.rotation.x = Math.PI * 0.45;
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.43, 8), obsidianMat);
    greave.position.y = -0.21;
    shin.add(knee, greave);
  });

  const slashArc = makeSlashArc(0xff451a);
  const telegraphRing = makeTelegraphRing(3.15);
  root.add(slashArc, telegraphRing);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    cloak: bCape1,
    cloakStrips: [bCape1, bCape2, bCape3],
    auraCore,
    jawPivot,
    archetype: 'boss',
    weaponGroup: greatsword,
    slashArc,
    telegraphRing,
    hitFlashMeshes,
    contactShadow,
  };
}
