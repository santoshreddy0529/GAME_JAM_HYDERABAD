import React from 'react';
import { ASSET_PATHS } from '../game/constants';

interface ParchmentScrollProps {
  speaker: string;
  dialogue: string;
  ctaLabel: string;
  onContinue: () => void;
}

export const ParchmentScroll: React.FC<ParchmentScrollProps> = ({
  speaker,
  dialogue,
  ctaLabel,
  onContinue,
}) => {
  return (
    <div className="animate-scroll-unfurl relative mx-auto w-full max-w-2xl px-4">
      {/* Top wooden scroll roller */}
      <div className="mx-auto flex h-4 w-[104%] -translate-x-[2%] items-center justify-between rounded-full border border-[#5c3d24] bg-[#3b2616] px-2 shadow-lg">
        <span className="h-2.5 w-2.5 rounded-full bg-[#b48a3e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#b48a3e]" />
      </div>

      {/* Aged parchment body */}
      <div
        className="relative border-x-2 border-[#8c6b43] px-7 py-6 text-[#2c1d11] shadow-2xl"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, #f7ebd0 0%, #ead6ab 65%, #d6bc89 100%)',
        }}
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {/* Master Kenji Portrait Medallion */}
          <div className="shrink-0 self-center sm:self-start">
            <div className="h-24 w-20 overflow-hidden rounded border-2 border-[#785432] bg-[#1a1612] shadow-md">
              <img
                src={ASSET_PATHS.masterPortrait}
                alt="Master Kenji"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
          </div>

          <div className="flex-1">
            <div className="mb-1.5 flex items-center gap-3">
              <span className="font-display text-sm font-bold tracking-wider text-[#7c1d1d] uppercase">
                {speaker}
              </span>
              <span className="h-px flex-1 bg-[#9c7b50]/60" />
              {/* Crimson Wax Seal */}
              <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
                <circle cx="14" cy="14" r="12" fill="#8b1e1e" stroke="#591010" strokeWidth="1.5" />
                <path
                  d="M14 6 L16 12 L22 14 L16 16 L14 22 L12 16 L6 14 L12 12 Z"
                  fill="#d4a359"
                />
              </svg>
            </div>

            <p className="font-display text-base leading-relaxed font-medium text-[#24160b] sm:text-lg">
              {dialogue}
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end border-t border-[#9c7b50]/40 pt-4">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onContinue();
            }}
            className="font-display cursor-pointer rounded border border-[#5c1616] bg-[#7c1d1d] px-6 py-2.5 text-sm font-bold tracking-wide text-[#f7ebd0] shadow transition-transform duration-150 hover:bg-[#962424] active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            {ctaLabel}
          </button>
        </div>
      </div>

      {/* Bottom wooden scroll roller */}
      <div className="mx-auto flex h-4 w-[104%] -translate-x-[2%] items-center justify-between rounded-full border border-[#5c3d24] bg-[#3b2616] px-2 shadow-lg">
        <span className="h-2.5 w-2.5 rounded-full bg-[#b48a3e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#b48a3e]" />
      </div>
    </div>
  );
};
