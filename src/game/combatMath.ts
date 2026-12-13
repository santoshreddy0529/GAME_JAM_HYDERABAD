import type {
  ChestReward,
  EquippedGear,
  GearBonusTotals,
  GearId,
  HeroStats,
  ObstacleBox,
  SkillId,
  StageId,
} from './types';
import {
  CHEST_GEAR_DROP_ORDER,
  GEAR_CATALOG,
  SKILL_TREE_DEFINITIONS,
  STAGE_ORDER,
} from './constants';

export function createInitialHeroStats(): HeroStats {
  return {
    level: 1,
    xp: 0,
    xpToNext: 100,
    spendableXp: 0,
    hp: 360,
    maxHp: 360,
    mp: 60,
    maxMp: 60,
    stamina: 100,
    maxStamina: 100,
    attack: 22,
  };
}

export function computeGearBonuses(equipped: EquippedGear): GearBonusTotals {
  const items = [
    GEAR_CATALOG[equipped.hat],
    GEAR_CATALOG[equipped.coat],
    equipped.charm ? GEAR_CATALOG[equipped.charm] : null,
  ].filter((x): x is NonNullable<typeof x> => Boolean(x));

  let attackBonus = 0;
  let maxHpBonus = 0;
  let maxMpBonus = 0;
  let maxStaminaBonus = 0;
  let defensePct = 0;
  let moveSpeedPct = 0;

  for (const item of items) {
    attackBonus += item.attackBonus;
    maxHpBonus += item.maxHpBonus;
    maxMpBonus += item.maxMpBonus;
    maxStaminaBonus += item.maxStaminaBonus;
    defensePct += item.defensePct;
    moveSpeedPct += item.moveSpeedPct;
  }

  return {
    attackBonus,
    maxHpBonus,
    maxMpBonus,
    maxStaminaBonus,
    defenseReduction: Math.min(0.45, defensePct / 100),
    moveSpeedMult: 1 + moveSpeedPct / 100,
  };
}

export function getEffectiveHeroStats(base: HeroStats, equipped: EquippedGear): HeroStats {
  const b = computeGearBonuses(equipped);
  const maxHp = base.maxHp + b.maxHpBonus;
  const maxMp = base.maxMp + b.maxMpBonus;
  const maxStamina = base.maxStamina + b.maxStaminaBonus;
  return {
    ...base,
    maxHp,
    maxMp,
    maxStamina,
    hp: Math.min(maxHp, base.hp),
    mp: Math.min(maxMp, base.mp),
    stamina: Math.min(maxStamina, base.stamina),
    attack: base.attack + b.attackBonus,
  };
}

export function pickTreasureChestReward(
  sourceKind: 'vanguard' | 'elite' | 'boss' | 'trial',
  unlockedGear: GearId[]
): ChestReward {
  const xpMap: Record<typeof sourceKind, number> = {
    vanguard: 35,
    trial: 45,
    elite: 70,
    boss: 120,
  };
  const labelMap: Record<typeof sourceKind, string> = {
    vanguard: 'Demon Vanguard Chest',
    trial: 'Master’s Trial Chest',
    elite: 'Dread Ronin Armory Chest',
    boss: 'Kurogane’s Royal Sanctum Chest',
  };

  const nextGearId = CHEST_GEAR_DROP_ORDER.find((id) => !unlockedGear.includes(id)) ?? null;
  return {
    xpGain: xpMap[sourceKind],
    gearItem: nextGearId ? GEAR_CATALOG[nextGearId] : null,
    sourceLabel: labelMap[sourceKind],
  };
}

export function getMapNodeStatus(
  stageId: StageId,
  highestUnlockedIndex: number,
  completedStages: StageId[]
): 'completed' | 'available' | 'locked' {
  if (completedStages.includes(stageId)) return 'completed';
  return isStageUnlocked(stageId, highestUnlockedIndex) ? 'available' : 'locked';
}

/**
 * Grants XP, handles multi-level ups, increments spendable skill XP, and restores vitals cleanly.
 */
export function applyHeroXpAndStageBonus(
  stats: HeroStats,
  gainedXp: number,
  stageCompleted?: StageId
): HeroStats {
  const cleanGain = Math.max(0, Math.round(gainedXp));
  let { level, xp, xpToNext, spendableXp, maxHp, maxMp, maxStamina, attack } = stats;
  xp += cleanGain;
  spendableXp = (spendableXp ?? 0) + cleanGain;

  while (xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    xpToNext = Math.round(xpToNext * 1.35);
    maxHp += 60;
    maxMp += 12;
    maxStamina += 10;
    attack += 4;
  }

  // Stage-clear permanent training progression bonuses
  if (stageCompleted === 'stage1') {
    maxHp += 75;
    maxMp += 15;
    maxStamina += 15;
    attack += 5;
  } else if (stageCompleted === 'stage2') {
    maxHp += 105;
    maxMp += 20;
    maxStamina += 15;
    attack += 7;
  } else if (stageCompleted === 'stage3') {
    maxHp += 135;
    maxMp += 25;
    maxStamina += 20;
    attack += 9;
  }

  return {
    level,
    xp,
    xpToNext,
    spendableXp,
    hp: maxHp,
    maxHp,
    mp: maxMp,
    maxMp,
    stamina: maxStamina,
    maxStamina,
    attack,
  };
}

export function canUnlockSkill(
  skillId: SkillId,
  unlockedSkills: SkillId[],
  spendableXp: number
): boolean {
  if (unlockedSkills.includes(skillId)) return false;
  const def = SKILL_TREE_DEFINITIONS[skillId];
  if (!def) return false;
  if (def.prereqId !== null && !unlockedSkills.includes(def.prereqId)) return false;
  return spendableXp >= def.xpCost;
}

export function unlockSkillNode(
  skillId: SkillId,
  unlockedSkills: SkillId[],
  spendableXp: number
): { unlockedSkills: SkillId[]; spendableXp: number } | null {
  if (!canUnlockSkill(skillId, unlockedSkills, spendableXp)) return null;
  const def = SKILL_TREE_DEFINITIONS[skillId];
  return {
    unlockedSkills: [...unlockedSkills, skillId],
    spendableXp: spendableXp - def.xpCost,
  };
}

export function computeElementalSkillDamage(baseAttack: number, skillId: SkillId): number {
  const def = SKILL_TREE_DEFINITIONS[skillId];
  if (!def || def.damageMultiplier <= 0) return 0;
  return Math.max(1, Math.round(baseAttack * def.damageMultiplier));
}

export function isStageUnlocked(stageId: StageId, highestUnlockedIndex: number): boolean {
  const idx = STAGE_ORDER.indexOf(stageId);
  if (idx === -1) return false;
  return idx <= highestUnlockedIndex;
}

export function computeUnlockAfterVictory(
  completedStage: StageId,
  currentHighestUnlocked: number
): number {
  const idx = STAGE_ORDER.indexOf(completedStage);
  if (idx === -1) return currentHighestUnlocked;
  return Math.max(currentHighestUnlocked, Math.min(STAGE_ORDER.length - 1, idx + 1));
}

export interface AttackDamageInput {
  baseAttack: number;
  attackType:
    | 'light1'
    | 'light2'
    | 'light3'
    | 'rapid_flurry'
    | 'rapid_crescent'
    | 'rapid_finisher'
    | 'heavy'
    | 'special'
    | 'sword_art'
    | 'magic_art';
  targetBlocking?: boolean;
}

export function computePlayerAttackDamage(input: AttackDamageInput): number {
  const multipliers: Record<AttackDamageInput['attackType'], number> = {
    light1: 0.85,
    light2: 1.0,
    light3: 1.3,
    rapid_flurry: 1.45,
    rapid_crescent: 1.75,
    rapid_finisher: 2.25,
    heavy: 1.6,
    special: 2.1,
    sword_art: 2.55,
    magic_art: 2.95,
  };
  const raw = input.baseAttack * multipliers[input.attackType];
  const afterBlock = input.targetBlocking ? raw * 0.35 : raw;
  return Math.max(1, Math.round(afterBlock));
}

export interface IncomingHitResult {
  damage: number;
  blocked: boolean;
  parried: boolean;
  evaded: boolean;
  absorbedByShield: number;
  remainingShield: number;
}

export function resolveIncomingPlayerHit(params: {
  rawDamage: number;
  isDodging: boolean;
  isBlocking: boolean;
  blockAgeSeconds: number;
  facingAttack: boolean;
  wardReduction?: number;
  shieldHp?: number;
}): IncomingHitResult {
  const startingShield = Math.max(0, Math.round(params.shieldHp ?? 0));

  if (params.isDodging) {
    return {
      damage: 0,
      blocked: false,
      parried: false,
      evaded: true,
      absorbedByShield: 0,
      remainingShield: startingShield,
    };
  }
  if (params.isBlocking && params.facingAttack) {
    // Perfect parry within first 0.24s of raising guard
    if (params.blockAgeSeconds <= 0.24) {
      return {
        damage: 0,
        blocked: true,
        parried: true,
        evaded: false,
        absorbedByShield: 0,
        remainingShield: startingShield,
      };
    }
    const wardMult = 1 - Math.max(0, Math.min(0.85, params.wardReduction ?? 0));
    let chipped = Math.max(1, Math.round(params.rawDamage * 0.22 * wardMult));
    const absorbed = Math.min(startingShield, chipped);
    chipped -= absorbed;
    return {
      damage: chipped,
      blocked: true,
      parried: false,
      evaded: false,
      absorbedByShield: absorbed,
      remainingShield: startingShield - absorbed,
    };
  }

  const wardMult = 1 - Math.max(0, Math.min(0.85, params.wardReduction ?? 0));
  let dmg = Math.max(1, Math.round(params.rawDamage * wardMult));
  const absorbed = Math.min(startingShield, dmg);
  dmg -= absorbed;

  return {
    damage: dmg,
    blocked: false,
    parried: false,
    evaded: false,
    absorbedByShield: absorbed,
    remainingShield: startingShield - absorbed,
  };
}

/**
 * Checks whether a target position lies within the attacker's forward melee arc.
 */
export function isPointInAttackArc(params: {
  attackerX: number;
  attackerZ: number;
  attackerYaw: number;
  targetX: number;
  targetZ: number;
  targetRadius: number;
  range: number;
  halfAngleRad: number;
}): boolean {
  const dx = params.targetX - params.attackerX;
  const dz = params.targetZ - params.attackerZ;
  const distSq = dx * dx + dz * dz;
  const maxReach = params.range + params.targetRadius;
  if (distSq > maxReach * maxReach) return false;
  if (distSq < 0.0001) return true;

  const dist = Math.sqrt(distSq);
  // Three.js forward direction when yaw = 0 faces +Z or -Z?
  // We standardize character forward as (Math.sin(yaw), Math.cos(yaw))
  const fx = Math.sin(params.attackerYaw);
  const fz = Math.cos(params.attackerYaw);
  const dot = (dx / dist) * fx + (dz / dist) * fz;
  return dot >= Math.cos(params.halfAngleRad);
}

/**
 * Resolves 2D circle vs AABB obstacles and circular/rectangular arena bounds.
 */
export function resolveCircleObstacles(
  x: number,
  z: number,
  radius: number,
  obstacles: ObstacleBox[],
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): { x: number; z: number } {
  let rx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, x));
  let rz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, z));

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const box = obstacles[i];
      const closestX = Math.max(box.x - box.halfW, Math.min(box.x + box.halfW, rx));
      const closestZ = Math.max(box.z - box.halfD, Math.min(box.z + box.halfD, rz));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else {
          // Inside box: push out along minimum penetration axis
          const penX = box.halfW + radius - Math.abs(rx - box.x);
          const penZ = box.halfD + radius - Math.abs(rz - box.z);
          if (penX < penZ) {
            rx += rx >= box.x ? penX : -penX;
          } else {
            rz += rz >= box.z ? penZ : -penZ;
          }
        }
      }
    }
    rx = Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, rx));
    rz = Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, rz));
  }

  return { x: rx, z: rz };
}

export function angleLerp(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}
