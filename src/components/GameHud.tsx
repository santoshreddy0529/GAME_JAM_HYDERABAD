import React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Compass,
  Flame,
  PackageOpen,
  Pause,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { ASSET_PATHS, GEAR_CATALOG, SKILL_TREE_DEFINITIONS } from '../game/constants';
import { canUnlockSkill } from '../game/combatMath';
import type { HudSnapshot, SkillId } from '../game/types';

type VirtualKey = 'forward' | 'backward' | 'left' | 'right' | 'turnLeft' | 'turnRight' | 'block';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenCodex: () => void;
  onOpenSkillTree: () => void;
  onOpenWorldMap: () => void;
  onOpenInventory: () => void;
  onCycleSkill: () => void;
  onVirtualInput: (key: VirtualKey, active: boolean) => void;
  onTriggerAction: (
    action: 'light' | 'heavy' | 'dodge' | 'special' | 'sword_art' | 'magic_art' | 'interact'
  ) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onOpenCodex,
  onOpenSkillTree,
  onOpenWorldMap,
  onOpenInventory,
  onCycleSkill,
  onVirtualInput,
  onTriggerAction,
}) => {
  const { hero, bossTarget, activeTarget, objectives, activeBuff, recentChestReward } = hud;
  const hpPct = Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100));
  const mpPct = Math.max(0, Math.min(100, (hero.mp / hero.maxMp) * 100));
  const stamPct = Math.max(0, Math.min(100, (hero.stamina / hero.maxStamina) * 100));
  const xpPct = Math.max(0, Math.min(100, (hero.xp / hero.xpToNext) * 100));

  const target = bossTarget ?? activeTarget;
  const equippedSkill = SKILL_TREE_DEFINITIONS[hud.equippedSkillId];
  const equippedCoat = GEAR_CATALOG[hud.equippedGear.coat];
  const equippedHat = GEAR_CATALOG[hud.equippedGear.hat];
  const canUnlockAny = (Object.keys(SKILL_TREE_DEFINITIONS) as SkillId[]).some((id) =>
    canUnlockSkill(id, hud.unlockedSkills, hero.spendableXp)
  );

  const holdBind = (key: VirtualKey) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.blur();
      onVirtualInput(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      onVirtualInput(key, false);
    },
    onPointerLeave: () => onVirtualInput(key, false),
    onPointerCancel: () => onVirtualInput(key, false),
  });

  const tapAction = (
    action: 'light' | 'heavy' | 'dodge' | 'special' | 'sword_art' | 'magic_art' | 'interact'
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.blur();
      onTriggerAction(action);
    },
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row: Hero Vitals (Left) · Target/Boss Bar (Center) · Stage & Utility (Right) */}
      <div className="flex items-start justify-between gap-3">
        {/* Hero Vitals Cluster */}
        <div className="flex items-start gap-3 rounded border border-[#d89c4a]/30 bg-[#140d0a]/92 p-3 shadow-xl">
          <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded border border-[#d89c4a]/60 bg-[#1e140e]">
            <img
              src={hud.customHeroPortrait ?? ASSET_PATHS.heroPortrait}
              alt="Hero"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-top"
            />
          </div>

          <div className="w-44 space-y-1.5 sm:w-52">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-display font-bold tracking-wide text-[#f5ebd8]">
                REN · LV.{hero.level}
              </span>
              <span className="font-mono-num text-[11px] text-[#ecc284]">
                {hero.spendableXp} SKILL XP
              </span>
            </div>

            {/* HP Bar */}
            <div>
              <div className="mb-0.5 flex justify-between text-[10px] font-semibold text-[#fca5a5]">
                <span>HP</span>
                <span className="font-mono-num">
                  {hero.hp} / {hero.maxHp}
                </span>
              </div>
              <div className="relative h-2.5 w-full overflow-hidden rounded-sm bg-[#26110e]">
                <div
                  className="absolute inset-y-0 left-0 bg-[#f87171]/40 transition-all duration-500"
                  style={{ width: `${hpPct}%` }}
                />
                <div
                  className="relative h-full bg-[#b93228] transition-all duration-150"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* MP Bar */}
            <div>
              <div className="mb-0.5 flex justify-between text-[10px] font-semibold text-[#fed7aa]">
                <span>MP</span>
                <span className="font-mono-num">
                  {hero.mp} / {hero.maxMp}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-sm bg-[#241910]">
                <div
                  className="h-full bg-[#d97706] transition-all duration-150"
                  style={{ width: `${mpPct}%` }}
                />
              </div>
            </div>

            {/* Stamina Bar */}
            <div>
              <div className="mb-0.5 flex justify-between text-[10px] font-semibold text-[#d9f99d]">
                <span>STAMINA</span>
                <span className="font-mono-num">
                  {hero.stamina} / {hero.maxStamina}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[#1f2112]">
                <div
                  className="h-full bg-[#84a93c] transition-all duration-100"
                  style={{ width: `${stamPct}%` }}
                />
              </div>
            </div>

            {/* XP Progress */}
            <div className="flex items-center gap-2 pt-0.5">
              <span className="text-[10px] font-semibold text-[#ecc284]">XP</span>
              <div className="h-1 flex-1 overflow-hidden rounded-sm bg-[#261b0e]">
                <div
                  className="h-full bg-[#d89c4a] transition-all duration-300"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <span className="font-mono-num text-[10px] text-[#d6c2a5]">
                {hero.xp}/{hero.xpToNext}
              </span>
            </div>

            {/* Equipped Itinerary Gear Pill */}
            <div className="flex items-center justify-between rounded border border-[#d89c4a]/20 bg-[#1c130d] px-2 py-0.5 text-[10px] text-[#d6c2a5]">
              <span className="truncate">
                {equippedHat.id !== 'no_hat' ? `${equippedHat.name} · ` : ''}
                {equippedCoat.name}
              </span>
              <span className="font-mono-num shrink-0 text-[#ecc284]">ATK {hero.attack}</span>
            </div>

            {/* Active Defensive Buff Strip */}
            {activeBuff && (
              <div className="rounded border border-[#d89c4a]/50 bg-[#26180f]/95 px-2 py-1 text-[10px]">
                <div className="flex items-center justify-between font-semibold text-[#fde68a]">
                  <span className="truncate">{activeBuff.name}</span>
                  <span className="font-mono-num shrink-0">
                    {activeBuff.shieldHp > 0 ? `${activeBuff.shieldHp} SHD · ` : ''}
                    {activeBuff.remainingSec.toFixed(1)}s
                  </span>
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-sm bg-[#3b2517]">
                  <div
                    className="h-full bg-[#ecc284] transition-all duration-150"
                    style={{
                      width: `${Math.max(0, Math.min(100, (activeBuff.remainingSec / activeBuff.totalSec) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center Target / Boss Health Bar */}
        {target ? (
          <div className="mx-auto hidden w-full max-w-md items-center gap-3 rounded border border-[#8f251e]/75 bg-[#140d0a]/92 p-2.5 shadow-xl md:flex">
            <div className="h-12 w-10 shrink-0 overflow-hidden rounded border border-[#b93228]/70 bg-[#1e140e]">
              <img
                src={target.portrait}
                alt={target.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-xs font-bold tracking-wide text-[#f5ebd8] uppercase">
                  {target.name}
                </span>
                <span className="text-[11px] font-medium text-[#ecc284]">
                  {target.telegraphLabel ?? target.subtitle}
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden rounded-sm bg-[#29130f]">
                <div
                  className="h-full bg-[#b93228] transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (target.hp / target.maxHp) * 100))}%`,
                  }}
                />
              </div>
              <div className="mt-0.5 flex justify-end font-mono-num text-[10px] text-[#fca5a5]">
                {target.hp} / {target.maxHp}
              </div>
            </div>
          </div>
        ) : (
          <div />
        )}

        {/* Top-Right Utility Buttons & Objectives */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Open Realm Map"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenWorldMap();
              }}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded border border-[#d89c4a]/25 bg-[#140d0a]/92 px-2.5 text-xs font-semibold text-[#f3e9d8] hover:border-[#ecc284] hover:text-white whitespace-nowrap"
              title="Realm Map [G]"
            >
              <Compass className="h-3.5 w-3.5 text-[#ecc284]" />
              <span>Map [G]</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Open Armory Gear"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenInventory();
              }}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded border border-[#d89c4a]/40 bg-[#1e140e]/92 px-2.5 text-xs font-semibold text-[#ecc284] hover:border-[#ecc284] hover:text-white whitespace-nowrap"
              title="Armory & Gear [I]"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Gear [I]</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Open Skill Tree"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSkillTree();
              }}
              className={`flex h-9 cursor-pointer items-center gap-1.5 rounded border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                canUnlockAny
                  ? 'border-[#ecc284] bg-[#2e1e11]/95 text-[#fde68a] hover:bg-[#3e2917]'
                  : 'border-[#d89c4a]/25 bg-[#140d0a]/92 text-[#f3e9d8] hover:border-[#ecc284] hover:text-white'
              }`}
              title="Skill Tree [T]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Skills [T]</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Open Demon Codex and Trials"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCodex();
              }}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#d89c4a]/25 bg-[#140d0a]/92 text-[#f3e9d8] hover:border-[#ecc284] hover:text-white"
              title="Codex [B]"
            >
              <BookOpen className="h-4 w-4" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#d89c4a]/25 bg-[#140d0a]/92 text-[#f3e9d8] hover:border-[#ecc284] hover:text-white"
              title="Toggle Sound [M]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause Game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#d89c4a]/25 bg-[#140d0a]/92 text-[#f3e9d8] hover:border-[#ecc284] hover:text-white"
              title="Pause [P / Esc]"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          <div className="w-60 rounded border border-[#d89c4a]/25 bg-[#140d0a]/90 px-3 py-2 shadow-xl sm:w-68">
            <div className="font-display text-xs font-bold tracking-wide text-[#ecc284]">
              {hud.stageTitle}
            </div>
            <ul className="mt-1.5 space-y-1">
              {objectives.map((obj) => (
                <li
                  key={obj.id}
                  className={`flex items-center justify-between gap-2 text-[11px] ${
                    obj.completed ? 'text-[#a3e635] line-through opacity-80' : 'text-[#f3e9d8]'
                  }`}
                >
                  <span className="truncate">{obj.label}</span>
                  <span className="font-mono-num shrink-0 text-[10px] text-[#a89378]">
                    {obj.current}/{obj.target}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Dynamic Top-Center Banner, Chest Auto-Open Loot Card, & Interact Prompt */}
      <div className="pointer-events-none fixed top-32 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        {recentChestReward && (
          <div className="flex items-center gap-2.5 rounded border border-[#ecc284]/75 bg-[#22150c]/96 px-4 py-2 text-xs shadow-2xl">
            <PackageOpen className="h-4 w-4 shrink-0 text-[#ecc284]" />
            <div>
              <div className="font-display font-bold text-[#fef3c7]">
                {recentChestReward.sourceLabel} Opened!
              </div>
              <div className="text-[11px] text-[#ecc284]">
                +{recentChestReward.xpGain} Skill XP
                {recentChestReward.gearItem
                  ? ` · Equipped ${recentChestReward.gearItem.name}`
                  : ''}
              </div>
            </div>
          </div>
        )}
        {hud.bannerMessage && (
          <div className="font-display rounded border border-[#d89c4a]/55 bg-[#140d0a]/94 px-5 py-1.5 text-xs font-bold tracking-wide text-[#f5ebd8] shadow-lg sm:text-sm whitespace-nowrap">
            {hud.bannerMessage}
          </div>
        )}
        {hud.interactPrompt && (
          <div className="rounded border border-[#ecc284]/65 bg-[#140d0a]/94 px-4 py-1.5 text-xs font-semibold text-[#ecc284] shadow whitespace-nowrap">
            {hud.interactPrompt}
          </div>
        )}
      </div>

      {/* Bottom Interactive Control Deck: Movement/Camera Pad (Left) + Combat Action Buttons (Right) */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left Clickable/Holdable Movement & Camera Pad */}
        <div className="pointer-events-auto flex items-end gap-2.5 rounded border border-[#d89c4a]/25 bg-[#140d0a]/88 p-2.5 shadow-xl touch-none select-none">
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Turn Camera Left"
              {...holdBind('turnLeft')}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#d89c4a]/25 bg-[#211610] text-[#d6c2a5] active:border-[#ecc284] active:bg-[#332218]"
              title="Rotate Camera Left"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Move Forward"
              {...holdBind('forward')}
              className="flex h-9 w-10 cursor-pointer flex-col items-center justify-center rounded border border-[#d89c4a]/45 bg-[#291c14] text-[#f5ebd8] hover:border-[#ecc284] active:bg-[#3d291d]"
              title="Move Forward [W]"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span className="font-mono-num text-[9px] leading-none text-[#ecc284]">W</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Turn Camera Right"
              {...holdBind('turnRight')}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#d89c4a]/25 bg-[#211610] text-[#d6c2a5] active:border-[#ecc284] active:bg-[#332218]"
              title="Rotate Camera Right"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Move Left"
              {...holdBind('left')}
              className="flex h-9 w-9 cursor-pointer flex-col items-center justify-center rounded border border-[#d89c4a]/45 bg-[#291c14] text-[#f5ebd8] hover:border-[#ecc284] active:bg-[#3d291d]"
              title="Move Left [A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="font-mono-num text-[9px] leading-none text-[#ecc284]">A</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Move Backward"
              {...holdBind('backward')}
              className="flex h-9 w-10 cursor-pointer flex-col items-center justify-center rounded border border-[#d89c4a]/45 bg-[#291c14] text-[#f5ebd8] hover:border-[#ecc284] active:bg-[#3d291d]"
              title="Move Backward [S]"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span className="font-mono-num text-[9px] leading-none text-[#ecc284]">S</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Move Right"
              {...holdBind('right')}
              className="flex h-9 w-9 cursor-pointer flex-col items-center justify-center rounded border border-[#d89c4a]/45 bg-[#291c14] text-[#f5ebd8] hover:border-[#ecc284] active:bg-[#3d291d]"
              title="Move Right [D]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span className="font-mono-num text-[9px] leading-none text-[#ecc284]">D</span>
            </button>
          </div>
        </div>

        {/* Bottom-Right Clickable/Holdable Combat Action Cluster */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 rounded border border-[#d89c4a]/25 bg-[#140d0a]/88 p-2.5 shadow-xl touch-none select-none">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Light Slash"
            {...tapAction('light')}
            className="flex h-11 cursor-pointer items-center gap-1.5 rounded border border-[#b93228]/70 bg-[#361411] px-3 text-xs font-bold text-[#fef2f2] hover:bg-[#4d1c18] active:scale-[0.97] whitespace-nowrap"
          >
            <Swords className="h-3.5 w-3.5 text-[#f87171]" />
            <span>{hud.comboCount > 0 ? `Slash (${hud.comboCount}/3)` : 'Slash'}</span>
            <span className="font-mono-num rounded bg-black/40 px-1 text-[9px] text-[#fca5a5]">LMB</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Heavy Cleave"
            {...tapAction('heavy')}
            className="flex h-11 cursor-pointer items-center gap-1.5 rounded border border-[#d89c4a]/60 bg-[#2e1e10] px-3 text-xs font-bold text-[#fef3c7] hover:bg-[#422b16] active:scale-[0.97] whitespace-nowrap"
          >
            <span>Heavy</span>
            <span className="font-mono-num rounded bg-black/40 px-1 text-[9px] text-[#ecc284]">RMB</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Guard and Parry"
            {...holdBind('block')}
            className="flex h-11 cursor-pointer items-center gap-1.5 rounded border border-[#a89378]/45 bg-[#231912] px-3 text-xs font-semibold text-[#f3e9d8] hover:border-[#ecc284] active:bg-[#35261b] whitespace-nowrap"
          >
            <Shield className="h-3.5 w-3.5 text-[#d6c2a5]" />
            <span>Guard</span>
            <span className="font-mono-num rounded bg-black/40 px-1 text-[9px] text-[#d6c2a5]">Shift</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Dodge Roll"
            {...tapAction('dodge')}
            className="flex h-11 cursor-pointer items-center gap-1.5 rounded border border-[#84a93c]/50 bg-[#1c2313] px-3 text-xs font-semibold text-[#ecfccb] hover:bg-[#28331b] active:scale-[0.97] whitespace-nowrap"
          >
            <span>Dodge</span>
            <span className="font-mono-num rounded bg-black/40 px-1 text-[9px] text-[#bef264]">Space</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Cast Elemental Skill"
            {...tapAction('special')}
            className={`flex h-11 cursor-pointer items-center gap-1.5 rounded border px-3 text-xs font-bold active:scale-[0.97] whitespace-nowrap ${
              hud.specialCooldown === 0 && hero.mp >= equippedSkill.mpCost
                ? 'border-[#ecc284]/65 bg-[#2d1e12] text-[#fef3c7] hover:bg-[#3f2a19]'
                : 'border-[#d89c4a]/20 bg-[#1a120d] text-[#a89378]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#ecc284]" />
            <span>
              {hud.specialCooldown > 0
                ? `${equippedSkill.name} (${hud.specialCooldown.toFixed(1)}s)`
                : equippedSkill.name}
            </span>
            <span className="font-mono-num rounded bg-black/40 px-1 text-[9px]">Q</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Sword Art Crimson Iaido Fang"
            {...tapAction('sword_art')}
            className={`flex h-11 cursor-pointer items-center gap-1.5 rounded border px-3 text-xs font-bold active:scale-[0.97] whitespace-nowrap ${
              !hud.swordArtUnlocked
                ? 'border-[#d89c4a]/15 bg-[#160f0b] text-[#7d6852]'
                : hud.swordArtCooldown === 0 && hero.mp >= SKILL_TREE_DEFINITIONS.crimson_iaido.mpCost
                  ? 'border-[#f97316]/75 bg-[#38190b] text-[#fed7aa] hover:bg-[#4d220e]'
                  : 'border-[#f97316]/25 bg-[#1f120b] text-[#a89378]'
            }`}
            title="Awakens in Trial II or Lv.2 (16 MP)"
          >
            <Flame className="h-3.5 w-3.5 text-[#fb923c]" />
            <span>
              {!hud.swordArtUnlocked
                ? 'Iaido Fang (Trial II)'
                : hud.swordArtCooldown > 0
                  ? `Iaido Fang (${hud.swordArtCooldown.toFixed(1)}s)`
                  : 'Iaido Fang'}
            </span>
            <span className="font-mono-num rounded bg-black/40 px-1 text-[9px] text-[#fdba74]">R</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Magic Art Eclipse Void Burst"
            {...tapAction('magic_art')}
            className={`flex h-11 cursor-pointer items-center gap-1.5 rounded border px-3 text-xs font-bold active:scale-[0.97] whitespace-nowrap ${
              !hud.magicArtUnlocked
                ? 'border-[#d89c4a]/15 bg-[#160f0b] text-[#7d6852]'
                : hud.magicArtCooldown === 0 && hero.mp >= SKILL_TREE_DEFINITIONS.eclipse_judgement.mpCost
                  ? 'border-[#c084fc]/75 bg-[#29133d] text-[#f3e8ff] hover:bg-[#3b1c57]'
                  : 'border-[#c084fc]/25 bg-[#191024] text-[#a89378]'
            }`}
            title="Awakens during Trial II combo/dodge drill or Lv.3 (28 MP)"
          >
            <Wand2 className="h-3.5 w-3.5 text-[#d8b4fe]" />
            <span>
              {!hud.magicArtUnlocked
                ? 'Void Burst (Trial II)'
                : hud.magicArtCooldown > 0
                  ? `Void Burst (${hud.magicArtCooldown.toFixed(1)}s)`
                  : 'Void Burst'}
            </span>
            <span className="font-mono-num rounded bg-black/40 px-1 text-[9px] text-[#e9d5ff]">C</span>
          </button>

          {hud.unlockedSkills.length > 1 && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Switch Skill"
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleSkill();
              }}
              className="flex h-11 cursor-pointer items-center gap-1 rounded border border-[#d89c4a]/45 bg-[#24180f] px-2.5 text-xs font-semibold text-[#ecc284] hover:border-[#ecc284] whitespace-nowrap"
            >
              <span>Switch</span>
              <span className="font-mono-num rounded bg-black/40 px-1 text-[9px]">Tab</span>
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            aria-label="Interact"
            {...tapAction('interact')}
            className="flex h-11 cursor-pointer items-center gap-1 rounded border border-[#d89c4a]/30 bg-[#211610] px-2.5 text-xs font-semibold text-[#f3e9d8] hover:border-[#ecc284] active:scale-[0.97] whitespace-nowrap"
          >
            <span>Use</span>
            <span className="font-mono-num rounded bg-black/40 px-1 text-[9px] text-[#ecc284]">E</span>
          </button>
        </div>
      </div>
    </div>
  );
};
