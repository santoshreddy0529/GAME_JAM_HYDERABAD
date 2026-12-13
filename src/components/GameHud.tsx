import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Compass,
  Flame,
  FlaskConical,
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
  onAnalogMove: (x: number, y: number) => void;
  onTriggerAction: (
    action: 'light' | 'heavy' | 'dodge' | 'special' | 'sword_art' | 'magic_art' | 'interact' | 'potion'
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
  onAnalogMove,
  onTriggerAction,
}) => {
  const { hero, bossTarget, activeTarget, objectives, activeBuff, recentChestReward } = hud;
  const joystickRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const [joystickThumb, setJoystickThumb] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joystickActive, setJoystickActive] = useState(false);

  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const el = joystickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const nx = dx / maxR;
    const ny = dy / maxR;
    setJoystickThumb({ x: dx, y: dy });
    onAnalogMove(nx, ny);
  };

  const resetJoystick = () => {
    joystickPointerIdRef.current = null;
    setJoystickActive(false);
    setJoystickThumb({ x: 0, y: 0 });
    onAnalogMove(0, 0);
  };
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

  const lastTapMsRef = useRef<Record<string, number>>({});

  const fireTapAction = (
    action: 'light' | 'heavy' | 'dodge' | 'special' | 'sword_art' | 'magic_art' | 'interact' | 'potion'
  ) => {
    const now = performance.now();
    const prev = lastTapMsRef.current[action] ?? 0;
    if (now - prev < 95) return;
    lastTapMsRef.current[action] = now;
    onTriggerAction(action);
  };

  const tapAction = (
    action: 'light' | 'heavy' | 'dodge' | 'special' | 'sword_art' | 'magic_art' | 'interact' | 'potion'
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.blur();
      fireTapAction(action);
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.blur();
      fireTapAction(action);
    },
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Floating Overhead Player HP Bar + Adjacent Small Name */}
      {hud.mode === 'playing' && hud.heroScreenPos && (
        <div
          data-testid="overhead-hero-hud"
          className="pointer-events-none fixed z-10 flex -translate-x-1/2 -translate-y-full items-center gap-1.5 rounded border border-[#d89c4a]/50 bg-[#120b08]/88 px-2 py-0.5 shadow-lg"
          style={{
            left: `${hud.heroScreenPos.x}%`,
            top: `${hud.heroScreenPos.y}%`,
          }}
        >
          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[#2a110e] ring-1 ring-black/60">
            <div
              className="h-full bg-[#dc2626] transition-all duration-100"
              style={{ width: `${hpPct}%` }}
            />
          </div>
          <span className="font-display text-[10px] font-semibold tracking-wide text-[#f5ebd8] drop-shadow whitespace-nowrap">
            {hud.heroName}
          </span>
        </div>
      )}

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

      {/* Right-Side Circular HP Potion Bottle Button (35 charges, Full HP, 3s Cooldown) */}
      {(() => {
        const potionReady = hud.hpPotions > 0 && hud.hpPotionCooldown <= 0;
        const cdFrac =
          hud.hpPotionMaxCooldown > 0
            ? Math.max(0, Math.min(1, hud.hpPotionCooldown / hud.hpPotionMaxCooldown))
            : 0;
        const circumference = 2 * Math.PI * 25;
        return (
          <div className="pointer-events-auto fixed right-4 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1 select-none sm:right-5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hp-potion-button"
              aria-label={`Use HP Potion (${hud.hpPotions} remaining)`}
              {...tapAction('potion')}
              title={`HP Potion [H] — Full HP Recovery · 3s Cooldown (${hud.hpPotions} left)`}
              className={`relative flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-2 shadow-2xl transition-transform active:scale-95 ${
                hud.hpPotions <= 0
                  ? 'border-[#574239]/50 bg-[#140d0a]/85 text-[#7a6457]'
                  : potionReady
                    ? 'border-[#ef4444] bg-[#361110]/95 text-[#fecaca] shadow-[0_0_20px_rgba(239,68,68,0.4)] hover:border-[#fca5a5] hover:bg-[#491514]'
                    : 'border-[#991b1b]/55 bg-[#1c0c0c]/92 text-[#fca5a5]/70'
              }`}
            >
              {hud.hpPotionCooldown > 0 && (
                <svg
                  viewBox="0 0 56 56"
                  className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                >
                  <circle
                    cx="28"
                    cy="28"
                    r="25"
                    fill="none"
                    stroke="rgba(252,165,165,0.85)"
                    strokeWidth="3"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - cdFrac)}
                  />
                </svg>
              )}

              {hud.hpPotionCooldown > 0 ? (
                <span className="font-mono-num text-xs font-bold text-[#fef2f2]">
                  {hud.hpPotionCooldown.toFixed(1)}s
                </span>
              ) : (
                <FlaskConical
                  className={`h-6 w-6 ${
                    hud.hpPotions > 0 ? 'text-[#f87171]' : 'text-[#6e5a4f]'
                  }`}
                />
              )}

              <span
                data-testid="hp-potion-count"
                className="font-mono-num absolute -right-1 -bottom-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-[#ecc284]/75 bg-[#140d0a] px-1 text-[10px] font-bold text-[#fef3c7] shadow"
              >
                {hud.hpPotions}
              </span>
            </button>
            <span className="font-mono-num rounded bg-[#140d0a]/85 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-[#fca5a5] uppercase">
              HP [H]
            </span>
          </div>
        );
      })()}

      {/* Bottom Interactive Control Deck: Movement/Camera Pad (Left) + Combat Action Buttons (Right) */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left 360° Analog Joystick + Clickable/Holdable Movement & Camera Pad */}
        <div className="pointer-events-auto flex items-center gap-3 rounded border border-[#d89c4a]/25 bg-[#140d0a]/88 p-2.5 shadow-xl touch-none select-none">
          {/* 360° Analog Steering Joystick */}
          <div className="flex flex-col items-center gap-1">
            <div
              ref={joystickRef}
              data-testid="hud-joystick"
              role="slider"
              aria-label="Analog Movement Joystick"
              aria-valuemin={-1}
              aria-valuemax={1}
              aria-valuenow={Math.round(Math.hypot(joystickThumb.x, joystickThumb.y))}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                joystickPointerIdRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                setJoystickActive(true);
                updateJoystickFromClient(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (joystickPointerIdRef.current !== e.pointerId) return;
                e.preventDefault();
                updateJoystickFromClient(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (joystickPointerIdRef.current !== e.pointerId) return;
                e.preventDefault();
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                resetJoystick();
              }}
              onPointerCancel={(e) => {
                if (joystickPointerIdRef.current !== e.pointerId) return;
                resetJoystick();
              }}
              className={`relative flex h-20 w-20 cursor-grab items-center justify-center rounded-full border-2 transition-colors active:cursor-grabbing ${
                joystickActive
                  ? 'border-[#ecc284] bg-[#291b12]'
                  : 'border-[#d89c4a]/45 bg-[#1b120d]'
              }`}
            >
              {/* Subtle Crosshair Guide */}
              <div className="pointer-events-none absolute inset-2 rounded-full border border-dashed border-[#d89c4a]/25" />
              <div className="pointer-events-none absolute h-px w-12 bg-[#d89c4a]/20" />
              <div className="pointer-events-none absolute h-12 w-px bg-[#d89c4a]/20" />
              {/* Movable Thumb Knob */}
              <div
                data-testid="hud-joystick-knob"
                className={`pointer-events-none h-8 w-8 rounded-full border shadow-lg transition-transform duration-75 ${
                  joystickActive
                    ? 'border-[#fef3c7] bg-[#d89c4a]'
                    : 'border-[#ecc284]/80 bg-[#7a522a]'
                }`}
                style={{
                  transform: `translate3d(${joystickThumb.x}px, ${joystickThumb.y}px, 0)`,
                }}
              />
            </div>
            <span className="text-[9px] font-semibold tracking-wider text-[#d6c2a5] uppercase">
              Run Stick
            </span>
          </div>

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
        <div className="relative flex flex-col items-end gap-1.5">
          {hud.rapidStyleLabel && (
            <div
              data-testid="rapid-style-badge"
              className="pointer-events-none rounded border border-[#fbbf24]/85 bg-[#3b1510]/95 px-3 py-1 text-xs font-bold tracking-wide text-[#fef3c7] shadow-lg uppercase"
            >
              Sword Style: {hud.rapidStyleLabel} ({hud.comboCount}/6)
            </div>
          )}

          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 rounded border border-[#d89c4a]/25 bg-[#140d0a]/88 p-2.5 shadow-xl touch-none select-none">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Light Slash"
              {...tapAction('light')}
              className={`flex h-11 w-32 cursor-pointer items-center justify-between gap-1.5 rounded border px-3 text-xs font-bold active:scale-[0.97] whitespace-nowrap transition-colors ${
                hud.comboCount >= 4
                  ? 'border-[#fbbf24] bg-[#4c1a14] text-[#fef3c7] shadow-lg'
                  : 'border-[#b93228]/70 bg-[#361411] text-[#fef2f2] hover:bg-[#4d1c18]'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Swords className={`h-3.5 w-3.5 shrink-0 ${hud.comboCount >= 4 ? 'text-[#fbbf24]' : 'text-[#f87171]'}`} />
                <span>{hud.comboCount > 0 ? `Slash ${hud.comboCount}/6` : 'Slash'}</span>
              </span>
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
    </div>
  );
};
