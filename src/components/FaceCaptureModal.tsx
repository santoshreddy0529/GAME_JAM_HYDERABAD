import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, RefreshCw, Sparkles, Upload, User, X } from 'lucide-react';
import {
  buildAvatarProfileFromSource,
  type PlayerAvatarProfile,
} from '../game/avatarPhoto';

interface FaceCaptureModalProps {
  open: boolean;
  existingProfile: PlayerAvatarProfile | null;
  pendingIntentLabel?: string;
  onConfirm: (profile: PlayerAvatarProfile) => void;
  onUseDefault: () => void;
  onClose: () => void;
}

function waitForVideoReady(video: HTMLVideoElement, timeoutMs = 4500): Promise<void> {
  if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      video.removeEventListener('loadedmetadata', checkReady);
      video.removeEventListener('loadeddata', checkReady);
      video.removeEventListener('canplay', checkReady);
      video.removeEventListener('playing', checkReady);
      window.clearTimeout(timer);
    };
    const checkReady = () => {
      if (settled) return;
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        settled = true;
        cleanup();
        resolve();
      }
    };
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        resolve();
      } else {
        reject(new Error('Camera stream started but no video frame arrived.'));
      }
    }, timeoutMs);

    video.addEventListener('loadedmetadata', checkReady);
    video.addEventListener('loadeddata', checkReady);
    video.addEventListener('canplay', checkReady);
    video.addEventListener('playing', checkReady);
  });
}

function describeCameraError(err: unknown): string {
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return 'Camera requires a secure (HTTPS) connection — upload any face photo below.';
  }
  const name = err instanceof Error ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'Camera permission blocked — allow camera access in browser settings and click Retry Camera, or upload a photo below.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera detected on this device — upload any selfie or portrait below.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Camera is currently in use by another app — close it and click Retry Camera, or upload a photo below.';
  }
  return 'Camera stream unavailable — click Retry Camera or upload any selfie below.';
}

export const FaceCaptureModal: React.FC<FaceCaptureModalProps> = ({
  open,
  existingProfile,
  pendingIntentLabel,
  onConfirm,
  onUseDefault,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraStatus, setCameraStatus] = useState<'requesting' | 'live' | 'unavailable'>('requesting');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [captureFlash, setCaptureFlash] = useState(false);
  const [cameraRetryTick, setCameraRetryTick] = useState(0);
  const [previewProfile, setPreviewProfile] = useState<PlayerAvatarProfile | null>(existingProfile);

  useEffect(() => {
    if (!open) return;
    setPreviewProfile(existingProfile);
    setCameraError(null);
  }, [existingProfile, open]);

  useEffect(() => {
    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    if (!open || previewProfile) {
      stopStream();
      return;
    }

    let cancelled = false;
    setCameraStatus('requesting');
    setCameraError(null);

    const acquireStream = async (): Promise<MediaStream> => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('getUserMedia unavailable');
      }
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'user' },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
      } catch (firstErr) {
        const errName = firstErr instanceof Error ? firstErr.name : '';
        // Permission denied won't succeed with relaxed constraints; propagate directly
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
          throw firstErr;
        }
        // Fallback for webcams that reject facingMode/resolution constraints
        return await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
    };

    const startCam = async () => {
      try {
        const stream = await acquireStream();
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) {
          stream.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
          if (!cancelled) {
            setCameraStatus('unavailable');
            setCameraError('Camera preview failed to initialize — click Retry Camera.');
          }
          return;
        }

        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        const readyPromise = waitForVideoReady(video);
        await video.play().catch(() => {});
        await readyPromise;

        if (cancelled) return;
        setCameraStatus('live');
        setCameraError(null);
      } catch (err) {
        stopStream();
        if (!cancelled) {
          setCameraStatus('unavailable');
          setCameraError(describeCameraError(err));
        }
      }
    };

    void startCam();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [open, previewProfile, cameraRetryTick]);

  if (!open) return null;

  const handleCaptureCamera = () => {
    const video = videoRef.current;
    if (!video || cameraStatus !== 'live' || video.readyState < 2 || video.videoWidth <= 0) {
      setCameraError('Camera frame is still warming up — wait a moment and try again.');
      return;
    }
    try {
      setCaptureFlash(true);
      window.setTimeout(() => setCaptureFlash(false), 180);
      const profile = buildAvatarProfileFromSource(video);
      setCameraError(null);
      setPreviewProfile(profile);
    } catch {
      setCameraError('Could not capture frame from camera — please retry or upload a photo.');
    }
  };

  const handleRetryCamera = () => {
    setCameraError(null);
    setPreviewProfile(null);
    setCameraRetryTick((n) => n + 1);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const profile = buildAvatarProfileFromSource(img);
        setCameraError(null);
        setPreviewProfile(profile);
      } catch {
        setCameraError('Could not process that photo — please try another image.');
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setCameraError('Unable to read image file — please select a JPG, PNG, or WebP photo.');
    };
    img.src = url;
    e.target.value = '';
  };

  const toCssHex = (num: number) => `#${num.toString(16).padStart(6, '0')}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0705]/92 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Forge Player Avatar from Photo"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-[#d89c4a]/50 bg-[#150e0a] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d89c4a]/20 bg-[#1b120d] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#ecc284]" />
            <div>
              <h2 className="font-display text-base font-bold tracking-wide text-[#f5ebd8] uppercase sm:text-lg">
                Forge Your Warrior Avatar
              </h2>
              <p className="text-xs text-[#a89378]">
                Capture with camera or upload your photo so your face leads the 3D hero throughout the whole game.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Avatar Capture"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-[#d89c4a]/25 bg-[#241811] text-[#f3e9d8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col items-center gap-5 overflow-y-auto p-6">
          {previewProfile ? (
            <div className="flex w-full flex-col items-center gap-4">
              <div className="relative h-52 w-52 overflow-hidden rounded-full border-4 border-[#ecc284] bg-[#1e140e] shadow-2xl">
                <img
                  src={previewProfile.portraitDataUrl}
                  alt="Captured Player Avatar"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 rounded border border-[#d89c4a]/25 bg-[#1d130e] px-4 py-2.5 text-xs">
                <span className="flex items-center gap-1.5 text-[#d6c2a5]">
                  <span
                    className="inline-block h-3.5 w-3.5 rounded-full border border-white/30"
                    style={{ backgroundColor: toCssHex(previewProfile.skinHex) }}
                  />
                  Skin Tone Synced
                </span>
                <span aria-hidden="true" className="text-[#d89c4a]/40">·</span>
                <span className="flex items-center gap-1.5 text-[#d6c2a5]">
                  <span
                    className="inline-block h-3.5 w-3.5 rounded-full border border-white/30"
                    style={{ backgroundColor: toCssHex(previewProfile.hairHex) }}
                  />
                  Hair Tone Synced
                </span>
                <span aria-hidden="true" className="text-[#d89c4a]/40">·</span>
                <span className="font-semibold text-[#ecc284]">3D Head Mapped</span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onConfirm(previewProfile)}
                  className="font-display flex cursor-pointer items-center gap-2 rounded border border-[#b93228] bg-[#812420] px-6 py-2.5 text-xs font-bold tracking-wider text-[#f5ebd8] uppercase shadow-lg hover:bg-[#9c2b26]"
                >
                  <Check className="h-4 w-4" />
                  <span>{pendingIntentLabel ? `Forge & ${pendingIntentLabel}` : 'Play as This Avatar'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRetryCamera}
                  className="flex cursor-pointer items-center gap-1.5 rounded border border-[#d89c4a]/35 bg-[#241811] px-4 py-2.5 text-xs font-semibold text-[#f3e9d8] hover:border-[#ecc284]"
                >
                  <Camera className="h-3.5 w-3.5 text-[#ecc284]" />
                  <span>Use Camera</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex cursor-pointer items-center gap-1.5 rounded border border-[#d89c4a]/25 bg-[#1b120d] px-4 py-2.5 text-xs font-semibold text-[#d6c2a5] hover:border-[#ecc284]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Choose Photo</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex w-full flex-col items-center gap-4">
              {/* Camera / Placeholder Framing Circle (<video> stays laid out with opacity so frame decoding starts immediately) */}
              <div className="relative flex h-60 w-60 items-center justify-center overflow-hidden rounded-full border-2 border-[#d89c4a]/70 bg-[#120b08] shadow-inner">
                <video
                  ref={videoRef}
                  data-testid="avatar-camera-video"
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full scale-x-[-1] object-cover transition-opacity duration-200 ${
                    cameraStatus === 'live' ? 'opacity-100' : 'opacity-0'
                  }`}
                />

                {cameraStatus !== 'live' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
                    <User className="h-12 w-12 text-[#d89c4a]/70" />
                    <span className="text-xs font-semibold text-[#d6c2a5]">
                      {cameraStatus === 'requesting'
                        ? 'Connecting to camera…'
                        : 'Camera unavailable'}
                    </span>
                  </div>
                )}

                {captureFlash && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-white/75"
                  />
                )}

                {/* Samurai Face Alignment Reticle */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 rounded-full border border-dashed border-[#ecc284]/45"
                />
              </div>

              {cameraError && (
                <p
                  data-testid="camera-error-message"
                  className="max-w-md rounded border border-[#b93228]/45 bg-[#2a1210]/90 px-3.5 py-2 text-center text-xs text-[#fecaca]"
                >
                  {cameraError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3">
                {cameraStatus === 'live' ? (
                  <button
                    type="button"
                    data-testid="capture-face-button"
                    onClick={handleCaptureCamera}
                    className="font-display flex cursor-pointer items-center gap-2 rounded border border-[#b93228] bg-[#812420] px-6 py-2.5 text-xs font-bold tracking-wider text-[#f5ebd8] uppercase shadow-lg hover:bg-[#9c2b26]"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Capture My Face</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="retry-camera-button"
                    onClick={handleRetryCamera}
                    disabled={cameraStatus === 'requesting'}
                    className="flex cursor-pointer items-center gap-2 rounded border border-[#ecc284]/60 bg-[#2e1e12] px-4 py-2.5 text-xs font-bold text-[#fef3c7] hover:bg-[#3d2818] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${cameraStatus === 'requesting' ? 'animate-spin' : ''}`} />
                    <span>{cameraStatus === 'requesting' ? 'Connecting…' : 'Retry Camera'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex cursor-pointer items-center gap-2 rounded border border-[#d89c4a]/60 bg-[#2a1d13] px-5 py-2.5 text-xs font-bold text-[#fef3c7] hover:border-[#ecc284] hover:bg-[#3a2819]"
                >
                  <Upload className="h-4 w-4 text-[#ecc284]" />
                  <span>Upload Face Photo</span>
                </button>

                <button
                  type="button"
                  onClick={onUseDefault}
                  className="cursor-pointer rounded border border-[#d89c4a]/25 bg-[#1b120d] px-4 py-2.5 text-xs font-semibold text-[#a89378] hover:border-[#d89c4a]/55 hover:text-[#f5ebd8]"
                >
                  {pendingIntentLabel ? `Skip & ${pendingIntentLabel}` : 'Use Default Ren'}
                </button>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadFile}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
};
