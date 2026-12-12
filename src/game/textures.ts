import * as THREE from 'three';

export interface ProceduralTextureSet {
  groundColor: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  groundRoughness: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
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
 * Generates golden-hour sunset sky matching the reference video (00:00-00:07):
 * Warm amber horizon haze (#ecc284 -> #d89c59), dusty taupe clouds, deep umber twilight zenith.
 */
function makeSkyDomeTexture(variant: 'courtyard' | 'dungeon'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  if (variant === 'courtyard') {
    skyGrad.addColorStop(0.0, '#2a201b');
    skyGrad.addColorStop(0.26, '#564133');
    skyGrad.addColorStop(0.45, '#8c694d');
    skyGrad.addColorStop(0.60, '#c89258');
    skyGrad.addColorStop(0.71, '#ecc284');
    skyGrad.addColorStop(0.84, '#9b734e');
    skyGrad.addColorStop(1.0, '#3e2c1e');
  } else {
    // Scorched Ember-Eclipse Sky harmonizing with the video's warm umber/crimson palette
    skyGrad.addColorStop(0.0, '#120b09');
    skyGrad.addColorStop(0.32, '#281511');
    skyGrad.addColorStop(0.55, '#592319');
    skyGrad.addColorStop(0.70, '#8f3920');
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

  // Soft sunlit taupe & golden-hour cloud banks
  for (let i = 0; i < 34; i++) {
    const cx = rand() * 1024;
    const cy = 140 + rand() * 200;
    const rx = 100 + rand() * 190;
    const ry = 18 + rand() * 34;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    if (variant === 'courtyard') {
      const warm = i % 2 === 0 ? 'rgba(236, 194, 132, 0.24)' : 'rgba(92, 68, 52, 0.28)';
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

  // Low Golden Sunset Sunburst / Blood-Ember Eclipse Glow
  const sunX = variant === 'courtyard' ? 230 : 512;
  const sunY = variant === 'courtyard' ? 275 : 225;
  const halo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 210);
  halo.addColorStop(0, variant === 'courtyard' ? 'rgba(255, 241, 204, 0.85)' : 'rgba(255, 138, 76, 0.72)');
  halo.addColorStop(0.35, variant === 'courtyard' ? 'rgba(236, 184, 108, 0.34)' : 'rgba(196, 62, 34, 0.28)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 210, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = variant === 'courtyard' ? '#fff4d4' : '#ffb88c';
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
 * Packed ochre-earth courtyard dirt scattered with burnt-orange & amber maple leaves.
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

  // Base warm roasted ochre dirt
  ctx.fillStyle = '#9a7144';
  ctx.fillRect(0, 0, size, size);

  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Mottled packed soil & dust patches
  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 44;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const tone = i % 3 === 0 ? 'rgba(198, 152, 96, 0.24)' : i % 3 === 1 ? 'rgba(78, 51, 30, 0.22)' : 'rgba(138, 97, 56, 0.2)';
    g.addColorStop(0, tone);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine dirt pebbles & ruts
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(62, 40, 22, 0.32)' : 'rgba(216, 178, 124, 0.26)';
    ctx.fillRect(x, y, 1.5 + rand() * 2.5, 1.5 + rand() * 2.5);
  }

  // Scattered burnt-orange & amber autumn leaves on earth
  const leafColors = ['#c86428', '#d98236', '#9e441c', '#b55622', '#e09d46'];
  for (let i = 0; i < 165; i++) {
    const lx = rand() * size;
    const ly = rand() * size;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.fillStyle = leafColors[i % leafColors.length];
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2 + rand() * 3.0, 1.4 + rand() * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const groundColor = new THREE.CanvasTexture(colCanvas);
  groundColor.colorSpace = THREE.SRGBColorSpace;
  groundColor.wrapS = THREE.RepeatWrapping;
  groundColor.wrapT = THREE.RepeatWrapping;
  groundColor.repeat.set(14, 14);
  groundColor.anisotropy = maxAniso;

  const bumpCanvas = makeNoiseCanvas(256, 42, 128, 8181);
  const bCtx = bumpCanvas.getContext('2d')!;
  for (let i = 0; i < 140; i++) {
    bCtx.fillStyle = rand() > 0.5 ? 'rgba(210,210,210,0.3)' : 'rgba(40,40,40,0.35)';
    bCtx.beginPath();
    bCtx.arc(rand() * 256, rand() * 256, 3 + rand() * 8, 0, Math.PI * 2);
    bCtx.fill();
  }
  const groundBump = new THREE.CanvasTexture(bumpCanvas);
  groundBump.wrapS = THREE.RepeatWrapping;
  groundBump.wrapT = THREE.RepeatWrapping;
  groundBump.repeat.set(14, 14);
  groundBump.anisotropy = maxAniso;

  const roughCanvas = makeNoiseCanvas(256, 34, 212, 9191);
  const groundRoughness = new THREE.CanvasTexture(roughCanvas);
  groundRoughness.wrapS = THREE.RepeatWrapping;
  groundRoughness.wrapT = THREE.RepeatWrapping;
  groundRoughness.repeat.set(14, 14);

  return { groundColor, groundBump, groundRoughness };
}

/**
 * Weathered warm taupe cobblestone masonry for staircases, gatehouse retaining walls, and dungeon blocks.
 */
function makeMasonryStoneTextures(maxAniso: number): {
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
} {
  const size = 256;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const ctx = colCanvas.getContext('2d')!;

  ctx.fillStyle = '#5f564b';
  ctx.fillRect(0, 0, size, size);

  let seed = 31337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Brick/cobble blocks with warm granite & subtle olive moss variations
  const rowH = 32;
  const colW = 64;
  for (let row = 0; row < size / rowH; row++) {
    const offset = row % 2 === 0 ? 0 : colW / 2;
    for (let x = -colW; x < size + colW; x += colW) {
      const bx = x + offset;
      const by = row * rowH;
      const shade = 82 + Math.floor(rand() * 28);
      const moss = rand() > 0.74;
      ctx.fillStyle = moss
        ? `rgb(${shade - 14}, ${shade + 4}, ${shade - 18})`
        : `rgb(${shade + 8}, ${shade}, ${shade - 10})`;
      ctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);
      ctx.strokeStyle = 'rgba(34, 29, 24, 0.72)';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1, by + 1, colW - 2, rowH - 2);
    }
  }

  const stoneColor = new THREE.CanvasTexture(colCanvas);
  stoneColor.colorSpace = THREE.SRGBColorSpace;
  stoneColor.wrapS = THREE.RepeatWrapping;
  stoneColor.wrapT = THREE.RepeatWrapping;
  stoneColor.repeat.set(2, 2);
  stoneColor.anisotropy = maxAniso;

  const bumpCanvas = makeNoiseCanvas(256, 36, 144, 1337);
  const sCtx = bumpCanvas.getContext('2d')!;
  sCtx.strokeStyle = 'rgba(18, 18, 18, 0.9)';
  sCtx.lineWidth = 4;
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    sCtx.beginPath();
    sCtx.moveTo(0, y);
    sCtx.lineTo(256, y);
    sCtx.stroke();
    const off = row % 2 === 0 ? 0 : 32;
    for (let x = off; x <= 256; x += 64) {
      sCtx.beginPath();
      sCtx.moveTo(x, y);
      sCtx.lineTo(x, y + 32);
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

/**
 * Crimson-burgundy clan war banner with weathered edges and pale-gold diamond sigil (seen in 00:00-00:07).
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

  // Subtle fabric weave
  ctx.fillStyle = 'rgba(20, 8, 6, 0.16)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 128, 2);
  }

  // Gold side borders
  ctx.strokeStyle = '#d4a359';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 112, 236);

  // Clan Diamond Sigil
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

  // Weathered cedar timber albedo + bump
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#4e3625';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 96; i++) {
    const y = (i / 96) * 256;
    wCtx.fillStyle = i % 3 === 0 ? 'rgba(26, 16, 10, 0.48)' : 'rgba(104, 72, 46, 0.35)';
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
  const clothCanvas = makeNoiseCanvas(128, 22, 128, 991);
  const clCtx = clothCanvas.getContext('2d')!;
  clCtx.strokeStyle = 'rgba(90,90,90,0.35)';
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
      clothBump.dispose();
      bannerColor.dispose();
      courtyardSky.dispose();
      dungeonSky.dispose();
      contactShadow.dispose();
      runeCircle.dispose();
    },
  };
}
