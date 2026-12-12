import React, { useEffect } from 'react';
import { Camera, Compass, Shield } from 'lucide-react';
import { ASSET_PATHS } from '../game/constants';
import type { StageId } from '../game/types';
import { RealmMapCanvas } from './WorldMapModal';

interface TitleScreenProps {
  unlockedStageIndex: number;
  completedStages: StageId[];
  spendableXp: number;
  unlockedGearCount: number;
  customHeroPortrait: string | null;
  onStartStory: () => void;
  onQuickPlay: () => void;
  onSelectStage: (id: StageId) => void;
  onOpenFaceCapture: () => void;
  onOpenCodex: () => void;
  onOpenSkillTree: () => void;
  onOpenInventory: () => void;
  disableShortcuts?: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  unlockedStageIndex,
  completedStages,
  spendableXp,
  unlockedGearCount,
  customHeroPortrait,
  onStartStory,
  onQuickPlay,
  onSelectStage,
  onOpenFaceCapture,
  onOpenCodex,
  onOpenSkillTree,
  onOpenInventory,
  disableShortcuts = false,
}) => {
  useEffect(() => {
    if (disableShortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStartStory();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disableShortcuts, onStartStory]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto px-6 py-6 sm:px-12 sm:py-8">
      {/* Atmospheric golden-umber vignette over live 3D courtyard */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(100deg, rgba(16,10,7,0.90) 0%, rgba(22,14,10,0.62) 48%, rgba(28,18,12,0.32) 100%)',
        }}
      />

      {/* Top subtle emblem strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs tracking-widest text-[#d6c2a5]/90 uppercase">
          <span>Dark Fantasy Action RPG</span>
          <span aria-hidden="true">·</span>
          <span>Chapter I</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenFaceCapture();
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded border border-[#ecc284]/60 bg-[#2b1b11]/95 px-3.5 py-2 text-xs font-semibold tracking-wider text-[#fef3c7] uppercase transition-colors hover:border-[#fde68a] hover:bg-[#3a2417] whitespace-nowrap shrink-0"
          >
            <Camera className="h-3.5 w-3.5 text-[#ecc284]" />
            <span>{customHeroPortrait ? 'Change Face Avatar' : 'Your Face Avatar'}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenInventory();
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded border border-[#d89c4a]/45 bg-[#1f150e]/92 px-3.5 py-2 text-xs font-semibold tracking-wider text-[#ecc284] uppercase transition-colors hover:border-[#ecc284] hover:text-white whitespace-nowrap shrink-0"
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Armory ({unlockedGearCount})</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSkillTree();
            }}
            className="cursor-pointer rounded border border-[#d89c4a]/50 bg-[#261a0e]/92 px-3.5 py-2 text-xs font-semibold tracking-wider text-[#fde68a] uppercase transition-colors hover:border-[#ecc284] hover:text-white whitespace-nowrap shrink-0"
          >
            Skill Tree ({spendableXp} XP)
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCodex();
            }}
            className="cursor-pointer rounded border border-[#d89c4a]/25 bg-[#1b120d]/92 px-3.5 py-2 text-xs font-semibold tracking-wider text-[#f3e9d8] uppercase transition-colors hover:border-[#d89c4a]/65 hover:text-white whitespace-nowrap shrink-0"
          >
            Codex
          </button>
        </div>
      </div>

      {/* Main Split Grid: Left Story Lockup + Right Circular-Node Realm Map */}
      <div className="my-auto grid items-center gap-8 py-4 lg:grid-cols-12">
        <div className="flex flex-col items-start gap-5 lg:col-span-5">
          {/* Bespoke Katana & Crescent Emblem */}
          <svg viewBox="0 0 120 44" className="h-10 w-24" aria-hidden="true">
            <circle cx="22" cy="22" r="16" fill="none" stroke="#991b1b" strokeWidth="2" />
            <path d="M12 29 L34 11 L37 14 L15 32 Z" fill="#e2e8f0" />
            <rect x="11" y="27" width="8" height="3" rx="1" transform="rotate(-38 11 27)" fill="#b48a3e" />
            <path d="M48 22 H112" stroke="#d4a359" strokeWidth="1.2" strokeOpacity="0.65" />
            <circle cx="112" cy="22" r="2.5" fill="#d4a359" />
          </svg>

          <div>
            <h1
              className="font-display text-4xl font-extrabold tracking-wide text-[#f8f4ec] drop-shadow-lg sm:text-5xl xl:text-6xl"
              style={{ textWrap: 'balance' }}
            >
              REBORN
            </h1>
            <p className="font-display mt-1 text-lg font-bold tracking-[0.22em] text-[#d4a359] sm:text-2xl">
              THE LAST OATH
            </p>
          </div>

          <p className="max-w-md text-sm leading-relaxed text-[#d6c2a5]">
            Sole survivor of the Kurosawa clan. Put your own face on the hero, awaken new Sword & Magic Arts across Master Kenji’s trials, and descend into the First Demon Gate.
          </p>

          {/* Character Medallions Row */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenFaceCapture}
              title="Customize Hero Face from Your Photo"
              className="group relative h-12 w-12 cursor-pointer overflow-hidden rounded border-2 border-[#ecc284]/80 bg-[#1a120d]"
            >
              <img
                src={customHeroPortrait ?? ASSET_PATHS.heroPortrait}
                alt={customHeroPortrait ? 'Your Warrior Avatar' : 'Ren of House Kurosawa'}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </button>
            <div className="h-12 w-12 overflow-hidden rounded border border-[#d6c2a5]/35 bg-[#1a120d]">
              <img
                src={ASSET_PATHS.masterPortrait}
                alt="Master Kenji"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="h-12 w-12 overflow-hidden rounded border border-[#8f251e]/75 bg-[#1a120d]">
              <img
                src={ASSET_PATHS.bossPortrait}
                alt="Kurogane, Warden of the First Gate"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <span className="ml-1 text-xs text-[#d6c2a5]">
              {completedStages.length > 0
                ? `${completedStages.length}/4 Realms Cleared`
                : 'New Oath Awaits'}
            </span>
          </div>

          {/* Primary Action CTAs */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStartStory();
              }}
              className="font-display cursor-pointer rounded border border-[#b93228] bg-[#812420] px-6 py-3 text-sm font-bold tracking-wider text-[#f5ebd8] uppercase shadow-xl transition-transform duration-150 hover:bg-[#9c2b26] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              Begin Journey
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onQuickPlay();
              }}
              className="cursor-pointer rounded border border-[#d89c4a]/35 bg-[#1b120d]/92 px-5 py-3 text-sm font-semibold text-[#f3e9d8] transition-colors hover:border-[#ecc284] hover:text-white whitespace-nowrap shrink-0"
            >
              Enter Courtyard
            </button>
          </div>
        </div>

        {/* Right Side: Interactive Circular-Node Realm Map */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-lg border border-[#d89c4a]/35 bg-[#120c09]/92 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d89c4a]/20 bg-[#18100c]/95 px-4 py-2.5 text-xs">
              <span className="flex items-center gap-1.5 font-display font-bold tracking-wider text-[#ecc284] uppercase">
                <Compass className="h-3.5 w-3.5" />
                Realm Progress Map
              </span>
              <span className="text-[11px] text-[#d6c2a5]">
                Click any cleared or unlocked circle to enter directly
              </span>
            </div>
            <div className="p-2">
              <RealmMapCanvas
                unlockedStageIndex={unlockedStageIndex}
                completedStages={completedStages}
                onSelectStage={onSelectStage}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Safe-Margin Control Hint */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-[#d89c4a]/20 bg-[#120c09]/88 px-4 py-2.5 text-xs text-[#d6c2a5] backdrop-blur-sm">
        <span>
          On-Screen Buttons or WASD Move · Mouse / Cam ◀▶ Rotate · LMB/RMB Strike · Q Skill · R Sword Art · C Magic Art · Space Dodge
        </span>
        <span className="font-mono-num font-semibold text-[#ecc284]">Press Enter to Start</span>
      </div>
    </div>
  );
};
