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
  const [previewProfile, setPreviewProfile] = useState<PlayerAvatarProfile | null>(existingProfile);

  useEffect(() => {
    if (!open) return;
    setPreviewProfile(existingProfile);
  }, [existingProfile, open]);

  useEffect(() => {
    if (!open || previewProfile) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let cancelled = false;
    setCameraStatus('requesting');

    const startCam = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (!cancelled) setCameraStatus('unavailable');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraStatus('live');
      } catch {
        if (!cancelled) setCameraStatus('unavailable');
      }
    };

    void startCam();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, previewProfile]);

  if (!open) return null;

  const handleCaptureCamera = () => {
    if (!videoRef.current || cameraStatus !== 'live') return;
    const profile = buildAvatarProfileFromSource(videoRef.current);
    setPreviewProfile(profile);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const profile = buildAvatarProfileFromSource(img);
        setPreviewProfile(profile);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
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
                Capture or upload your photo so your face leads the 3D hero throughout the whole game.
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
                  onClick={() => setPreviewProfile(null)}
                  className="flex cursor-pointer items-center gap-1.5 rounded border border-[#d89c4a]/35 bg-[#241811] px-4 py-2.5 text-xs font-semibold text-[#f3e9d8] hover:border-[#ecc284]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retake Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex cursor-pointer items-center gap-1.5 rounded border border-[#d89c4a]/25 bg-[#1b120d] px-4 py-2.5 text-xs font-semibold text-[#d6c2a5] hover:border-[#ecc284]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Choose Another File</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex w-full flex-col items-center gap-4">
              {/* Camera / Placeholder Framing Circle */}
              <div className="relative flex h-60 w-60 items-center justify-center overflow-hidden rounded-full border-2 border-[#d89c4a]/70 bg-[#120b08] shadow-inner">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full scale-x-[-1] object-cover ${
                    cameraStatus === 'live' ? 'block' : 'hidden'
                  }`}
                />

                {cameraStatus !== 'live' && (
                  <div className="flex flex-col items-center gap-2 px-6 text-center">
                    <User className="h-12 w-12 text-[#d89c4a]/70" />
                    <span className="text-xs font-semibold text-[#d6c2a5]">
                      {cameraStatus === 'requesting'
                        ? 'Connecting to camera…'
                        : 'Camera not detected — upload any selfie or portrait below'}
                    </span>
                  </div>
                )}

                {/* Samurai Face Alignment Reticle */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 rounded-full border border-dashed border-[#ecc284]/45"
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                {cameraStatus === 'live' && (
                  <button
                    type="button"
                    onClick={handleCaptureCamera}
                    className="font-display flex cursor-pointer items-center gap-2 rounded border border-[#b93228] bg-[#812420] px-6 py-2.5 text-xs font-bold tracking-wider text-[#f5ebd8] uppercase shadow-lg hover:bg-[#9c2b26]"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Capture My Face</span>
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
