export type GameMode =
  | 'title'
  | 'cinematic'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'defeat'
  | 'chapter_complete';

export type StageId = 'stage1' | 'stage2' | 'stage3' | 'dungeon';

export type EnemyKind = 'master' | 'stalker' | 'cultist' | 'elite' | 'boss';

export type PlayerActionState =
  | 'idle'
  | 'move'
  | 'light1'
  | 'light2'
  | 'light3'
  | 'rapid_flurry'
  | 'rapid_crescent'
  | 'rapid_finisher'
  | 'heavy'
  | 'block'
  | 'dodge'
  | 'special'
  | 'sword_art'
  | 'magic_art'
  | 'hurt'
  | 'dead';

export type SkillBranch = 'sword' | 'projectile' | 'buff';

export type SkillElement = 'azure' | 'fire' | 'frost' | 'wind' | 'lightning' | 'spirit';

export type SkillId =
  | 'azure_crescent'
  | 'crimson_iaido'
  | 'eclipse_judgement'
  | 'flame_draw'
  | 'inferno_whirlwind'
  | 'solar_dragon_slash'
  | 'frost_kunai'
  | 'tempest_bolt'
  | 'thunderclap_lance'
  | 'iron_lotus_ward'
  | 'gale_step_aura'
  | 'aegis_of_oath';

export interface SkillDefinition {
  id: SkillId;
  name: string;
  branch: SkillBranch;
  tier: 0 | 1 | 2 | 3;
  element: SkillElement;
  prereqId: SkillId | null;
  xpCost: number;
  mpCost: number;
  cooldown: number;
  damageMultiplier: number;
  durationSec?: number;
  summary: string;
}

export interface ActiveBuffSnapshot {
  skillId: SkillId;
  name: string;
  element: SkillElement;
  remainingSec: number;
  totalSec: number;
  shieldHp: number;
}

export type GearSlot = 'hat' | 'coat' | 'charm';

export type GearId =
  | 'no_hat'
  | 'ronin_kasa'
  | 'wolf_mask'
  | 'warlord_jingasa'
  | 'kurosawa_coat'
  | 'ashen_cloak'
  | 'emberweave_haori'
  | 'oathkeeper_mantle'
  | 'iron_vambraces'
  | 'jade_spirit_bell';

export interface GearItem {
  id: GearId;
  name: string;
  slot: GearSlot;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  summary: string;
  attackBonus: number;
  maxHpBonus: number;
  maxMpBonus: number;
  maxStaminaBonus: number;
  defensePct: number;
  moveSpeedPct: number;
  primaryColorHex?: number;
  mantleColorHex?: number;
  trimColorHex?: number;
}

export interface EquippedGear {
  hat: GearId;
  coat: GearId;
  charm: GearId | null;
}

export interface GearBonusTotals {
  attackBonus: number;
  maxHpBonus: number;
  maxMpBonus: number;
  maxStaminaBonus: number;
  defenseReduction: number;
  moveSpeedMult: number;
}

export interface ChestReward {
  xpGain: number;
  gearItem: GearItem | null;
  sourceLabel: string;
}

export interface HeroStats {
  level: number;
  xp: number;
  xpToNext: number;
  spendableXp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  attack: number;
}

export interface StageObjective {
  id: string;
  label: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface EnemyHudSnapshot {
  id: string;
  name: string;
  subtitle: string;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  portrait: string;
  telegraphLabel?: string;
}

export interface HudSnapshot {
  mode: GameMode;
  stageId: StageId;
  stageTitle: string;
  stageSubtitle: string;
  hero: HeroStats;
  heroName: string;
  heroScreenPos: { x: number; y: number } | null;
  gearBonuses: GearBonusTotals;
  comboCount: number;
  rapidStyleLabel: string | null;
  specialCooldown: number;
  specialMaxCooldown: number;
  swordArtCooldown: number;
  swordArtMaxCooldown: number;
  swordArtUnlocked: boolean;
  magicArtCooldown: number;
  magicArtMaxCooldown: number;
  magicArtUnlocked: boolean;
  customHeroPortrait: string | null;
  equippedSkillId: SkillId;
  unlockedSkills: SkillId[];
  unlockedGear: GearId[];
  equippedGear: EquippedGear;
  recentChestReward: ChestReward | null;
  activeBuff: ActiveBuffSnapshot | null;
  interactPrompt: string | null;
  objectives: StageObjective[];
  sparringActive: boolean;
  bossTarget: EnemyHudSnapshot | null;
  activeTarget: EnemyHudSnapshot | null;
  masterPromptQuote: string | null;
  kills: number;
  elapsedSeconds: number;
  damageTaken: number;
  unlockedStageIndex: number;
  completedStages: StageId[];
  bannerMessage: string | null;
  hpPotions: number;
  hpPotionMax: number;
  hpPotionCooldown: number;
  hpPotionMaxCooldown: number;
}

export interface ObstacleBox {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface CinematicSceneDef {
  id: string;
  index: number;
  title: string;
  panelTag: string;
  speaker: 'Narrator' | 'Father' | 'Ren' | 'Master Kenji';
  isMasterScroll: boolean;
  dialogue: string;
  mood:
    | 'warm_estate'
    | 'training_tension'
    | 'refusal'
    | 'crimson_invasion'
    | 'family_fall'
    | 'dark_forest'
    | 'cliff_moon'
    | 'master_oath';
  portrait?: string;
  secondaryPortrait?: string;
  cameraPos: [number, number, number];
  cameraLook: [number, number, number];
  actionCta?: string;
}

export interface CodexEntry {
  id: string;
  name: string;
  role: string;
  territory: string;
  portrait: string;
  description: string;
  combatStyle: string;
}

export interface RealmMapNode {
  id: StageId;
  nodeNumber: string;
  shortTitle: string;
  regionName: string;
  xPct: number;
  yPct: number;
  rewardSummary: string;
}
