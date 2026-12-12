import React from 'react';
import { ASSET_PATHS, FOUR_DEMON_TERRITORIES } from '../game/constants';
import type { CinematicSceneDef } from '../game/types';
import { ParchmentScroll } from './ParchmentScroll';

interface CinematicOverlayProps {
  kind: 'opening' | 'finale';
  scene: CinematicSceneDef;
  totalScenes: number;
  customHeroPortrait?: string | null;
  onNext: () => void;
  onSkip: () => void;
}

export const CinematicOverlay: React.FC<CinematicOverlayProps> = ({
  kind,
  scene,
  totalScenes,
  customHeroPortrait,
  onNext,
  onSkip,
}) => {
  const isFinaleTerritories = kind === 'finale' && scene.id === 'four_territories';
  const resolvePortrait = (src?: string) =>
    src === ASSET_PATHS.heroPortrait && customHeroPortrait ? customHeroPortrait : src;
  const primaryPortrait = resolvePortrait(scene.portrait);
  const secondaryPortrait = resolvePortrait(scene.secondaryPortrait);

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between">
      {/* Top Cinema Letterbox Bar */}
      <div className="flex items-center justify-between border-b border-[#d89c4a]/20 bg-[#120c09]/95 px-6 py-4 sm:px-10">
        <div className="flex items-center gap-3 text-xs tracking-widest text-[#ecc284] uppercase">
          <span>{scene.panelTag}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num text-[#a89378]">
            {scene.index} / {totalScenes}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onSkip();
          }}
          className="cursor-pointer rounded border border-[#d89c4a]/30 bg-[#211610] px-3.5 py-1.5 text-xs font-semibold text-[#d6c2a5] transition-colors hover:border-[#ecc284] hover:text-white whitespace-nowrap shrink-0"
        >
          Skip Story
        </button>
      </div>

      {/* Middle Manga-Style Visual Framing */}
      <div className="pointer-events-none flex flex-1 items-center justify-between px-6 py-4 sm:px-12">
        {primaryPortrait && !scene.isMasterScroll && (
          <div className="hidden overflow-hidden rounded border-2 border-[#d89c4a]/55 bg-[#160f0b]/95 shadow-2xl md:block md:w-48 lg:w-56">
            <div className="aspect-[3/4] w-full overflow-hidden">
              <img
                src={primaryPortrait}
                alt={scene.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="border-t border-[#d89c4a]/20 bg-[#120c09] px-3 py-2 text-center text-xs font-semibold text-[#f3e9d8]">
              {scene.title}
            </div>
          </div>
        )}

        <div className="flex-1" />

        {secondaryPortrait && (
          <div className="hidden overflow-hidden rounded border-2 border-[#8f251e]/70 bg-[#160f0b]/95 shadow-2xl md:block md:w-44 lg:w-52">
            <div className="aspect-[3/4] w-full overflow-hidden">
              <img
                src={secondaryPortrait}
                alt={scene.speaker}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
          </div>
        )}
      </div>

      {/* Four Demon Territories Card Strip on Final Epilogue Scene */}
      {isFinaleTerritories && (
        <div className="mx-auto mb-3 grid w-full max-w-4xl grid-cols-2 gap-3 px-6 sm:grid-cols-4">
          {FOUR_DEMON_TERRITORIES.map((t) => (
            <div
              key={t.name}
              className="rounded border border-[#8f251e]/60 bg-[#18100c]/95 p-3 text-left shadow-lg"
            >
              <div className="font-display text-xs font-bold text-[#ecc284]">{t.name}</div>
              <div className="mt-1 text-[11px] font-medium text-[#f3e9d8]">{t.ruler}</div>
              <div className="mt-1 text-[11px] leading-snug text-[#a89378]">{t.summary}</div>
            </div>
          ))}
        </div>
      )}

      {/* Bottom Dialogue / Master Parchment Scroll */}
      <div className="border-t border-[#d89c4a]/20 bg-[#120c09]/95 px-6 py-5 sm:px-10 sm:py-6">
        {scene.isMasterScroll ? (
          <ParchmentScroll
            speaker={scene.speaker}
            dialogue={scene.dialogue}
            ctaLabel={scene.actionCta ?? 'Continue'}
            onContinue={onNext}
          />
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              {primaryPortrait && (
                <div className="h-16 w-14 shrink-0 overflow-hidden rounded border border-[#d89c4a]/50 bg-[#1c130e] md:hidden">
                  <img
                    src={primaryPortrait}
                    alt={scene.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#ecc284] uppercase">
                  <span>{scene.speaker}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#a89378]">{scene.title}</span>
                </div>
                <p className="font-display mt-1.5 text-base leading-relaxed text-[#f5ebd8] sm:text-lg">
                  {scene.dialogue}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onNext();
              }}
              className="font-display cursor-pointer self-end rounded border border-[#d89c4a]/60 bg-[#2a1d13] px-6 py-2.5 text-xs font-bold tracking-wider text-[#f5ebd8] uppercase transition-colors hover:bg-[#3a281a] sm:self-center whitespace-nowrap shrink-0"
            >
              {scene.actionCta ?? 'Next Scene'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
