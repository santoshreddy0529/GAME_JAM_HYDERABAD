export interface PlayerAvatarProfile {
  portraitDataUrl: string;
  faceTextureDataUrl: string;
  skinHex: number;
  hairHex: number;
  capturedAt: number;
}

const AVATAR_STORAGE_KEY = 'reborn_last_oath_avatar_v1';
const AVATAR_PROMPTED_KEY = 'reborn_last_oath_avatar_prompted_v1';

function rgbToHexNumber(r: number, g: number, b: number): number {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return (cr << 16) | (cg << 8) | cb;
}

function sampleRegionAverage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fallback: { r: number; g: number; b: number }
): { r: number; g: number; b: number } {
  const sx = Math.max(0, Math.floor(x));
  const sy = Math.max(0, Math.floor(y));
  const sw = Math.max(1, Math.floor(w));
  const sh = Math.max(1, Math.floor(h));
  const data = ctx.getImageData(sx, sy, sw, sh).data;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let fgCount = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    // Skip transparent or bright white studio background pixels
    if (a < 100 || (r > 230 && g > 230 && b > 230)) continue;
    rSum += r;
    gSum += g;
    bSum += b;
    fgCount++;
  }
  if (fgCount < 16) {
    return fallback;
  }
  return {
    r: rSum / fgCount,
    g: gSum / fgCount,
    b: bSum / fgCount,
  };
}

/**
 * Estimates the face region centroid and radius inside a photo/video frame by scanning
 * upper-center skin-tone likelihood so full-body portraits and selfies frame accurately.
 */
function detectFaceBounds(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  srcW: number,
  srcH: number
): { cropX: number; cropY: number; cropDim: number } {
  const probeW = 96;
  const probeH = Math.max(48, Math.round((srcH / Math.max(1, srcW)) * probeW));
  const probe = document.createElement('canvas');
  probe.width = probeW;
  probe.height = probeH;
  const pCtx = probe.getContext('2d', { willReadFrequently: true })!;
  pCtx.drawImage(source, 0, 0, probeW, probeH);

  const isTallPortrait = srcH > srcW * 1.15;
  const img = pCtx.getImageData(0, 0, probeW, probeH).data;
  let wSum = 0;
  let xSum = 0;
  let ySum = 0;
  const minX = Math.floor(probeW * (isTallPortrait ? 0.26 : 0.16));
  const maxX = Math.ceil(probeW * (isTallPortrait ? 0.74 : 0.84));
  // Full-body portraits keep the head in the top ~32%; selfies allow down to 64%
  const minY = Math.floor(probeH * (isTallPortrait ? 0.02 : 0.06));
  const maxY = Math.ceil(probeH * (isTallPortrait ? 0.32 : 0.64));

  const skinPts: Array<{ x: number; y: number }> = [];
  for (let y = minY; y < maxY; y++) {
    for (let x = minX; x < maxX; x++) {
      const idx = (y * probeW + x) * 4;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      const a = img[idx + 3];
      if (a < 120 || (r > 232 && g > 232 && b > 232)) continue;
      // Classic RGB skin-tone heuristic
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      if (
        r > 105 &&
        g > 55 &&
        b > 35 &&
        maxC - minC > 14 &&
        Math.abs(r - g) > 12 &&
        r > g &&
        g > b * 0.92 &&
        r > b + 16
      ) {
        const centerBias = 1 - Math.abs(x / probeW - 0.5) * 1.25;
        const topBias = 1 - ((y - minY) / Math.max(1, maxY - minY)) * 0.35;
        const wt = Math.max(0.1, centerBias * topBias);
        wSum += wt;
        xSum += x * wt;
        ySum += y * wt;
        skinPts.push({ x, y });
      }
    }
  }

  if (wSum < 10 || skinPts.length < 18) {
    const cropDim = isTallPortrait ? Math.round(srcW * 0.34) : Math.round(Math.min(srcW, srcH) * 0.68);
    return {
      cropX: Math.max(0, (srcW - cropDim) * 0.5),
      cropY: isTallPortrait ? Math.max(0, srcH * 0.02) : Math.max(0, (srcH - cropDim) * 0.2),
      cropDim,
    };
  }

  const cx = (xSum / wSum / probeW) * srcW;
  const cy = (ySum / wSum / probeH) * srcH;

  let distSum = 0;
  for (const pt of skinPts) {
    const px = (pt.x / probeW) * srcW;
    const py = (pt.y / probeH) * srcH;
    distSum += Math.hypot(px - cx, py - cy);
  }
  const avgRadius = distSum / skinPts.length;
  const minDim = isTallPortrait ? srcW * 0.26 : Math.min(srcW, srcH) * 0.44;
  const maxDim = isTallPortrait ? srcW * 0.40 : Math.min(srcW, srcH) * 0.78;
  const rawDim = Math.max(minDim, Math.min(maxDim, avgRadius * 2.9));
  const cropDim = Math.min(Math.min(srcW, srcH), Math.max(64, Math.round(rawDim)));

  // Nudge crop slightly upward so eyes sit centered and messy hair crown frames cleanly
  const cropX = Math.max(0, Math.min(srcW - cropDim, cx - cropDim * 0.5));
  const cropY = Math.max(0, Math.min(srcH - cropDim, cy - cropDim * 0.5));

  return { cropX, cropY, cropDim };
}

/**
 * Captures a crisp, selfie-mirrored still frame from a live <video> element so face bounds
 * and texture generation operate on the exact same frozen frame shown in the camera preview.
 */
function snapshotVideoFrame(video: HTMLVideoElement): HTMLCanvasElement {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h || video.readyState < 2) {
    throw new Error('Camera video stream is not ready yet.');
  }
  const snap = document.createElement('canvas');
  snap.width = w;
  snap.height = h;
  const ctx = snap.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for camera capture.');
  }
  // Mirror horizontally to match the live selfie preview
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, w, h);
  return snap;
}

/**
 * Generates a stylized dark-fantasy portrait + seamless 3D UV face texture + skin/hair colors
 * directly from a player webcam frame or uploaded photo.
 */
export function buildAvatarProfileFromSource(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
): PlayerAvatarProfile {
  const size = 256;

  const workingSource: HTMLImageElement | HTMLCanvasElement =
    source instanceof HTMLVideoElement ? snapshotVideoFrame(source) : source;

  const srcW =
    workingSource instanceof HTMLImageElement
      ? workingSource.naturalWidth || workingSource.width || 256
      : workingSource.width;
  const srcH =
    workingSource instanceof HTMLImageElement
      ? workingSource.naturalHeight || workingSource.height || 256
      : workingSource.height;

  const { cropX, cropY, cropDim } = detectFaceBounds(workingSource, srcW, srcH);

  // 1. Sample raw colors from the aligned face crop
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = size;
  rawCanvas.height = size;
  const rawCtx = rawCanvas.getContext('2d', { willReadFrequently: true })!;
  rawCtx.drawImage(workingSource, cropX, cropY, cropDim, cropDim, 0, 0, size, size);

  // Center cheek/forehead skin sample
  const skinRgb = sampleRegionAverage(
    rawCtx,
    size * 0.34,
    size * 0.42,
    size * 0.32,
    size * 0.24,
    { r: 222, g: 182, b: 152 }
  );
  const skinLuma = 0.299 * skinRgb.r + 0.587 * skinRgb.g + 0.114 * skinRgb.b;
  const skinBoost = skinLuma < 90 ? 90 / Math.max(24, skinLuma) : skinLuma > 224 ? 224 / skinLuma : 1.0;
  const sr = Math.min(255, Math.round(skinRgb.r * skinBoost));
  const sg = Math.min(255, Math.round(skinRgb.g * skinBoost));
  const sb = Math.min(255, Math.round(skinRgb.b * skinBoost));
  const skinHex = rgbToHexNumber(sr, sg, sb);

  // Top crown hair sample (ignore pale skin/highlights so hair stays true to dark/rich tone)
  const hairBand = rawCtx.getImageData(
    Math.floor(size * 0.24),
    Math.floor(size * 0.03),
    Math.floor(size * 0.52),
    Math.floor(size * 0.2)
  ).data;
  const hairPixels: Array<{ r: number; g: number; b: number; luma: number }> = [];
  for (let i = 0; i < hairBand.length; i += 4) {
    const r = hairBand[i];
    const g = hairBand[i + 1];
    const b = hairBand[i + 2];
    const a = hairBand[i + 3];
    if (a < 120 || (r > 224 && g > 224 && b > 224)) continue;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    // Exclude forehead skin-bright pixels when darker hair strands exist
    if (luma < 175) {
      hairPixels.push({ r, g, b, luma });
    }
  }
  let hairRgb = { r: 54, g: 34, b: 24 };
  if (hairPixels.length >= 16) {
    hairPixels.sort((a, b) => a.luma - b.luma);
    const takeCount = Math.max(8, Math.floor(hairPixels.length * 0.55));
    let hr = 0;
    let hg = 0;
    let hb = 0;
    for (let i = 0; i < takeCount; i++) {
      hr += hairPixels[i].r;
      hg += hairPixels[i].g;
      hb += hairPixels[i].b;
    }
    hairRgb = { r: hr / takeCount, g: hg / takeCount, b: hb / takeCount };
  }
  const hairHex = rgbToHexNumber(hairRgb.r * 0.92, hairRgb.g * 0.92, hairRgb.b * 0.92);

  // 2. Stylized portrait for HUD medallions & cinematics
  const portCanvas = document.createElement('canvas');
  portCanvas.width = size;
  portCanvas.height = size;
  const pCtx = portCanvas.getContext('2d')!;
  pCtx.filter = 'contrast(1.1) saturate(1.06)';
  pCtx.drawImage(rawCanvas, 0, 0);
  pCtx.filter = 'none';

  const vig = pCtx.createRadialGradient(size * 0.5, size * 0.45, size * 0.28, size * 0.5, size * 0.5, size * 0.58);
  vig.addColorStop(0, 'rgba(236, 194, 132, 0.05)');
  vig.addColorStop(0.72, 'rgba(20, 12, 8, 0.18)');
  vig.addColorStop(1, 'rgba(14, 8, 5, 0.72)');
  pCtx.fillStyle = vig;
  pCtx.fillRect(0, 0, size, size);

  const portraitDataUrl = portCanvas.toDataURL('image/jpeg', 0.9);

  // 3. Seamless UV face texture for Ren's 3D curved facePlate
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = size;
  faceCanvas.height = size;
  const fCtx = faceCanvas.getContext('2d')!;

  // Start transparent, paint soft-feathered facial features in center, then feather smoothly
  fCtx.clearRect(0, 0, size, size);

  const faceLayer = document.createElement('canvas');
  faceLayer.width = size;
  faceLayer.height = size;
  const flCtx = faceLayer.getContext('2d')!;
  flCtx.filter = 'contrast(1.04) brightness(1.03) saturate(1.02)';
  // Focus tightly on eyes + nose + cheeks + mouth inside UV bounds
  flCtx.drawImage(rawCanvas, size * 0.17, size * 0.21, size * 0.66, size * 0.68, 0, 0, size, size);
  flCtx.filter = 'none';

  // Soft radial alpha mask so cheekbones, brow & jaw dissolve naturally into the 3D skull skin
  flCtx.globalCompositeOperation = 'destination-in';
  const alphaMask = flCtx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.18,
    size * 0.5,
    size * 0.5,
    size * 0.48
  );
  alphaMask.addColorStop(0.0, 'rgba(255,255,255,1)');
  alphaMask.addColorStop(0.56, 'rgba(255,255,255,0.96)');
  alphaMask.addColorStop(0.8, 'rgba(255,255,255,0.45)');
  alphaMask.addColorStop(1.0, 'rgba(255,255,255,0)');
  flCtx.fillStyle = alphaMask;
  flCtx.fillRect(0, 0, size, size);
  flCtx.globalCompositeOperation = 'source-over';

  // Subtle warm skin undercoat + feathered face core
  fCtx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, 0.18)`;
  fCtx.beginPath();
  fCtx.ellipse(size * 0.5, size * 0.5, size * 0.46, size * 0.48, 0, 0, Math.PI * 2);
  fCtx.fill();
  fCtx.drawImage(faceLayer, 0, 0);

  const faceTextureDataUrl = faceCanvas.toDataURL('image/png');

  return {
    portraitDataUrl,
    faceTextureDataUrl,
    skinHex,
    hairHex,
    capturedAt: Date.now(),
  };
}

export function loadSavedAvatarProfile(): PlayerAvatarProfile | null {
  try {
    const raw = localStorage.getItem(AVATAR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlayerAvatarProfile;
    if (
      parsed &&
      typeof parsed.portraitDataUrl === 'string' &&
      typeof parsed.faceTextureDataUrl === 'string' &&
      typeof parsed.skinHex === 'number' &&
      typeof parsed.hairHex === 'number'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAvatarProfile(profile: PlayerAvatarProfile): void {
  try {
    localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(profile));
    localStorage.setItem(AVATAR_PROMPTED_KEY, '1');
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedAvatarProfile(): void {
  try {
    localStorage.removeItem(AVATAR_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadHasPromptedAvatar(): boolean {
  try {
    return localStorage.getItem(AVATAR_PROMPTED_KEY) === '1' || Boolean(loadSavedAvatarProfile());
  } catch {
    return false;
  }
}

export function markAvatarPrompted(): void {
  try {
    localStorage.setItem(AVATAR_PROMPTED_KEY, '1');
  } catch {
    // Ignore
  }
}
