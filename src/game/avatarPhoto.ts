export interface PlayerAvatarProfile {
  portraitDataUrl: string;
  faceTextureDataUrl: string;
  skinHex: number;
  hairHex: number;
  capturedAt: number;
}

const AVATAR_STORAGE_KEY = 'reborn_last_oath_avatar_v1';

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
    if (a < 100 || (r > 228 && g > 228 && b > 228)) continue;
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
 * Generates a stylized dark-fantasy portrait + 3D UV face texture + skin/hair colors
 * directly from a player webcam frame or uploaded photo.
 */
export function buildAvatarProfileFromSource(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
): PlayerAvatarProfile {
  const size = 256;

  // Source natural dimensions
  const srcW =
    source instanceof HTMLVideoElement
      ? source.videoWidth || 640
      : source instanceof HTMLImageElement
        ? source.naturalWidth || source.width || 256
        : source.width;
  const srcH =
    source instanceof HTMLVideoElement
      ? source.videoHeight || 480
      : source instanceof HTMLImageElement
        ? source.naturalHeight || source.height || 256
        : source.height;

  // Center-crop square focused on head/face region (supports both webcam landscape & full-body portrait photos)
  const isTallPortrait = srcH > srcW * 1.15;
  const cropDim = isTallPortrait ? Math.round(srcW * 0.56) : Math.round(Math.min(srcW, srcH) * 0.88);
  const cropX = Math.max(0, (srcW - cropDim) * 0.5);
  const cropY = isTallPortrait ? Math.max(0, srcH * 0.03) : Math.max(0, (srcH - cropDim) * 0.28);

  // 1. Sample raw colors before stylization
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = size;
  rawCanvas.height = size;
  const rawCtx = rawCanvas.getContext('2d', { willReadFrequently: true })!;
  rawCtx.drawImage(source, cropX, cropY, cropDim, cropDim, 0, 0, size, size);

  // Center cheek/forehead skin sample
  const skinRgb = sampleRegionAverage(
    rawCtx,
    size * 0.36,
    size * 0.42,
    size * 0.28,
    size * 0.24,
    { r: 220, g: 180, b: 150 }
  );
  // Clamp luminance so dark rooms still yield visible natural skin
  const skinLuma = 0.299 * skinRgb.r + 0.587 * skinRgb.g + 0.114 * skinRgb.b;
  const skinBoost = skinLuma < 85 ? 85 / Math.max(24, skinLuma) : skinLuma > 225 ? 225 / skinLuma : 1.0;
  const skinHex = rgbToHexNumber(
    skinRgb.r * skinBoost,
    skinRgb.g * skinBoost,
    skinRgb.b * skinBoost
  );

  // Top crown hair sample
  const hairRgb = sampleRegionAverage(
    rawCtx,
    size * 0.34,
    size * 0.08,
    size * 0.32,
    size * 0.16,
    { r: 58, g: 38, b: 28 }
  );
  const hairHex = rgbToHexNumber(hairRgb.r * 0.9, hairRgb.g * 0.9, hairRgb.b * 0.9);

  // 2. Stylized portrait for HUD medallions & cinematics (warm golden-hour rim vignette)
  const portCanvas = document.createElement('canvas');
  portCanvas.width = size;
  portCanvas.height = size;
  const pCtx = portCanvas.getContext('2d')!;
  pCtx.filter = 'contrast(1.12) saturate(1.06)';
  pCtx.drawImage(rawCanvas, 0, 0);
  pCtx.filter = 'none';

  // Subtle warm dark-fantasy edge vignette
  const vig = pCtx.createRadialGradient(size * 0.5, size * 0.45, size * 0.28, size * 0.5, size * 0.5, size * 0.58);
  vig.addColorStop(0, 'rgba(236, 194, 132, 0.04)');
  vig.addColorStop(0.72, 'rgba(20, 12, 8, 0.18)');
  vig.addColorStop(1, 'rgba(14, 8, 5, 0.72)');
  pCtx.fillStyle = vig;
  pCtx.fillRect(0, 0, size, size);

  const portraitDataUrl = portCanvas.toDataURL('image/jpeg', 0.88);

  // 3. Soft feathered face texture for Ren's 3D head faceplate
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = size;
  faceCanvas.height = size;
  const fCtx = faceCanvas.getContext('2d')!;

  // Fill backdrop with sampled skin color so edges blend cleanly into the 3D skull
  const skinCss = `rgb(${Math.round(skinRgb.r * skinBoost)}, ${Math.round(skinRgb.g * skinBoost)}, ${Math.round(skinRgb.b * skinBoost)})`;
  fCtx.fillStyle = skinCss;
  fCtx.fillRect(0, 0, size, size);

  // Clip elliptical face core from the photo
  fCtx.save();
  fCtx.beginPath();
  fCtx.ellipse(size * 0.5, size * 0.52, size * 0.34, size * 0.4, 0, 0, Math.PI * 2);
  fCtx.clip();
  fCtx.drawImage(rawCanvas, size * 0.14, size * 0.14, size * 0.72, size * 0.76, 0, 0, size, size);
  fCtx.restore();

  // Feather perimeter smoothly into skinCss
  const edgeFade = fCtx.createRadialGradient(size * 0.5, size * 0.52, size * 0.24, size * 0.5, size * 0.52, size * 0.46);
  edgeFade.addColorStop(0, 'rgba(0,0,0,0)');
  edgeFade.addColorStop(0.68, 'rgba(0,0,0,0)');
  edgeFade.addColorStop(
    1,
    `rgba(${Math.round(skinRgb.r * skinBoost)}, ${Math.round(skinRgb.g * skinBoost)}, ${Math.round(skinRgb.b * skinBoost)}, 1)`
  );
  fCtx.fillStyle = edgeFade;
  fCtx.fillRect(0, 0, size, size);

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
