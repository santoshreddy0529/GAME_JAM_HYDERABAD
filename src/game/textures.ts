import * as THREE from 'three';

export interface ProceduralTextureSet {
  groundColor: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  groundRoughness: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  clothBump: THREE.CanvasTexture;
  bannerColor: THREE.CanvasTexture;
  courtyardSky: THREE.CanvasTexture;
  dungeonSky: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  runeCircle: THREE.CanvasTexture;
  dispose: () => void;
}

function makeNoiseCanvas(size: number, contrast = 32, base = 128, seedInit = 1337): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  let seed = seedInit;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.max(0, Math.min(255, base + (rand() - 0.5) * contrast * 2));
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Generates golden-hour sunset sky matching the reference palette:
 * Warm amber horizon haze, layered sunlit clouds, deep umber twilight zenith.
 */
function makeSkyDomeTexture(variant: 'courtyard' | 'dungeon'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  if (variant === 'courtyard') {
    skyGrad.addColorStop(0.0, '#231d1b');
    skyGrad.addColorStop(0.24, '#4e3c30');
    skyGrad.addColorStop(0.42, '#826148');
    skyGrad.addColorStop(0.58, '#c58f55');
    skyGrad.addColorStop(0.7, '#efc788');
    skyGrad.addColorStop(0.84, '#9b734e');
    skyGrad.addColorStop(1.0, '#3a281b');
  } else {
    skyGrad.addColorStop(0.0, '#120b09');
    skyGrad.addColorStop(0.32, '#281511');
    skyGrad.addColorStop(0.55, '#592319');
    skyGrad.addColorStop(0.7, '#8f3920');
    skyGrad.addColorStop(0.84, '#3a1a13');
    skyGrad.addColorStop(1.0, '#140c09');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 1024, 512);

  let seed = variant === 'courtyard' ? 911 : 404;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Multi-layered sunlit clouds with warm underside rims
  for (let i = 0; i < 48; i++) {
    const cx = rand() * 1024;
    const cy = 120 + rand() * 210;
    const rx = 85 + rand() * 185;
    const ry = 14 + rand() * 30;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    if (variant === 'courtyard') {
      const warm =
        i % 3 === 0
          ? 'rgba(246, 208, 146, 0.25)'
          : i % 3 === 1
            ? 'rgba(104, 76, 58, 0.30)'
            : 'rgba(176, 128, 86, 0.22)';
      g.addColorStop(0, warm);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      const ember = i % 2 === 0 ? 'rgba(217, 94, 42, 0.22)' : 'rgba(38, 18, 14, 0.35)';
      g.addColorStop(0, ember);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const sunX = variant === 'courtyard' ? 230 : 512;
  const sunY = variant === 'courtyard' ? 275 : 225;
  const halo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 225);
  halo.addColorStop(0, variant === 'courtyard' ? 'rgba(255, 243, 210, 0.88)' : 'rgba(255, 138, 76, 0.72)');
  halo.addColorStop(0.35, variant === 'courtyard' ? 'rgba(236, 184, 108, 0.36)' : 'rgba(196, 62, 34, 0.28)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 225, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = variant === 'courtyard' ? '#fff6dc' : '#ffb88c';
  ctx.beginPath();
  ctx.arc(sunX, sunY, variant === 'courtyard' ? 28 : 24, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Natural packed earth, mossy pockets, fine pebbles & autumn maple leaves.
 */
function makeDirtGroundTextures(maxAniso: number): {
  groundColor: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  groundRoughness: THREE.CanvasTexture;
} {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  ctx.fillStyle = '#966d42';
  ctx.fillRect(0, 0, size, size);

  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Mottled natural loam, dry clay, and subtle olive-moss damp soil patches
  for (let i = 0; i < 310; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 48;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const mod = i % 4;
    const tone =
      mod === 0
        ? 'rgba(198, 152, 96, 0.24)'
        : mod === 1
          ? 'rgba(74, 48, 28, 0.22)'
          : mod === 2
            ? 'rgba(136, 95, 55, 0.2)'
            : 'rgba(84, 96, 52, 0.16)';
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine gravel, stone grit & packed earth grain
  for (let i = 0; i < 1100; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const pick = rand();
    ctx.fillStyle =
      pick > 0.65
        ? 'rgba(56, 36, 20, 0.34)'
        : pick > 0.3
          ? 'rgba(218, 180, 128, 0.26)'
          : 'rgba(128, 118, 98, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + rand() * 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Scattered fallen maple & oak leaves
  const leafColors = ['#c86428', '#d98236', '#9e441c', '#b55622', '#e09d46'];
  for (let i = 0; i < 185; i++) {
    const lx = rand() * size;
    const ly = rand() * size;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = leafColors[i % leafColors.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.0 + rand() * 3.0, 1.3 + rand() * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const groundColor = new THREE.CanvasTexture(colCanvas);
  groundColor.colorSpace = THREE.SRGBColorSpace;
  groundColor.wrapS = THREE.RepeatWrapping;
  groundColor.wrapT = THREE.RepeatWrapping;
  groundColor.repeat.set(14, 14);
  groundColor.anisotropy = maxAniso;

  const bumpCanvas = makeNoiseCanvas(512, 46, 128, 8181);
  const bCtx = bumpCanvas.getContext('2d')!;
  for (let i = 0; i < 320; i++) {
    bCtx.fillStyle = rand() > 0.5 ? 'rgba(220,220,220,0.34)' : 'rgba(32,32,32,0.38)';
    bCtx.beginPath();
    bCtx.arc(rand() * 512, rand() * 512, 2 + rand() * 9, 0, Math.PI * 2);
    bCtx.fill();
  }
  const groundBump = new THREE.CanvasTexture(bumpCanvas);
  groundBump.wrapS = THREE.RepeatWrapping;
  groundBump.wrapT = THREE.RepeatWrapping;
  groundBump.repeat.set(14, 14);
  groundBump.anisotropy = maxAniso;

  const roughCanvas = makeNoiseCanvas(256, 36, 214, 9191);
  const groundRoughness = new THREE.CanvasTexture(roughCanvas);
  groundRoughness.wrapS = THREE.RepeatWrapping;
  groundRoughness.wrapT = THREE.RepeatWrapping;
  groundRoughness.repeat.set(14, 14);

  return { groundColor, groundBump, groundRoughness };
}

/**
 * Weathered granite & mossy cobblestone masonry with chisel grain & recessed mortar.
 */
function makeMasonryStoneTextures(maxAniso: number): {
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
} {
  const size = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  ctx.fillStyle = '#4e463d';
  ctx.fillRect(0, 0, size, size);

  let seed = 31337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const rowH = 64;
  const colW = 128;
  for (let row = 0; row < size / rowH; row++) {
    const offset = row % 2 === 0 ? 0 : colW / 2;
    for (let x = -colW; x < size + colW; x += colW) {
      const bx = x + offset;
      const by = row * rowH;
      const shade = 86 + Math.floor(rand() * 32);
      const moss = rand() > 0.7;
      ctx.fillStyle = moss
        ? `rgb(${shade - 16}, ${shade + 6}, ${shade - 20})`
        : `rgb(${shade + 8}, ${shade}, ${shade - 10})`;
      ctx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);

      // Subtle top highlight & bottom chisel shadow per stone block
      ctx.fillStyle = 'rgba(255, 240, 220, 0.08)';
      ctx.fillRect(bx + 3, by + 3, colW - 6, 6);
      ctx.fillStyle = 'rgba(20, 16, 12, 0.24)';
      ctx.fillRect(bx + 3, by + rowH - 9, colW - 6, 6);

      ctx.strokeStyle = 'rgba(30, 25, 20, 0.78)';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx + 1.5, by + 1.5, colW - 3, rowH - 3);
    }
  }

  // Granite mineral speckles
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(24,20,16,0.22)' : 'rgba(230,220,204,0.16)';
    ctx.fillRect(rand() * size, rand() * size, 1.5 + rand() * 2, 1.5 + rand() * 2);
  }

  const stoneColor = new THREE.CanvasTexture(colCanvas);
  stoneColor.colorSpace = THREE.SRGBColorSpace;
  stoneColor.wrapS = THREE.RepeatWrapping;
  stoneColor.wrapT = THREE.RepeatWrapping;
  stoneColor.repeat.set(2, 2);
  stoneColor.anisotropy = maxAniso;

  const bumpCanvas = makeNoiseCanvas(512, 42, 148, 1337);
  const sCtx = bumpCanvas.getContext('2d')!;
  sCtx.strokeStyle = 'rgba(16, 16, 16, 0.92)';
  sCtx.lineWidth = 6;
  for (let row = 0; row < 8; row++) {
    const y = row * rowH;
    sCtx.beginPath();
    sCtx.moveTo(0, y);
    sCtx.lineTo(size, y);
    sCtx.stroke();
    const off = row % 2 === 0 ? 0 : colW / 2;
    for (let x = off; x <= size; x += colW) {
      sCtx.beginPath();
      sCtx.moveTo(x, y);
      sCtx.lineTo(x, y + rowH);
      sCtx.stroke();
    }
  }
  const stoneBump = new THREE.CanvasTexture(bumpCanvas);
  stoneBump.wrapS = THREE.RepeatWrapping;
  stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.repeat.set(2, 2);
  stoneBump.anisotropy = maxAniso;

  return { stoneColor, stoneBump };
}

function makeBarkTextures(maxAniso: number): {
  barkColor: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
} {
  const size = 256;
  const col = document.createElement('canvas');
  col.width = size;
  col.height = size;
  const ctx = col.getContext('2d')!;
  ctx.fillStyle = '#3d2a1d';
  ctx.fillRect(0, 0, size, size);

  const bump = makeNoiseCanvas(size, 36, 128, 4545);
  const bCtx = bump.getContext('2d')!;

  let seed = 8821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const w = 2 + rand() * 5;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(22, 14, 9, 0.56)' : 'rgba(92, 66, 44, 0.34)';
    ctx.fillRect(x, 0, w, size);

    bCtx.fillStyle = i % 3 === 0 ? 'rgba(24, 24, 24, 0.65)' : 'rgba(218, 218, 218, 0.38)';
    bCtx.fillRect(x, 0, w, size);
  }

  const barkColor = new THREE.CanvasTexture(col);
  barkColor.colorSpace = THREE.SRGBColorSpace;
  barkColor.wrapS = THREE.RepeatWrapping;
  barkColor.wrapT = THREE.RepeatWrapping;
  barkColor.anisotropy = maxAniso;

  const barkBump = new THREE.CanvasTexture(bump);
  barkBump.wrapS = THREE.RepeatWrapping;
  barkBump.wrapT = THREE.RepeatWrapping;
  barkBump.anisotropy = maxAniso;
  return { barkColor, barkBump };
}

/**
 * Crimson-burgundy clan war banner with weathered edges and pale-gold diamond sigil.
 */
function makeWarBannerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#6a1b19');
  grad.addColorStop(0.45, '#812420');
  grad.addColorStop(1, '#4f1312');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = 'rgba(20, 8, 6, 0.16)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 128, 2);
  }

  ctx.strokeStyle = '#d4a359';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 112, 236);

  ctx.save();
  ctx.translate(64, 96);
  ctx.strokeStyle = '#e5bd78';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(28, 0);
  ctx.lineTo(0, 34);
  ctx.lineTo(-28, 0);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#e5bd78';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(12, 0);
  ctx.lineTo(0, 14);
  ctx.lineTo(-12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const { groundColor, groundBump, groundRoughness } = makeDirtGroundTextures(maxAniso);
  const { stoneColor, stoneBump } = makeMasonryStoneTextures(maxAniso);
  const { barkColor, barkBump } = makeBarkTextures(maxAniso);

  // Weathered cedar timber albedo + bump
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#523826';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 110; i++) {
    const y = (i / 110) * 256;
    wCtx.fillStyle = i % 3 === 0 ? 'rgba(24, 15, 9, 0.48)' : 'rgba(112, 78, 50, 0.36)';
    wCtx.fillRect(0, y, 256, 2 + (i % 3));
  }
  const woodColor = new THREE.CanvasTexture(woodCanvas);
  woodColor.colorSpace = THREE.SRGBColorSpace;
  woodColor.wrapS = THREE.RepeatWrapping;
  woodColor.wrapT = THREE.RepeatWrapping;
  woodColor.anisotropy = maxAniso;

  const woodBumpCanvas = makeNoiseCanvas(256, 30, 128, 777);
  const wbCtx = woodBumpCanvas.getContext('2d')!;
  wbCtx.fillStyle = 'rgba(35,35,35,0.45)';
  for (let y = 0; y < 256; y += 8) {
    wbCtx.fillRect(0, y, 256, 2);
  }
  const woodBump = new THREE.CanvasTexture(woodBumpCanvas);
  woodBump.wrapS = THREE.RepeatWrapping;
  woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.anisotropy = maxAniso;

  // Woven fabric / leather micro-relief bump map for characters
  const clothCanvas = makeNoiseCanvas(128, 24, 128, 991);
  const clCtx = clothCanvas.getContext('2d')!;
  clCtx.strokeStyle = 'rgba(90,90,90,0.38)';
  clCtx.lineWidth = 1;
  for (let i = 0; i < 128; i += 4) {
    clCtx.beginPath();
    clCtx.moveTo(0, i);
    clCtx.lineTo(128, i);
    clCtx.moveTo(i, 0);
    clCtx.lineTo(i, 128);
    clCtx.stroke();
  }
  const clothBump = new THREE.CanvasTexture(clothCanvas);
  clothBump.wrapS = THREE.RepeatWrapping;
  clothBump.wrapT = THREE.RepeatWrapping;
  clothBump.repeat.set(4, 4);

  const bannerColor = makeWarBannerTexture();
  const courtyardSky = makeSkyDomeTexture('courtyard');
  const dungeonSky = makeSkyDomeTexture('dungeon');

  // Soft radial contact shadow disc
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  // Warm ember boss sanctum rune circle
  const runeCanvas = document.createElement('canvas');
  runeCanvas.width = 256;
  runeCanvas.height = 256;
  const rCtx = runeCanvas.getContext('2d')!;
  rCtx.clearRect(0, 0, 256, 256);
  rCtx.strokeStyle = 'rgba(235, 98, 46, 0.88)';
  rCtx.lineWidth = 4;
  rCtx.beginPath();
  rCtx.arc(128, 128, 112, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.lineWidth = 2;
  rCtx.beginPath();
  rCtx.arc(128, 128, 84, 0, Math.PI * 2);
  rCtx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    rCtx.beginPath();
    rCtx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    rCtx.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
    rCtx.stroke();
  }
  const runeCircle = new THREE.CanvasTexture(runeCanvas);
  runeCircle.colorSpace = THREE.SRGBColorSpace;

  return {
    groundColor,
    groundBump,
    groundRoughness,
    stoneColor,
    stoneBump,
    woodColor,
    woodBump,
    barkColor,
    barkBump,
    clothBump,
    bannerColor,
    courtyardSky,
    dungeonSky,
    contactShadow,
    runeCircle,
    dispose: () => {
      groundColor.dispose();
      groundBump.dispose();
      groundRoughness.dispose();
      stoneColor.dispose();
      stoneBump.dispose();
      woodColor.dispose();
      woodBump.dispose();
      barkColor.dispose();
      barkBump.dispose();
      clothBump.dispose();
      bannerColor.dispose();
      courtyardSky.dispose();
      dungeonSky.dispose();
      contactShadow.dispose();
      runeCircle.dispose();
    },
  };
}
