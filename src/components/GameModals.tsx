import React from 'react';
import { PackageOpen, X } from 'lucide-react';
import {
  CODEX_ENTRIES,
  FOUR_DEMON_TERRITORIES,
  STAGE_CONFIGS,
  STAGE_ORDER,
} from '../game/constants';
import { isStageUnlocked } from '../game/combatMath';
import type { HudSnapshot, StageId } from '../game/types';
import { RealmMapCanvas } from './WorldMapModal';

interface GameModalsProps {
  hud: HudSnapshot;
  codexOpen: boolean;
  skillTreeOpen: boolean;
  worldMapOpen: boolean;
  inventoryOpen: boolean;
  onCloseCodex: () => void;
  onOpenSkillTree: () => void;
  onOpenWorldMap: () => void;
  onOpenInventory: () => void;
  onResume: () => void;
  onRestartStage: () => void;
  onSelectStage: (id: StageId) => void;
  onReturnTitle: () => void;
  onResetSave: () => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  hud,
  codexOpen,
  skillTreeOpen,
  worldMapOpen,
  inventoryOpen,
  onCloseCodex,
  onOpenSkillTree,
  onOpenWorldMap,
  onOpenInventory,
  onResume,
  onRestartStage,
  onSelectStage,
  onReturnTitle,
  onResetSave,
}) => {
  if (skillTreeOpen || worldMapOpen || inventoryOpen) {
    return null;
  }

  if (codexOpen) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c0705]/92 p-4 sm:p-8">
        <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded border border-[#d89c4a]/45 bg-[#150e0a] shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#d89c4a]/20 px-6 py-4">
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-[#f5ebd8] uppercase">
                Trials & Demon Codex
              </h2>
              <p className="text-xs text-[#a89378]">
                Select any unlocked training stage or inspect character & demon dossiers.
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseCodex}
              aria-label="Close Codex"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#d89c4a]/25 bg-[#241811] text-[#f3e9d8] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="overflow-y-auto p-6 space-y-6">
            {/* Stage Selection Strip */}
            <div>
              <h3 className="font-display mb-3 text-sm font-bold tracking-wider text-[#ecc284] uppercase">
                Chapter I Stages
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {STAGE_ORDER.map((id) => {
                  const cfg = STAGE_CONFIGS[id];
                  const unlocked = isStageUnlocked(id, hud.unlockedStageIndex);
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        onCloseCodex();
                        onSelectStage(id);
                      }}
                      className={`flex flex-col items-start rounded border p-3.5 text-left transition-colors ${
                        unlocked
                          ? 'cursor-pointer border-[#d89c4a]/45 bg-[#211610] hover:border-[#ecc284] hover:bg-[#2d1e15]'
                          : 'cursor-not-allowed border-[#d89c4a]/15 bg-[#110b08] opacity-50'
                      }`}
                    >
                      <span className="text-[11px] font-bold tracking-wider text-[#ecc284] uppercase">
                        {cfg.difficulty}
                      </span>
                      <span className="font-display mt-1 text-sm font-bold text-[#f5ebd8]">
                        {cfg.title}
                      </span>
                      <span className="mt-2 text-xs text-[#a89378]">
                        {unlocked ? 'Click to Enter' : 'Locked'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Character & Demon Portraits Grid */}
            <div>
              <h3 className="font-display mb-3 text-sm font-bold tracking-wider text-[#ecc284] uppercase">
                Warriors & Demons
              </h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {CODEX_ENTRIES.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex gap-3.5 rounded border border-[#d89c4a]/20 bg-[#1d130e] p-3"
                  >
                    <div className="h-28 w-22 shrink-0 overflow-hidden rounded border border-[#d89c4a]/25 bg-[#100a07]">
                      <img
                        src={
                          entry.id === 'ren' && hud.customHeroPortrait
                            ? hud.customHeroPortrait
                            : entry.portrait
                        }
                        alt={entry.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="flex flex-col justify-between text-xs">
                      <div>
                        <div className="font-display font-bold text-[#f5ebd8]">
                          {entry.name}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#ecc284]">{entry.role}</div>
                        <p className="mt-1.5 leading-snug text-[#d6c2a5]">
                          {entry.description}
                        </p>
                      </div>
                      <div className="mt-2 text-[11px] text-[#a89378]">
                        {entry.combatStyle}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end border-t border-[#d89c4a]/15 pt-3">
              <button
                type="button"
                onClick={onResetSave}
                className="cursor-pointer rounded border border-[#b93228]/55 px-3.5 py-1.5 text-xs text-[#fca5a5] hover:bg-[#812420]/30"
              >
                Reset Saved Progress
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (hud.mode === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c0705]/86 p-4">
        <div className="w-full max-w-sm rounded border border-[#d89c4a]/45 bg-[#150e0a] p-6 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold tracking-wide text-[#f5ebd8] uppercase">
            Paused
          </h2>
          <p className="mt-1 text-xs text-[#a89378]">{hud.stageTitle}</p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="font-display cursor-pointer rounded border border-[#d89c4a]/65 bg-[#2d1e14] py-2.5 text-sm font-bold text-[#f5ebd8] hover:bg-[#3d291b]"
            >
              Resume Battle
            </button>
            <button
              type="button"
              onClick={onOpenWorldMap}
              className="cursor-pointer rounded border border-[#d89c4a]/45 bg-[#221710] py-2.5 text-sm font-semibold text-[#f5ebd8] hover:bg-[#302016]"
            >
              Kurosawa Realm Map
            </button>
            <button
              type="button"
              onClick={onOpenInventory}
              className="cursor-pointer rounded border border-[#d89c4a]/45 bg-[#24180f] py-2.5 text-sm font-semibold text-[#ecc284] hover:bg-[#332215]"
            >
              Ren’s Armory & Gear
            </button>
            <button
              type="button"
              onClick={onOpenSkillTree}
              className="cursor-pointer rounded border border-[#d89c4a]/45 bg-[#291b0f] py-2.5 text-sm font-semibold text-[#fde68a] hover:bg-[#382515]"
            >
              Elemental Skill Tree ({hud.hero.spendableXp} XP)
            </button>
            <button
              type="button"
              onClick={onRestartStage}
              className="cursor-pointer rounded border border-[#d89c4a]/20 bg-[#1d130e] py-2.5 text-sm font-medium text-[#f3e9d8] hover:bg-[#2a1c14]"
            >
              Restart Stage
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="cursor-pointer rounded border border-[#d89c4a]/20 bg-[#1d130e] py-2.5 text-sm font-medium text-[#d6c2a5] hover:bg-[#2a1c14]"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.mode === 'victory') {
    const currentIdx = STAGE_ORDER.indexOf(hud.stageId);
    const nextStageId = STAGE_ORDER[currentIdx + 1] as StageId | undefined;

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c0705]/90 p-4">
        <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded border border-[#d89c4a]/55 bg-[#150e0a] p-6 text-center shadow-2xl">
          <div className="text-xs font-bold tracking-widest text-[#ecc284] uppercase">
            Trial Cleared
          </div>
          <h2 className="font-display mt-1 text-2xl font-bold text-[#f5ebd8]">
            {hud.stageTitle}
          </h2>
          <p className="mt-1.5 text-xs text-[#d6c2a5]">
            Master Kenji nods with quiet pride. Your stats increased and a Trial Treasure Chest opened!
          </p>

          {hud.recentChestReward && (
            <div className="mt-3.5 flex items-center justify-center gap-2.5 rounded border border-[#ecc284]/55 bg-[#24180c] px-4 py-2 text-xs text-[#fef3c7]">
              <PackageOpen className="h-4 w-4 text-[#ecc284]" />
              <span>
                <strong>{hud.recentChestReward.sourceLabel}:</strong> +{hud.recentChestReward.xpGain} Skill XP
                {hud.recentChestReward.gearItem
                  ? ` & Unlocked ${hud.recentChestReward.gearItem.name}`
                  : ''}
              </span>
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-2 rounded border border-[#d89c4a]/20 bg-[#1e140e] p-3 text-center">
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Level</div>
              <div className="font-mono-num text-base font-bold text-[#ecc284]">
                {hud.hero.level}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Attack</div>
              <div className="font-mono-num text-base font-bold text-[#f5ebd8]">
                {hud.hero.attack}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Skill XP</div>
              <div className="font-mono-num text-base font-bold text-[#fde68a]">
                {hud.hero.spendableXp}
              </div>
            </div>
          </div>

          {/* Interactive Realm Map Between Levels */}
          <div className="mt-4 text-left">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-display font-bold tracking-wider text-[#ecc284] uppercase">
                Select Next Destination on Realm Map
              </span>
              <span className="text-[#a89378]">Cleared circles remain replayable</span>
            </div>
            <RealmMapCanvas
              compact
              unlockedStageIndex={hud.unlockedStageIndex}
              completedStages={hud.completedStages}
              currentStageId={nextStageId ?? hud.stageId}
              onSelectStage={onSelectStage}
            />
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={onOpenSkillTree}
              className="cursor-pointer rounded border border-[#d89c4a]/60 bg-[#261a0e] py-2.5 text-xs font-bold tracking-wider text-[#fde68a] uppercase hover:bg-[#352414]"
            >
              Skill Tree ({hud.hero.spendableXp} XP)
            </button>
            <button
              type="button"
              onClick={onOpenInventory}
              className="cursor-pointer rounded border border-[#d89c4a]/50 bg-[#221710] py-2.5 text-xs font-bold tracking-wider text-[#ecc284] uppercase hover:bg-[#302016]"
            >
              Armory & Gear ({hud.unlockedGear.length})
            </button>
          </div>

          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
            {nextStageId && (
              <button
                type="button"
                data-start="true"
                onClick={() => onSelectStage(nextStageId)}
                className="font-display flex-1 cursor-pointer rounded border border-[#b93228] bg-[#812420] py-3 text-sm font-bold tracking-wide text-[#f5ebd8] uppercase hover:bg-[#9c2b26]"
              >
                Enter {STAGE_CONFIGS[nextStageId].title}
              </button>
            )}
            <button
              type="button"
              onClick={onRestartStage}
              className="flex-1 cursor-pointer rounded border border-[#d89c4a]/25 bg-[#1e140e] py-2.5 text-xs font-semibold text-[#f3e9d8] hover:bg-[#2b1d14]"
            >
              Replay Current Trial
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.mode === 'defeat') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f0605]/90 p-4">
        <div className="w-full max-w-md rounded border border-[#8f251e]/75 bg-[#190c0a] p-7 text-center shadow-2xl">
          <div className="text-xs font-bold tracking-widest text-[#f87171] uppercase">
            Oath Unbroken
          </div>
          <h2 className="font-display mt-1 text-2xl font-bold text-[#f5ebd8]">
            Fallen in Battle
          </h2>
          <p className="mt-2 text-xs text-[#d6c2a5]">
            Rise again, Ren. Watch the enemy’s crimson telegraph ring before blocking or dodging.
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2 rounded border border-[#d89c4a]/20 bg-[#24130f] p-3 text-center">
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Time</div>
              <div className="font-mono-num text-base font-bold text-[#f5ebd8]">
                {hud.elapsedSeconds}s
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Defeated</div>
              <div className="font-mono-num text-base font-bold text-[#fca5a5]">
                {hud.kills}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Level</div>
              <div className="font-mono-num text-base font-bold text-[#ecc284]">
                {hud.hero.level}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onRestartStage}
              className="font-display cursor-pointer rounded border border-[#b93228] bg-[#812420] py-3 text-sm font-bold tracking-wide text-[#f5ebd8] uppercase hover:bg-[#9c2b26]"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={onOpenWorldMap}
              className="cursor-pointer rounded border border-[#d89c4a]/45 bg-[#241610] py-2.5 text-xs font-semibold text-[#ecc284] hover:bg-[#332017]"
            >
              Open Realm Map
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="cursor-pointer rounded border border-[#d89c4a]/20 bg-[#211410] py-2.5 text-xs font-semibold text-[#d6c2a5] hover:bg-[#2e1d16]"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.mode === 'chapter_complete') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c0705]/92 p-4">
        <div className="w-full max-w-2xl rounded border border-[#d89c4a]/60 bg-[#150e0a] p-7 text-center shadow-2xl">
          <div className="text-xs font-bold tracking-widest text-[#ecc284] uppercase">
            End of Chapter I
          </div>
          <h2 className="font-display mt-1 text-3xl font-bold text-[#f5ebd8]">
            Warden Vanquished
          </h2>
          <p className="mt-2 text-sm text-[#d6c2a5]">
            Kurogane has fallen, and the First Gate stands open. Ahead lie the Four Demon Territories.
          </p>

          <div className="mt-5 grid gap-2.5 text-left sm:grid-cols-2">
            {FOUR_DEMON_TERRITORIES.map((t) => (
              <div
                key={t.name}
                className="rounded border border-[#d89c4a]/20 bg-[#1e140e] p-3"
              >
                <div className="font-display text-xs font-bold text-[#ecc284]">{t.name}</div>
                <div className="mt-0.5 text-xs font-semibold text-[#f5ebd8]">{t.ruler}</div>
                <div className="mt-1 text-[11px] text-[#a89378]">{t.summary}</div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={() => onSelectStage('dungeon')}
              className="font-display cursor-pointer rounded border border-[#b93228] bg-[#812420] px-6 py-2.5 text-xs font-bold tracking-wider text-[#f5ebd8] uppercase hover:bg-[#9c2b26]"
            >
              Replay First Demon Gate
            </button>
            <button
              type="button"
              onClick={onOpenWorldMap}
              className="cursor-pointer rounded border border-[#d89c4a]/55 bg-[#24180e] px-5 py-2.5 text-xs font-semibold text-[#ecc284] hover:bg-[#332214]"
            >
              Realm Map
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="cursor-pointer rounded border border-[#d89c4a]/25 bg-[#1e140e] px-6 py-2.5 text-xs font-semibold text-[#f3e9d8] hover:bg-[#2c1e15]"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
