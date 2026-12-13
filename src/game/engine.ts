import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  angleLerp,
  applyHeroXpAndStageBonus,
  computeElementalSkillDamage,
  computeGearBonuses,
  computePlayerAttackDamage,
  computeUnlockAfterVictory,
  createInitialHeroStats,
  getEffectiveHeroStats,
  isPointInAttackArc,
  pickTreasureChestReward,
  resolveCircleObstacles,
  resolveIncomingPlayerHit,
  unlockSkillNode,
} from './combatMath';
import {
  ASSET_PATHS,
  DEFAULT_EQUIPPED_GEAR,
  FINALE_CINEMATIC_SCENES,
  GEAR_CATALOG,
  HP_POTION_COOLDOWN_SEC,
  INITIAL_HP_POTIONS,
  OPENING_CINEMATIC_SCENES,
  SKILL_TREE_DEFINITIONS,
  STAGE_CONFIGS,
} from './constants';
import {
  loadSavedAvatarProfile,
  saveAvatarProfile,
  type PlayerAvatarProfile,
} from './avatarPhoto';
import { soundEngine } from './audio';
import {
  applyHeroEquipmentToRig,
  applyPlayerAvatarToRig,
  createDemonModel,
  createHeroModel,
  createMasterModel,
  createTreasureChestModel,
  type ArticulatedActorRig,
  type TreasureChestRig,
} from './models';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  ActiveBuffSnapshot,
  ChestReward,
  CinematicSceneDef,
  EnemyHudSnapshot,
  EnemyKind,
  EquippedGear,
  GameMode,
  GearId,
  HeroStats,
  HudSnapshot,
  PlayerActionState,
  SkillElement,
  SkillId,
  StageId,
  StageObjective,
} from './types';
import { createCourtyardWorld, createDungeonWorld, type WorldBuildResult } from './world';

interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  name: string;
  subtitle: string;
  portrait: string;
  rig: ArticulatedActorRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  aggroRange: number;
  attackRange: number;
  state: 'idle' | 'chase' | 'kite' | 'windup' | 'active' | 'recover' | 'block' | 'hurt' | 'dead';
  stateTimer: number;
  attackCooldown: number;
  attackPattern: number;
  didHitThisSwing: boolean;
  hitFlashTimer: number;
  deathTimer: number;
  aggroed: boolean;
}

interface ProjectileEntity {
  active: boolean;
  fromPlayer: boolean;
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  life: number;
  pierce: boolean;
  hitIds: Set<string>;
  aoeRadius: number;
  element: SkillElement;
}

interface DropOrb {
  active: boolean;
  kind: 'hp' | 'mp' | 'xp';
  mesh: THREE.Mesh;
  x: number;
  z: number;
  value: number;
  bobPhase: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

interface TreasureChestEntity {
  id: string;
  rig: TreasureChestRig;
  x: number;
  z: number;
  sourceKind: 'vanguard' | 'elite' | 'boss' | 'trial';
  opened: boolean;
  openAnim: number;
  autoOpenTimer: number;
  lifetimeAfterOpen: number;
}

// Module-scope reusable scratch objects (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _flashColor = new THREE.Color(0xffffff);
const _zeroColor = new THREE.Color(0x000000);

const STORAGE_KEY = 'reborn_last_oath_save_v1';

interface SavedProgress {
  unlockedStageIndex: number;
  completedStages?: StageId[];
  hero: HeroStats;
  hpTripledV1?: boolean;
  unlockedSkills?: SkillId[];
  equippedSkillId?: SkillId;
  unlockedGear?: GearId[];
  equippedGear?: EquippedGear;
}

interface ActiveBuffState {
  skillId: SkillId;
  name: string;
  element: SkillElement;
  remainingSec: number;
  totalSec: number;
  shieldHp: number;
  speedMult: number;
  stamMult: number;
  dmgReduction: number;
  reflectDamage: number;
}

export class ActionRpgEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  private tex: ProceduralTextureSet;
  private isSoftwareGl: boolean;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private world: WorldBuildResult | null = null;
  private heroRig: ArticulatedActorRig;
  private auraGroup: THREE.Group;
  private auraOuterMat: THREE.MeshBasicMaterial;
  private auraInnerMat: THREE.MeshBasicMaterial;
  private enemies: EnemyEntity[] = [];
  private chests: TreasureChestEntity[] = [];
  private cinematicProps: THREE.Group;
  private cinematicActors: ArticulatedActorRig[] = [];

  // Pooled projectiles, drops, and instanced particles
  private projectiles: ProjectileEntity[] = [];
  private drops: DropOrb[] = [];
  private particlePool: ParticleSlot[] = [];
  private particleInst: THREE.InstancedMesh;
  private particleCursor = 0;

  // Game & Stage state
  private mode: GameMode = 'title';
  private stageId: StageId = 'stage1';
  private unlockedStageIndex = 0;
  private completedStages: StageId[] = [];
  private heroStats: HeroStats = createInitialHeroStats();
  private unlockedSkills: SkillId[] = ['azure_crescent'];
  private equippedSkillId: SkillId = 'azure_crescent';
  private unlockedGear: GearId[] = ['no_hat', 'kurosawa_coat'];
  private equippedGear: EquippedGear = { ...DEFAULT_EQUIPPED_GEAR };
  private recentChestReward: ChestReward | null = null;
  private chestRewardTimer = 0;
  private vanguardChestSpawned = false;
  private activeBuff: ActiveBuffState | null = null;
  private avatarProfile: PlayerAvatarProfile | null = null;
  private cinematicKind: 'opening' | 'finale' = 'opening';
  private cinematicSceneIdx = 0;

  // Player kinematic & combat state
  private px = 0;
  private pz = 8;
  private pvx = 0;
  private pvz = 0;
  private pyaw = Math.PI;
  private pState: PlayerActionState = 'idle';
  private pStateTimer = 0;
  private pComboStep = 0;
  private pComboWindow = 0;
  private pRapidStyleLabel: string | null = null;
  private pDidHitThisSwing = false;
  private pHitFlashTimer = 0;
  private pBlockAge = 0;
  private pSpecialCd = 0;
  private pSwordArtCd = 0;
  private pMagicArtCd = 0;
  private hpPotions = INITIAL_HP_POTIONS;
  private pPotionCd = 0;
  private pWalkCycle = 0;
  private pBufferedAction: 'light' | 'heavy' | 'dodge' | 'special' | 'sword_art' | 'magic_art' | null = null;
  private pBufferTimer = 0;
  private pLightQueueCount = 0;
  private pLastSwingStartMs = 0;

  // Camera rig state (heroic over-the-right-shoulder Elden Ring framing)
  private camYaw = 0;
  private camPitch = 0.24;
  private camDist = 4.9;
  private camSmoothPos = new THREE.Vector3(0.55, 2.5, 13.4);
  private camSmoothLook = new THREE.Vector3(0.55, 1.45, 7.0);
  private trauma = 0;
  private hitstopTimer = 0;
  private raycaster = new THREE.Raycaster();

  // Metrics & Objectives
  private objectives: StageObjective[] = [];
  private sparringActive = false;
  private kills = 0;
  private elapsedSeconds = 0;
  private damageTaken = 0;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;

  // Input state (keyboard, mouse, clickable HUD buttons, and analog joystick)
  private keys = new Set<string>();
  private mouseBlockHeld = false;
  private virtualForward = false;
  private virtualBackward = false;
  private virtualLeft = false;
  private virtualRight = false;
  private virtualTurnLeft = false;
  private virtualTurnRight = false;
  private virtualBlockHeld = false;
  private analogMoveX = 0;
  private analogMoveY = 0;
  private lastPointerX: number | null = null;
  private lastPointerY: number | null = null;

  // Loop & callbacks
  private frameId = 0;
  private lastTime = performance.now();
  private hudEmitAccum = 0;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onCinematicUpdate: (kind: 'opening' | 'finale', index: number, scene: CinematicSceneDef | null) => void;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onCinematicUpdate: (kind: 'opening' | 'finale', index: number, scene: CinematicSceneDef | null) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onCinematicUpdate = onCinematicUpdate;

    // Software WebGL probe
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 0.6 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x3b2d22);
    this.scene.fog = new THREE.FogExp2(0x5c4532, 0.014);

    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.15, 165);

    // Mandatory studio environment map for metallic katanas & armor
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Golden-Hour Sunset 3-Point Lighting Rig matching the reference video (00:00-00:07)
    this.hemiLight = new THREE.HemisphereLight(0xe8bc84, 0x3b2818, 0.96);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffcf87, 2.15);
    this.keyLight.position.set(-22, 18, 12);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    const d = 25;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xd99b52, 0.92);
    this.rimLight.position.set(18, 12, -18);
    this.scene.add(this.rimLight);

    this.tex = createProceduralTextures(this.renderer);

    // Hero Rig with procedural cloth bump + equipment visual slots
    this.heroRig = createHeroModel(this.tex.contactShadow, this.tex.clothBump);
    this.scene.add(this.heroRig.root);

    // 3D Elemental Buff Aura attached to Hero
    this.auraGroup = new THREE.Group();
    this.auraGroup.position.set(0, 0.14, 0);
    this.auraGroup.visible = false;
    this.auraOuterMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.045, 8, 32), this.auraOuterMat);
    outerRing.rotation.x = Math.PI / 2;
    this.auraInnerMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 24), this.auraInnerMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.75;
    this.auraGroup.add(outerRing, innerRing);
    this.heroRig.root.add(this.auraGroup);

    // Extra actors container for cinematic scenes (father, demons in invasion)
    this.cinematicProps = new THREE.Group();
    this.cinematicProps.visible = false;
    this.scene.add(this.cinematicProps);

    // Pooled InstancedMesh Particle Ring Buffer (96 particles)
    const pGeo = new THREE.OctahedronGeometry(0.11, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInst = new THREE.InstancedMesh(pGeo, pMat, 96);
    this.particleInst.frustumCulled = false;
    for (let i = 0; i < 96; i++) {
      this.particlePool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, _dummy.matrix);
      this.particleInst.setColorAt(i, _flashColor);
    }
    this.scene.add(this.particleInst);

    // Pooled Projectiles (16 slots)
    const projGeo = new THREE.SphereGeometry(0.28, 10, 8);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff4d2e });
      const mesh = new THREE.Mesh(projGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        active: false,
        fromPlayer: false,
        mesh,
        x: 0,
        y: 1,
        z: 0,
        vx: 0,
        vz: 0,
        radius: 0.4,
        damage: 15,
        life: 0,
        pierce: false,
        hitIds: new Set<string>(),
        aoeRadius: 0,
        element: 'azure',
      });
    }

    // Pooled Reward Orbs (16 slots)
    const orbGeo = new THREE.OctahedronGeometry(0.26, 0);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const mesh = new THREE.Mesh(orbGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.drops.push({
        active: false,
        kind: 'hp',
        mesh,
        x: 0,
        z: 0,
        value: 25,
        bobPhase: i * 0.7,
      });
    }

    this.loadSavedProgress();
    this.avatarProfile = loadSavedAvatarProfile();
    applyHeroEquipmentToRig(this.heroRig, this.equippedGear, this.stageId);
    applyPlayerAvatarToRig(this.heroRig, this.avatarProfile);
    this.buildStageEnvironment('stage1');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();

    // Check ?autostart=1 query param for direct gameplay entry
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const requestedStage = params.get('stage') as StageId | null;
      const validStage: StageId =
        requestedStage && ['stage1', 'stage2', 'stage3', 'dungeon'].includes(requestedStage)
          ? requestedStage
          : 'stage1';
      this.startStage(validStage);
    } else {
      this.camera.position.set(6.8, 3.8, 12.2);
      this.camera.lookAt(0, 1.9, -4.5);
      this.setMode('title');
    }

    this.emitHudSnapshot(true);
    this.tick();
  }

  private getEffectiveStats(): HeroStats {
    return getEffectiveHeroStats(this.heroStats, this.equippedGear);
  }

  private loadSavedProgress(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as SavedProgress;
      if (typeof parsed.unlockedStageIndex === 'number') {
        this.unlockedStageIndex = Math.max(0, Math.min(3, parsed.unlockedStageIndex));
      }
      if (Array.isArray(parsed.completedStages)) {
        this.completedStages = parsed.completedStages.filter((s): s is StageId =>
          ['stage1', 'stage2', 'stage3', 'dungeon'].includes(s)
        );
      }
      if (Array.isArray(parsed.unlockedGear)) {
        const validGear = parsed.unlockedGear.filter((id): id is GearId => id in GEAR_CATALOG);
        if (!validGear.includes('no_hat')) validGear.unshift('no_hat');
        if (!validGear.includes('kurosawa_coat')) validGear.push('kurosawa_coat');
        this.unlockedGear = Array.from(new Set(validGear));
      }
      if (parsed.equippedGear) {
        const hat = this.unlockedGear.includes(parsed.equippedGear.hat) ? parsed.equippedGear.hat : 'no_hat';
        const coat = this.unlockedGear.includes(parsed.equippedGear.coat)
          ? parsed.equippedGear.coat
          : 'kurosawa_coat';
        const charm =
          parsed.equippedGear.charm && this.unlockedGear.includes(parsed.equippedGear.charm)
            ? parsed.equippedGear.charm
            : null;
        this.equippedGear = { hat, coat, charm };
      }
      if (parsed.hero && typeof parsed.hero.level === 'number') {
        this.heroStats = {
          ...createInitialHeroStats(),
          ...parsed.hero,
          spendableXp: typeof parsed.hero.spendableXp === 'number' ? parsed.hero.spendableXp : 0,
        };
        if (!parsed.hpTripledV1) {
          this.heroStats.maxHp = Math.max(360, Math.round(this.heroStats.maxHp * 3));
        }
        const eff = this.getEffectiveStats();
        this.heroStats.hp = eff.maxHp;
        this.heroStats.mp = eff.maxMp;
        this.heroStats.stamina = eff.maxStamina;
      }
      if (Array.isArray(parsed.unlockedSkills)) {
        const valid = parsed.unlockedSkills.filter((id): id is SkillId => id in SKILL_TREE_DEFINITIONS);
        if (!valid.includes('azure_crescent')) valid.unshift('azure_crescent');
        this.unlockedSkills = valid;
      }
      if (parsed.equippedSkillId && this.unlockedSkills.includes(parsed.equippedSkillId)) {
        this.equippedSkillId = parsed.equippedSkillId;
      }
    } catch {
      // Ignore corrupt save
    }
  }

  private saveProgress(): void {
    try {
      const data: SavedProgress = {
        unlockedStageIndex: this.unlockedStageIndex,
        completedStages: this.completedStages,
        hero: this.heroStats,
        hpTripledV1: true,
        unlockedSkills: this.unlockedSkills,
        equippedSkillId: this.equippedSkillId,
        unlockedGear: this.unlockedGear,
        equippedGear: this.equippedGear,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }

  public resetProgress(): void {
    this.unlockedStageIndex = 0;
    this.completedStages = [];
    this.heroStats = createInitialHeroStats();
    this.unlockedSkills = ['azure_crescent'];
    this.equippedSkillId = 'azure_crescent';
    this.unlockedGear = ['no_hat', 'kurosawa_coat'];
    this.equippedGear = { ...DEFAULT_EQUIPPED_GEAR };
    this.recentChestReward = null;
    this.chestRewardTimer = 0;
    this.activeBuff = null;
    this.pSwordArtCd = 0;
    this.pMagicArtCd = 0;
    this.hpPotions = INITIAL_HP_POTIONS;
    this.pPotionCd = 0;
    this.auraGroup.visible = false;
    applyHeroEquipmentToRig(this.heroRig, this.equippedGear, this.stageId);
    applyPlayerAvatarToRig(this.heroRig, this.avatarProfile);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    this.emitHudSnapshot(true);
  }

  public setAvatarProfile(profile: PlayerAvatarProfile | null): void {
    this.avatarProfile = profile;
    if (profile) {
      saveAvatarProfile(profile);
    }
    applyPlayerAvatarToRig(this.heroRig, profile);
    this.emitHudSnapshot(true);
  }

  public equipGear(gearId: GearId): void {
    if (!this.unlockedGear.includes(gearId)) return;
    const item = GEAR_CATALOG[gearId];
    if (!item) return;
    if (item.slot === 'hat') {
      this.equippedGear = { ...this.equippedGear, hat: gearId };
    } else if (item.slot === 'coat') {
      this.equippedGear = { ...this.equippedGear, coat: gearId };
    } else {
      this.equippedGear = {
        ...this.equippedGear,
        charm: this.equippedGear.charm === gearId ? null : gearId,
      };
    }
    applyHeroEquipmentToRig(this.heroRig, this.equippedGear, this.stageId);
    const eff = this.getEffectiveStats();
    this.heroStats.hp = Math.min(eff.maxHp, this.heroStats.hp + Math.max(0, item.maxHpBonus));
    this.heroStats.mp = Math.min(eff.maxMp, this.heroStats.mp + Math.max(0, item.maxMpBonus));
    this.heroStats.stamina = Math.min(eff.maxStamina, this.heroStats.stamina + Math.max(0, item.maxStaminaBonus));
    soundEngine.playPickup();
    this.setBanner(`Equipped Gear: ${item.name}`, 1.8);
    this.saveProgress();
    this.emitHudSnapshot(true);
  }

  public clearRecentChestReward(): void {
    this.recentChestReward = null;
    this.chestRewardTimer = 0;
    this.emitHudSnapshot(true);
  }

  public setVirtualInput(
    key: 'forward' | 'backward' | 'left' | 'right' | 'turnLeft' | 'turnRight' | 'block',
    active: boolean
  ): void {
    switch (key) {
      case 'forward':
        this.virtualForward = active;
        break;
      case 'backward':
        this.virtualBackward = active;
        break;
      case 'left':
        this.virtualLeft = active;
        break;
      case 'right':
        this.virtualRight = active;
        break;
      case 'turnLeft':
        this.virtualTurnLeft = active;
        break;
      case 'turnRight':
        this.virtualTurnRight = active;
        break;
      case 'block':
        this.virtualBlockHeld = active;
        break;
    }
  }

  public setAnalogMove(x: number, y: number): void {
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      this.analogMoveX = x / mag;
      this.analogMoveY = y / mag;
    } else {
      this.analogMoveX = x;
      this.analogMoveY = y;
    }
  }

  public triggerAction(
    action: 'light' | 'heavy' | 'dodge' | 'special' | 'sword_art' | 'magic_art' | 'interact' | 'potion'
  ): void {
    if (this.mode !== 'playing') return;
    if (action === 'interact') {
      this.handleInteract();
    } else if (action === 'potion') {
      this.useHpPotion();
    } else {
      this.queuePlayerAttack(action);
    }
  }

  public unlockSkill(skillId: SkillId): boolean {
    const res = unlockSkillNode(skillId, this.unlockedSkills, this.heroStats.spendableXp);
    if (!res) return false;
    this.unlockedSkills = res.unlockedSkills;
    this.heroStats = {
      ...this.heroStats,
      spendableXp: res.spendableXp,
    };
    this.equippedSkillId = skillId;
    soundEngine.playPickup();
    this.setBanner(`Unlocked & Equipped: ${SKILL_TREE_DEFINITIONS[skillId].name}`, 2.0);
    this.saveProgress();
    this.emitHudSnapshot(true);
    return true;
  }

  public equipSkill(skillId: SkillId): void {
    if (!this.unlockedSkills.includes(skillId)) return;
    this.equippedSkillId = skillId;
    soundEngine.playPickup();
    this.setBanner(`Equipped [Q]: ${SKILL_TREE_DEFINITIONS[skillId].name}`, 1.6);
    this.saveProgress();
    this.emitHudSnapshot(true);
  }

  public cycleEquippedSkill(): void {
    if (this.unlockedSkills.length <= 1) return;
    const idx = this.unlockedSkills.indexOf(this.equippedSkillId);
    const nextId = this.unlockedSkills[(idx + 1) % this.unlockedSkills.length];
    this.equipSkill(nextId);
  }

  private getElementHexColor(el: SkillElement): number {
    switch (el) {
      case 'fire':
        return 0xf97316;
      case 'frost':
        return 0x67e8f9;
      case 'wind':
        return 0x4ade80;
      case 'lightning':
        return 0xfacc15;
      case 'spirit':
        return 0xc084fc;
      default:
        return 0x38bdf8;
    }
  }

  private grantCombatXp(amount: number): void {
    if (amount <= 0) return;
    const prevLevel = this.heroStats.level;
    let { level, xp, xpToNext, spendableXp, maxHp, maxMp, maxStamina, attack, hp, mp, stamina } = this.heroStats;
    xp += Math.round(amount);
    spendableXp += Math.round(amount);
    const gearBonus = computeGearBonuses(this.equippedGear);
    while (xp >= xpToNext) {
      xp -= xpToNext;
      level += 1;
      xpToNext = Math.round(xpToNext * 1.35);
      maxHp += 60;
      maxMp += 12;
      maxStamina += 10;
      attack += 4;
      hp = maxHp + gearBonus.maxHpBonus;
      mp = maxMp + gearBonus.maxMpBonus;
      stamina = maxStamina + gearBonus.maxStaminaBonus;
    }
    this.heroStats = {
      level,
      xp,
      xpToNext,
      spendableXp,
      hp,
      maxHp,
      mp,
      maxMp,
      stamina,
      maxStamina,
      attack,
    };
    if (level > prevLevel) {
      this.setBanner(`Level Up! Lv.${level} (+Skill XP)`, 2.2);
      soundEngine.playPickup();
      this.checkSkillAwakenings();
    }
    this.saveProgress();
  }

  private checkSkillAwakenings(stageOverride?: StageId): void {
    const activeStage = stageOverride ?? this.stageId;
    let awakenedAny = false;

    if (
      !this.unlockedSkills.includes('crimson_iaido') &&
      (activeStage === 'stage2' ||
        activeStage === 'stage3' ||
        activeStage === 'dungeon' ||
        this.heroStats.level >= 2 ||
        this.unlockedStageIndex >= 1)
    ) {
      this.unlockedSkills = [...this.unlockedSkills, 'crimson_iaido'];
      this.setBanner('Sword Art Awakened: Crimson Iaido Fang [R]!', 2.8);
      this.spawnBurst(this.px, 1.2, this.pz, 0xf97316, 18);
      soundEngine.playPickup();
      awakenedAny = true;
    }

    const trial2Progress =
      activeStage === 'stage2' &&
      this.objectives.some((o) => o.id !== 'defeat_master' && o.completed);
    if (
      !this.unlockedSkills.includes('eclipse_judgement') &&
      (trial2Progress ||
        activeStage === 'stage3' ||
        activeStage === 'dungeon' ||
        this.heroStats.level >= 3 ||
        this.unlockedStageIndex >= 2)
    ) {
      this.unlockedSkills = [...this.unlockedSkills, 'eclipse_judgement'];
      this.setBanner('Magic Art Awakened: Eclipse Void Burst [C]!', 2.8);
      this.spawnBurst(this.px, 1.3, this.pz, 0xc084fc, 22);
      soundEngine.playPickup();
      awakenedAny = true;
    }

    if (awakenedAny) {
      this.saveProgress();
      this.emitHudSnapshot(true);
    }
  }

  private setMode(next: GameMode): void {
    this.mode = next;
    if (next === 'victory' || next === 'defeat' || next === 'chapter_complete') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = next;
    }

    if (next !== 'playing') {
      this.keys.clear();
      this.mouseBlockHeld = false;
      this.virtualForward = false;
      this.virtualBackward = false;
      this.virtualLeft = false;
      this.virtualRight = false;
      this.virtualTurnLeft = false;
      this.virtualTurnRight = false;
      this.virtualBlockHeld = false;
      this.analogMoveX = 0;
      this.analogMoveY = 0;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    this.emitHudSnapshot(true);
  }

  public startOpeningCinematic(): void {
    this.cinematicKind = 'opening';
    this.cinematicSceneIdx = 0;
    this.buildStageEnvironment('stage1');
    this.setMode('cinematic');
    this.applyCinematicScene(OPENING_CINEMATIC_SCENES[0]);
    this.onCinematicUpdate('opening', 0, OPENING_CINEMATIC_SCENES[0]);
  }

  public advanceCinematic(): void {
    const list = this.cinematicKind === 'opening' ? OPENING_CINEMATIC_SCENES : FINALE_CINEMATIC_SCENES;
    if (this.cinematicSceneIdx + 1 < list.length) {
      this.cinematicSceneIdx += 1;
      const sc = list[this.cinematicSceneIdx];
      this.applyCinematicScene(sc);
      if (sc.isMasterScroll) soundEngine.playScrollUnfurl();
      this.onCinematicUpdate(this.cinematicKind, this.cinematicSceneIdx, sc);
    } else {
      this.finishCinematic();
    }
  }

  public skipCinematic(): void {
    this.finishCinematic();
  }

  private finishCinematic(): void {
    this.clearCinematicExtras();
    this.onCinematicUpdate(this.cinematicKind, 0, null);
    if (this.cinematicKind === 'opening') {
      this.startStage('stage1');
    } else {
      this.setMode('chapter_complete');
    }
  }

  private clearCinematicExtras(): void {
    this.cinematicProps.visible = false;
    while (this.cinematicProps.children.length > 0) {
      this.cinematicProps.remove(this.cinematicProps.children[0]);
    }
    this.cinematicActors = [];
    // Clear leftover burst particles so prior scenes don't bleed into the next
    for (let i = 0; i < this.particlePool.length; i++) {
      this.particlePool[i].active = false;
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0.001);
      _dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, _dummy.matrix);
    }
    this.particleInst.instanceMatrix.needsUpdate = true;

    // Restore standard scene lighting
    this.scene.background = new THREE.Color(this.stageId === 'dungeon' ? 0x1b110d : 0x3b2d22);
    this.scene.fog = new THREE.FogExp2(
      this.stageId === 'dungeon' ? 0x1b110d : 0x5c4532,
      this.stageId === 'dungeon' ? 0.021 : 0.0135
    );
    this.keyLight.color.setHex(this.stageId === 'dungeon' ? 0xffa463 : 0xffcf87);
    this.keyLight.intensity = this.stageId === 'dungeon' ? 1.65 : 2.15;
    this.hemiLight.intensity = 0.96;
  }

  private applyCinematicScene(sc: CinematicSceneDef): void {
    this.clearCinematicExtras();
    this.cinematicProps.visible = true;
    this.enemies.forEach((e) => (e.rig.root.visible = false));

    // Position protagonist hero in expressive articulated posture
    this.heroRig.root.visible = true;
    this.heroRig.root.position.set(0, 0, 0.5);
    this.heroRig.root.rotation.y = Math.PI;
    this.heroRig.bodyPivot.position.y = 0;
    this.heroRig.bodyPivot.rotation.set(0, 0, 0);
    this.heroRig.torso.rotation.set(0, 0, 0);
    this.heroRig.rightArm.rotation.set(-0.25, 0, 0);
    this.heroRig.leftArm.rotation.set(-0.15, 0, 0);
    if (this.heroRig.rightForearm) this.heroRig.rightForearm.rotation.x = -0.45;
    if (this.heroRig.leftForearm) this.heroRig.leftForearm.rotation.x = -0.32;
    if (this.heroRig.leftShin) this.heroRig.leftShin.rotation.x = 0.12;
    if (this.heroRig.rightShin) this.heroRig.rightShin.rotation.x = 0.12;

    if (sc.mood === 'warm_estate') {
      this.scene.background = new THREE.Color(0x1f1924);
      this.scene.fog = new THREE.FogExp2(0x1f1924, 0.018);
      this.keyLight.color.setHex(0xffc988);
      this.keyLight.intensity = 2.0;
    } else if (sc.mood === 'training_tension') {
      this.scene.background = new THREE.Color(0x1b1a26);
      this.keyLight.color.setHex(0xffd6a5);
      const father = createMasterModel(this.tex.contactShadow, this.tex.clothBump);
      father.root.position.set(0.4, 0, -2.0);
      father.root.rotation.y = 0;
      father.rightArm.rotation.x = -0.8;
      this.cinematicProps.add(father.root);
      this.cinematicActors.push(father);
    } else if (sc.mood === 'refusal') {
      this.scene.background = new THREE.Color(0x141724);
      this.heroRig.root.rotation.y = 0.35; // turned away
      this.heroRig.head.rotation.y = -0.4;
      const father = createMasterModel(this.tex.contactShadow, this.tex.clothBump);
      father.root.position.set(-0.6, 0, -1.8);
      this.cinematicProps.add(father.root);
    } else if (sc.mood === 'crimson_invasion') {
      this.scene.background = new THREE.Color(0x280c12);
      this.scene.fog = new THREE.FogExp2(0x280c12, 0.028);
      this.keyLight.color.setHex(0xff4d3b);
      this.keyLight.intensity = 2.1;
      const elite = createDemonModel('elite', this.tex.contactShadow);
      elite.root.position.set(0, 0, -4.5);
      const st1 = createDemonModel('stalker', this.tex.contactShadow);
      st1.root.position.set(-2.4, 0, -3.4);
      const st2 = createDemonModel('stalker', this.tex.contactShadow);
      st2.root.position.set(2.4, 0, -3.4);
      this.cinematicProps.add(elite.root, st1.root, st2.root);
      this.spawnBurst(0, 2.2, -3.5, 0xff451a, 18);
    } else if (sc.mood === 'family_fall') {
      this.scene.background = new THREE.Color(0x1f0a0e);
      this.scene.fog = new THREE.FogExp2(0x1f0a0e, 0.032);
      this.keyLight.color.setHex(0xff5b33);
      this.heroRig.root.position.set(-1.6, 0, 1.2);
      this.heroRig.torso.rotation.x = 0.3;
      const boss = createDemonModel('boss', this.tex.contactShadow);
      boss.root.position.set(0.6, 0, -3.2);
      const father = createMasterModel(this.tex.contactShadow, this.tex.clothBump);
      father.root.position.set(-0.2, 0.15, -1.0);
      father.root.rotation.x = -Math.PI * 0.44;
      this.cinematicProps.add(boss.root, father.root);
      this.spawnBurst(0, 1.5, -1.5, 0xff5a1f, 20);
    } else if (sc.mood === 'dark_forest') {
      this.scene.background = new THREE.Color(0x160f0c);
      this.scene.fog = new THREE.FogExp2(0x160f0c, 0.036);
      this.keyLight.color.setHex(0xe5a86e);
      this.keyLight.intensity = 1.25;
      this.heroRig.root.position.set(0, 0, 1.0);
      this.heroRig.torso.rotation.x = 0.25;
      const cultist = createDemonModel('cultist', this.tex.contactShadow);
      cultist.root.position.set(-2.2, 0, -3.8);
      this.cinematicProps.add(cultist.root);
    } else if (sc.mood === 'cliff_moon') {
      this.scene.background = new THREE.Color(0x1d1410);
      this.scene.fog = new THREE.FogExp2(0x1d1410, 0.024);
      this.keyLight.color.setHex(0xffd093);
      this.keyLight.intensity = 1.65;
      this.heroRig.root.position.set(0, 0, -1.2);
      this.heroRig.torso.rotation.x = 0.35;
      this.heroRig.head.rotation.x = 0.25;
    } else if (sc.mood === 'master_oath') {
      this.scene.background = new THREE.Color(0x261a13);
      this.scene.fog = new THREE.FogExp2(0x261a13, 0.02);
      this.keyLight.color.setHex(0xffd79e);
      this.keyLight.intensity = 1.85;
      this.heroRig.root.position.set(-0.9, 0, 0.6);
      this.heroRig.root.rotation.y = 0.45;
      const master = createMasterModel(this.tex.contactShadow, this.tex.clothBump);
      master.root.position.set(0.8, 0, -1.4);
      master.root.rotation.y = -0.35;
      this.cinematicProps.add(master.root);
    }

    this.camera.position.set(...sc.cameraPos);
    this.camera.lookAt(...sc.cameraLook);
    this.camSmoothPos.copy(this.camera.position);
    this.camSmoothLook.set(...sc.cameraLook);
  }

  public startStage(stageId: StageId): void {
    this.clearCinematicExtras();
    this.stageId = stageId;
    this.buildStageEnvironment(stageId);
    applyHeroEquipmentToRig(this.heroRig, this.equippedGear, stageId);

    // Restore player vitals at stage start using effective gear stats
    const eff = this.getEffectiveStats();
    this.heroStats.hp = eff.maxHp;
    this.heroStats.mp = eff.maxMp;
    this.heroStats.stamina = eff.maxStamina;

    this.pState = 'idle';
    this.pStateTimer = 0;
    this.pComboStep = 0;
    this.pComboWindow = 0;
    this.pRapidStyleLabel = null;
    this.pSpecialCd = 0;
    this.pSwordArtCd = 0;
    this.pMagicArtCd = 0;
    this.hpPotions = INITIAL_HP_POTIONS;
    this.pPotionCd = 0;
    this.pBufferedAction = null;
    this.pBufferTimer = 0;
    this.pLightQueueCount = 0;
    this.pLastSwingStartMs = 0;
    this.activeBuff = null;
    this.auraGroup.visible = false;
    this.recentChestReward = null;
    this.chestRewardTimer = 0;
    this.vanguardChestSpawned = false;
    this.kills = 0;
    this.elapsedSeconds = 0;
    this.damageTaken = 0;
    this.sparringActive = false;

    if (stageId === 'dungeon') {
      this.px = 0;
      this.pz = 27.5;
      this.pyaw = Math.PI; // Facing -Z straight into the Dark Forest Entrance & Dungeon Gate
      this.camYaw = 0;
    } else {
      this.px = 0;
      this.pz = 8.5;
      this.pyaw = Math.PI; // Facing -Z toward Master Kenji and Dojo Pavilion
      this.camYaw = 0;
    }

    this.heroRig.root.visible = true;
    this.heroRig.root.position.set(this.px, 0, this.pz);
    this.heroRig.root.rotation.y = this.pyaw;

    this.camPitch = 0.21;
    this.camDist = 5.2;
    this.camSmoothPos.set(this.px + 0.48, 2.35, this.pz + 5.05);
    this.camSmoothLook.set(this.px + 0.48, 1.38, this.pz - 1.8);
    this.camera.position.copy(this.camSmoothPos);
    this.camera.lookAt(this.camSmoothLook);

    this.setupStageObjectivesAndEnemies(stageId);
    this.setBanner(`${STAGE_CONFIGS[stageId].title}`, 3.0);
    this.checkSkillAwakenings(stageId);
    this.setMode('playing');

    // Automatically begin sparring in training stages so combat is immediately alive
    if (stageId !== 'dungeon') {
      this.sparringActive = true;
    }
    this.renderer.render(this.scene, this.camera);
  }

  private buildStageEnvironment(stageId: StageId): void {
    // Clear existing world & active chests
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }
    this.enemies.forEach((e) => this.scene.remove(e.rig.root));
    this.enemies = [];
    this.chests.forEach((c) => this.scene.remove(c.rig.root));
    this.chests = [];
    this.projectiles.forEach((p) => {
      p.active = false;
      p.mesh.visible = false;
    });
    this.drops.forEach((d) => {
      d.active = false;
      d.mesh.visible = false;
    });

    if (stageId === 'dungeon') {
      this.world = createDungeonWorld(this.tex, this.isSoftwareGl);
      this.scene.background = new THREE.Color(0x261a14);
      this.scene.fog = new THREE.FogExp2(0x261a14, 0.017);
      this.keyLight.color.setHex(0xffac6c);
      this.keyLight.intensity = 1.85;
    } else {
      this.world = createCourtyardWorld(this.tex, this.unlockedStageIndex >= 3, this.isSoftwareGl);
      this.scene.background = new THREE.Color(0x3b2d22);
      this.scene.fog = new THREE.FogExp2(0x5c4532, 0.0135);
      this.keyLight.color.setHex(0xffcf87);
      this.keyLight.intensity = 2.15;
    }
    this.scene.add(this.world.group);
  }

  private setupStageObjectivesAndEnemies(stageId: StageId): void {
    const cfg = STAGE_CONFIGS[stageId];

    if (stageId === 'stage1') {
      this.objectives = [
        { id: 'move', label: 'Footwork (Move with WASD)', current: 0, target: 1, completed: false },
        { id: 'strike', label: 'Land 3 Sword Strikes (LMB / RMB)', current: 0, target: 3, completed: false },
        { id: 'block', label: 'Block or Parry Master Strike (Shift / F)', current: 0, target: 1, completed: false },
        { id: 'defeat_master', label: 'Defeat Master Kenji (Medium)', current: 0, target: 1, completed: false },
      ];
      this.spawnEnemy('master', 0, -2.5, cfg.masterHp, cfg.masterDamage, 4.1 * cfg.masterAggression);
    } else if (stageId === 'stage2') {
      this.objectives = [
        { id: 'combo', label: 'Land 3-Hit Light Combo (LMB x3)', current: 0, target: 1, completed: false },
        { id: 'dodge', label: 'Dodge Roll (Space)', current: 0, target: 1, completed: false },
        { id: 'special', label: 'Cast Elemental Skill [Q]', current: 0, target: 1, completed: false },
        { id: 'defeat_master', label: 'Defeat Master Kenji (Medium)', current: 0, target: 1, completed: false },
      ];
      this.spawnEnemy('master', 0, -2.5, cfg.masterHp, cfg.masterDamage, 4.7 * cfg.masterAggression);
    } else if (stageId === 'stage3') {
      this.objectives = [
        { id: 'defeat_master', label: 'Defeat Master Kenji in Full Duel (Hard)', current: 0, target: 1, completed: false },
      ];
      this.spawnEnemy('master', 0, -3.0, cfg.masterHp, cfg.masterDamage, 5.2 * cfg.masterAggression);
    } else {
      // First Demon Dungeon (Rebalanced for Medium difficulty)
      this.objectives = [
        { id: 'regulars', label: 'Purge Vanguard Demons', current: 0, target: 4, completed: false },
        { id: 'elite', label: 'Defeat Dread Ronin (Elite)', current: 0, target: 1, completed: false },
        { id: 'boss', label: 'Vanquish Kurogane (Boss)', current: 0, target: 1, completed: false },
      ];
      // Outer Hall Demons (3x HP pool to test rapid-slash styles, calmer attack cadence)
      this.spawnEnemy('stalker', -4.5, 11.0, 1020, 18, 5.4);
      this.spawnEnemy('stalker', 4.5, 8.0, 1020, 18, 5.4);
      this.spawnEnemy('cultist', 0, 3.0, 930, 20, 3.6);
      // Inner Hall Demons
      this.spawnEnemy('stalker', -4.2, -9.5, 1080, 20, 5.6);
      this.spawnEnemy('elite', 0, -11.5, 2220, 26, 4.3);
      // Boss Sanctum
      this.spawnEnemy('boss', 0, -25.0, 5250, 34, 4.0);
    }
  }

  private spawnEnemy(
    kind: EnemyKind,
    x: number,
    z: number,
    hp: number,
    damage: number,
    speed: number
  ): void {
    let rig: ArticulatedActorRig;
    let name = '';
    let subtitle = '';
    let portrait = ASSET_PATHS.masterPortrait as string;
    let radius = 0.72;
    let aggroRange = 18;
    let attackRange = 2.4;

    if (kind === 'master') {
      rig = createMasterModel(this.tex.contactShadow, this.tex.clothBump);
      name = 'Master Kenji';
      subtitle = `${STAGE_CONFIGS[this.stageId].difficulty} Sparring Trial`;
      portrait = ASSET_PATHS.masterPortrait;
      aggroRange = 40;
      attackRange = 2.45;
    } else {
      rig = createDemonModel(kind, this.tex.contactShadow);
      if (kind === 'stalker') {
        name = 'Ash Stalker';
        subtitle = 'Shadow Predator';
        portrait = ASSET_PATHS.stalkerPortrait;
        radius = 0.68;
        aggroRange = 14;
        attackRange = 2.15;
      } else if (kind === 'cultist') {
        name = 'Crimson Ash Fiend';
        subtitle = 'Cursed Sorcerer';
        portrait = ASSET_PATHS.cultistPortrait;
        radius = 0.7;
        aggroRange = 16;
        attackRange = 9.5;
      } else if (kind === 'elite') {
        name = 'Dread Ronin';
        subtitle = 'Elite Demon Executioner';
        portrait = ASSET_PATHS.elitePortrait;
        radius = 0.9;
        aggroRange = 14;
        attackRange = 2.8;
      } else {
        name = 'Kurogane';
        subtitle = 'Warden of the First Gate';
        portrait = ASSET_PATHS.bossPortrait;
        radius = 1.25;
        aggroRange = 18;
        attackRange = 3.5;
      }
    }

    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    this.enemies.push({
      id: `${kind}_${Math.random().toString(36).slice(2, 7)}`,
      kind,
      name,
      subtitle,
      portrait,
      rig,
      x,
      z,
      vx: 0,
      vz: 0,
      yaw: 0,
      radius,
      hp,
      maxHp: hp,
      damage,
      speed,
      aggroRange,
      attackRange,
      state: 'idle',
      stateTimer: 0,
      attackCooldown: kind === 'master' ? 1.45 : 1.15,
      attackPattern: 0,
      didHitThisSwing: false,
      hitFlashTimer: 0,
      deathTimer: 0,
      aggroed: kind === 'master',
    });
  }

  private setBanner(msg: string, duration = 2.4): void {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
  }

  private markObjective(id: string, increment = 1): void {
    const obj = this.objectives.find((o) => o.id === id);
    if (!obj || obj.completed) return;
    obj.current = Math.min(obj.target, obj.current + increment);
    if (obj.current >= obj.target) {
      obj.completed = true;
      if (id !== 'defeat_master' && id !== 'boss') {
        this.grantCombatXp(25);
        this.checkSkillAwakenings();
      }
    }
  }

  public togglePause(): void {
    if (this.mode === 'playing') {
      this.setMode('paused');
    } else if (this.mode === 'paused') {
      this.setMode('playing');
    }
  }

  public returnToTitle(): void {
    this.clearCinematicExtras();
    this.buildStageEnvironment('stage1');
    this.setMode('title');
  }

  public setMuted(mute: boolean): void {
    soundEngine.setMuted(mute);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    dom.addEventListener('contextmenu', this.handleContextMenu);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.mouseBlockHeld = false;
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.mouseBlockHeld = false;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.mode !== 'playing') return;
    if (e.button === 0) {
      this.queuePlayerAttack('light');
      if (!document.pointerLockElement && !this.isSoftwareGl) {
        try {
          this.renderer.domElement.requestPointerLock?.();
        } catch {
          // ignore
        }
      }
    } else if (e.button === 2) {
      this.queuePlayerAttack('heavy');
    } else if (e.button === 1) {
      this.mouseBlockHeld = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 1) {
      this.mouseBlockHeld = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.mode !== 'playing') {
      this.lastPointerX = null;
      this.lastPointerY = null;
      return;
    }
    let dx = 0;
    let dy = 0;
    if (document.pointerLockElement === this.renderer.domElement) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else {
      if (this.lastPointerX !== null && this.lastPointerY !== null) {
        dx = e.clientX - this.lastPointerX;
        dy = e.clientY - this.lastPointerY;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
    this.camYaw -= dx * 0.0042;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0032, 0.1, 0.88);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'Escape' || code === 'KeyP') {
      if (this.mode === 'playing' || this.mode === 'paused') {
        e.preventDefault();
        this.togglePause();
        return;
      }
    }

    if (this.mode !== 'playing') return;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    const wasDown = this.keys.has(code);
    this.keys.add(code);
    if (wasDown) return;

    if (code === 'Space') {
      this.queuePlayerAttack('dodge');
    } else if (code === 'KeyQ') {
      this.queuePlayerAttack('special');
    } else if (code === 'KeyR') {
      this.queuePlayerAttack('sword_art');
    } else if (code === 'KeyC') {
      this.queuePlayerAttack('magic_art');
    } else if (code === 'Tab') {
      this.cycleEquippedSkill();
    } else if (code === 'KeyJ') {
      this.queuePlayerAttack('light');
    } else if (code === 'KeyK') {
      this.queuePlayerAttack('heavy');
    } else if (code === 'KeyE') {
      this.handleInteract();
    } else if (code === 'KeyH') {
      this.useHpPotion();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleInteract(): void {
    // Check nearby drops to pull immediately
    this.drops.forEach((d) => {
      if (!d.active) return;
      const dist = Math.hypot(d.x - this.px, d.z - this.pz);
      if (dist < 4.5) {
        this.collectDrop(d);
      }
    });

    // Check Dungeon Torii Gate in Courtyard
    if (this.stageId !== 'dungeon' && this.world?.dungeonGatePos) {
      const dist = Math.hypot(
        this.px - this.world.dungeonGatePos.x,
        this.pz - this.world.dungeonGatePos.z
      );
      if (dist < 4.2) {
        if (this.unlockedStageIndex >= 3) {
          this.startStage('dungeon');
        } else {
          this.setBanner('Complete Trial III (Hard) to unseal the First Demon Gate.', 2.6);
        }
        return;
      }
    }

    // Talk to Master Kenji
    const master = this.enemies.find((e) => e.kind === 'master' && e.state !== 'dead');
    if (master && Math.hypot(master.x - this.px, master.z - this.pz) < 4.6) {
      this.sparringActive = true;
      this.setBanner('Master Kenji: “Show me your stance, Ren!”', 2.2);
      soundEngine.playScrollUnfurl();
    }
  }

  public useHpPotion(): void {
    if (this.mode !== 'playing' || this.pState === 'dead') return;
    if (this.hpPotions <= 0) {
      this.setBanner('No HP Potions left!', 1.5);
      return;
    }
    if (this.pPotionCd > 0) {
      return;
    }
    const eff = this.getEffectiveStats();
    if (this.heroStats.hp >= eff.maxHp) {
      this.setBanner('HP is already full!', 1.3);
      return;
    }
    this.hpPotions -= 1;
    this.heroStats.hp = eff.maxHp;
    this.pPotionCd = HP_POTION_COOLDOWN_SEC;
    soundEngine.playHeal();
    this.spawnBurst(this.px, 1.1, this.pz, 0x4ade80, 16);
    this.spawnBurst(this.px, 1.4, this.pz, 0xfb7185, 10);
    this.setBanner(`HP Potion Used — Full HP Restored! (${this.hpPotions} left)`, 1.9);
    this.emitHudSnapshot(true);
  }

  private queuePlayerAttack(
    action: 'light' | 'heavy' | 'dodge' | 'special' | 'sword_art' | 'magic_art'
  ): void {
    if (action === 'light') {
      this.pLightQueueCount = Math.min(4, this.pLightQueueCount + 1);
      this.pBufferedAction = 'light';
      this.pBufferTimer = 0.78;
      // Consume immediately when already idle/moving/blocking so UI & pose respond on first click
      this.tryConsumePlayerAction();
      return;
    }
    this.pLightQueueCount = 0;
    this.pBufferedAction = action;
    this.pBufferTimer = 0.42;
    this.tryConsumePlayerAction();
  }

  private tryConsumePlayerAction(): void {
    if ((!this.pBufferedAction || this.pBufferTimer <= 0) && this.pLightQueueCount <= 0) return;
    if (this.pState === 'dead' || this.pState === 'hurt') return;

    const targetAction =
      this.pBufferedAction && this.pBufferTimer > 0 ? this.pBufferedAction : 'light';

    const isArtOrDodge =
      targetAction === 'dodge' ||
      targetAction === 'sword_art' ||
      targetAction === 'magic_art';
    const swingElapsedMs = performance.now() - this.pLastSwingStartMs;
    const isLightCancel =
      targetAction === 'light' &&
      (this.pState.startsWith('light') || this.pState.startsWith('rapid_')) &&
      (this.pStateTimer <= 0.23 || swingElapsedMs >= 115);

    const canInterrupt =
      this.pState === 'idle' ||
      this.pState === 'move' ||
      this.pState === 'block' ||
      (this.pState === 'dodge' && this.pStateTimer <= 0.12 && targetAction !== 'dodge') ||
      isLightCancel ||
      ((this.pState.startsWith('light') || this.pState.startsWith('rapid_')) &&
        this.pStateTimer <= 0.21) ||
      (isArtOrDodge &&
        (this.pState === 'heavy' ||
          this.pState === 'special' ||
          this.pState === 'sword_art' ||
          this.pState === 'magic_art') &&
        this.pStateTimer <= 0.14);

    if (!canInterrupt) return;

    // Ensure ultra-fast rapid combo cancels still land the outgoing swing's damage
    if (
      (this.pState.startsWith('light') || this.pState.startsWith('rapid_')) &&
      !this.pDidHitThisSwing
    ) {
      this.pDidHitThisSwing = true;
      this.resolvePlayerMeleeHits(
        this.pState as
          | 'light1'
          | 'light2'
          | 'light3'
          | 'rapid_flurry'
          | 'rapid_crescent'
          | 'rapid_finisher'
      );
    }

    const action = targetAction;
    if (action === 'light') {
      this.pLightQueueCount = Math.max(0, this.pLightQueueCount - 1);
      if (this.pLightQueueCount > 0) {
        this.pBufferedAction = 'light';
        this.pBufferTimer = 0.78;
      } else {
        this.pBufferedAction = null;
        this.pBufferTimer = 0;
      }
    } else {
      this.pBufferedAction = null;
      this.pBufferTimer = 0;
    }

    if (action === 'dodge') {
      if (this.heroStats.stamina < 18) return;
      this.heroStats.stamina -= 18;
      this.pState = 'dodge';
      this.pStateTimer = 0.34;
      const moveDir = this.getDesiredMoveVector();
      const dashYaw = moveDir.len > 0.1 ? Math.atan2(moveDir.x, moveDir.z) : this.pyaw;
      this.pyaw = dashYaw;
      this.pvx = Math.sin(dashYaw) * 14.5;
      this.pvz = Math.cos(dashYaw) * 14.5;
      soundEngine.playDodge();
      this.spawnBurst(this.px, 0.25, this.pz, 0x94a3b8, 6);
      this.markObjective('dodge', 1);
      return;
    }

    if (action === 'special') {
      const def = SKILL_TREE_DEFINITIONS[this.equippedSkillId];
      if (this.pSpecialCd > 0) return;
      if (this.heroStats.mp < def.mpCost) {
        this.setBanner(`Not enough MP for ${def.name}!`, 1.5);
        return;
      }
      this.heroStats.mp -= def.mpCost;
      this.pSpecialCd = def.cooldown;
      soundEngine.playElementalCast(def.element);
      this.markObjective('special', 1);

      const elColor = this.getElementHexColor(def.element);

      if (def.branch === 'buff') {
        const dur = def.durationSec ?? 6.0;
        let shieldHp = 0;
        let speedMult = 1.0;
        let stamMult = 1.0;
        let dmgReduction = 0.35;
        let reflectDamage = 0;

        const effMaxHp = this.getEffectiveStats().maxHp;
        if (def.id === 'iron_lotus_ward') {
          dmgReduction = 0.55;
          this.heroStats.hp = Math.min(effMaxHp, this.heroStats.hp + 16);
        } else if (def.id === 'gale_step_aura') {
          dmgReduction = 0.35;
          speedMult = 1.35;
          stamMult = 1.5;
        } else if (def.id === 'aegis_of_oath') {
          dmgReduction = 0.35;
          speedMult = 1.1;
          stamMult = 1.2;
          shieldHp = 65;
          reflectDamage = 18;
          this.heroStats.hp = Math.min(effMaxHp, this.heroStats.hp + 28);
        }

        this.activeBuff = {
          skillId: def.id,
          name: def.name,
          element: def.element,
          remainingSec: dur,
          totalSec: dur,
          shieldHp,
          speedMult,
          stamMult,
          dmgReduction,
          reflectDamage,
        };
        this.auraOuterMat.color.setHex(elColor);
        this.auraInnerMat.color.setHex(def.id === 'aegis_of_oath' ? 0xfbbf24 : elColor);
        this.auraGroup.visible = true;
        this.spawnBurst(this.px, 1.0, this.pz, elColor, 20);
        this.setBanner(`${def.name} Active!`, 1.8);
        this.emitHudSnapshot(true);
        return;
      }

      // Sword or Projectile offensive ability
      this.pState = 'special';
      this.pStateTimer = def.id === 'solar_dragon_slash' ? 0.52 : def.branch === 'projectile' ? 0.36 : 0.44;
      this.pDidHitThisSwing = def.branch === 'projectile';
      this.aimTowardNearestOrCamera();

      if (this.heroRig.slashArc) {
        (this.heroRig.slashArc.material as THREE.MeshBasicMaterial).color.setHex(elColor);
      }

      const effAttack = this.getEffectiveStats().attack;
      if (def.branch === 'projectile') {
        const dmg = computeElementalSkillDamage(effAttack, def.id);
        if (def.id === 'frost_kunai') {
          [-0.22, 0, 0.22].forEach((offset) => {
            this.spawnPlayerProjectile({
              angleOffset: offset,
              speed: 19,
              radius: 0.55,
              damage: dmg,
              life: 1.35,
              colorHex: elColor,
              scale: [0.65, 0.26, 1.45],
              pierce: true,
              aoeRadius: 0,
              element: 'frost',
            });
          });
        } else if (def.id === 'tempest_bolt') {
          this.spawnPlayerProjectile({
            angleOffset: 0,
            speed: 21,
            radius: 1.45,
            damage: dmg,
            life: 1.4,
            colorHex: elColor,
            scale: [2.8, 0.4, 1.4],
            pierce: true,
            aoeRadius: 0,
            element: 'wind',
          });
        } else {
          // thunderclap_lance
          this.spawnPlayerProjectile({
            angleOffset: 0,
            speed: 24,
            radius: 0.75,
            damage: dmg,
            life: 1.5,
            colorHex: elColor,
            scale: [0.8, 0.42, 2.3],
            pierce: false,
            aoeRadius: 3.4,
            element: 'lightning',
          });
        }
        this.spawnBurst(this.px, 1.15, this.pz, elColor, 14);
        this.trauma = Math.min(1, this.trauma + 0.28);
        return;
      }

      // Sword elemental abilities (split wave + blade ratio so single cast cannot 1-shot bosses)
      if (def.id === 'azure_crescent' || def.id === 'solar_dragon_slash') {
        const projDmg = Math.round(
          computeElementalSkillDamage(effAttack, def.id) *
            (def.id === 'solar_dragon_slash' ? 0.58 : 0.65)
        );
        this.spawnPlayerProjectile({
          angleOffset: 0,
          speed: def.id === 'solar_dragon_slash' ? 19 : 16,
          radius: def.id === 'solar_dragon_slash' ? 1.65 : 1.25,
          damage: projDmg,
          life: def.id === 'solar_dragon_slash' ? 1.35 : 1.1,
          colorHex: elColor,
          scale: def.id === 'solar_dragon_slash' ? [3.2, 0.55, 1.7] : [2.4, 0.45, 1.3],
          pierce: def.id === 'solar_dragon_slash',
          aoeRadius: 0,
          element: def.element,
        });
      }

      this.spawnBurst(this.px, 1.1, this.pz, elColor, def.id === 'solar_dragon_slash' ? 26 : 18);
      this.trauma = Math.min(1, this.trauma + (def.id === 'solar_dragon_slash' ? 0.5 : 0.35));
      return;
    }

    if (action === 'sword_art') {
      const def = SKILL_TREE_DEFINITIONS.crimson_iaido;
      if (!this.unlockedSkills.includes('crimson_iaido')) {
        this.setBanner('Awaken Crimson Iaido Fang [R] in Trial II or Skill Tree!', 2.0);
        return;
      }
      if (this.pSwordArtCd > 0) return;
      if (this.heroStats.mp < def.mpCost) {
        this.setBanner(`Not enough MP for ${def.name}!`, 1.5);
        return;
      }
      this.heroStats.mp -= def.mpCost;
      this.pSwordArtCd = def.cooldown;
      this.pState = 'sword_art';
      this.pStateTimer = 0.44;
      this.pDidHitThisSwing = false;
      this.aimTowardNearestOrCamera();
      if (this.heroRig.slashArc) {
        (this.heroRig.slashArc.material as THREE.MeshBasicMaterial).color.setHex(0xf97316);
      }
      soundEngine.playSpecialSlash();
      this.spawnBurst(this.px, 1.15, this.pz, 0xf97316, 20);
      this.trauma = Math.min(1, this.trauma + 0.38);
      this.markObjective('special', 1);
      return;
    }

    if (action === 'magic_art') {
      const def = SKILL_TREE_DEFINITIONS.eclipse_judgement;
      if (!this.unlockedSkills.includes('eclipse_judgement')) {
        this.setBanner('Awaken Eclipse Void Burst [C] during Trial II or Skill Tree!', 2.0);
        return;
      }
      if (this.pMagicArtCd > 0) return;
      if (this.heroStats.mp < def.mpCost) {
        this.setBanner(`Not enough MP for ${def.name}!`, 1.5);
        return;
      }
      this.heroStats.mp -= def.mpCost;
      this.pMagicArtCd = def.cooldown;
      this.pState = 'magic_art';
      this.pStateTimer = 0.5;
      this.pDidHitThisSwing = false;
      this.aimTowardNearestOrCamera();
      if (this.heroRig.slashArc) {
        (this.heroRig.slashArc.material as THREE.MeshBasicMaterial).color.setHex(0xc084fc);
      }
      soundEngine.playElementalCast('spirit');
      const effAttack = this.getEffectiveStats().attack;
      const crescentDmg = Math.max(
        1,
        Math.round(computeElementalSkillDamage(effAttack, 'eclipse_judgement') * 0.42)
      );
      [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5].forEach((offset) => {
        this.spawnPlayerProjectile({
          angleOffset: offset,
          speed: 17,
          radius: 0.9,
          damage: crescentDmg,
          life: 1.25,
          colorHex: 0xc084fc,
          scale: [1.9, 0.35, 1.2],
          pierce: true,
          aoeRadius: 0,
          element: 'spirit',
        });
      });
      this.spawnBurst(this.px, 1.25, this.pz, 0xc084fc, 28);
      this.trauma = Math.min(1, this.trauma + 0.45);
      this.markObjective('special', 1);
      return;
    }

    if (action === 'heavy') {
      if (this.heroStats.stamina < 20) return;
      this.heroStats.stamina -= 20;
      this.pState = 'heavy';
      this.pStateTimer = 0.52;
      this.pDidHitThisSwing = false;
      this.aimTowardNearestOrCamera();
      if (this.heroRig.slashArc) {
        (this.heroRig.slashArc.material as THREE.MeshBasicMaterial).color.setHex(0x7dd3fc);
      }
      soundEngine.playSwordSwing(true);
      return;
    }

    if (action === 'light') {
      const isRapidStep = this.pComboWindow > 0 && this.pComboStep >= 3 && this.pComboStep < 6;
      const stamCost = isRapidStep ? 6 : 9;
      if (this.heroStats.stamina < stamCost) return;
      this.heroStats.stamina -= stamCost;

      if (this.pComboWindow > 0 && this.pComboStep < 6) {
        this.pComboStep += 1;
      } else {
        this.pComboStep = 1;
      }

      if (this.pComboStep <= 3) {
        this.pState = `light${this.pComboStep}` as 'light1' | 'light2' | 'light3';
        this.pStateTimer = 0.3;
        this.pComboWindow = 1.25;
        this.pRapidStyleLabel = null;
        if (this.heroRig.slashArc) {
          (this.heroRig.slashArc.material as THREE.MeshBasicMaterial).color.setHex(0x7dd3fc);
        }
        soundEngine.playSwordSwing(false);
        if (this.pComboStep === 3) {
          this.markObjective('combo', 1);
        }
      } else if (this.pComboStep === 4) {
        this.pState = 'rapid_flurry';
        this.pStateTimer = 0.28;
        this.pComboWindow = 1.25;
        this.pRapidStyleLabel = 'Twin-Fang Cross';
        if (this.heroRig.slashArc) {
          (this.heroRig.slashArc.material as THREE.MeshBasicMaterial).color.setHex(0xfb923c);
        }
        soundEngine.playSwordSwing(false);
        this.spawnBurst(this.px, 1.15, this.pz, 0xfb923c, 9);
      } else if (this.pComboStep === 5) {
        this.pState = 'rapid_crescent';
        this.pStateTimer = 0.32;
        this.pComboWindow = 1.25;
        this.pRapidStyleLabel = 'Tempest Crescent';
        if (this.heroRig.slashArc) {
          (this.heroRig.slashArc.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
        }
        soundEngine.playSpecialSlash();
        this.spawnBurst(this.px, 1.15, this.pz, 0x38bdf8, 14);
      } else {
        this.pState = 'rapid_finisher';
        this.pStateTimer = 0.42;
        this.pComboWindow = 0.85;
        this.pRapidStyleLabel = 'Heaven-Splitter';
        if (this.heroRig.slashArc) {
          (this.heroRig.slashArc.material as THREE.MeshBasicMaterial).color.setHex(0xfef08a);
        }
        soundEngine.playSpecialSlash();
        this.spawnBurst(this.px, 1.25, this.pz, 0xf97316, 20);
        this.trauma = Math.min(1, this.trauma + 0.32);
      }

      this.pLastSwingStartMs = performance.now();
      this.pDidHitThisSwing = false;
      this.aimTowardNearestOrCamera();
      this.emitHudSnapshot(true);
    }
  }

  private aimTowardNearestOrCamera(): void {
    // Soft target-assist toward nearest enemy within 4.5m, else camera forward
    let bestEnemy: EnemyEntity | null = null;
    let bestDist = 4.6;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        bestEnemy = e;
      }
    }
    if (bestEnemy) {
      this.pyaw = Math.atan2(bestEnemy.x - this.px, bestEnemy.z - this.pz);
    } else {
      this.pyaw = this.camYaw + Math.PI;
    }
  }

  private spawnPlayerProjectile(opts: {
    angleOffset: number;
    speed: number;
    radius: number;
    damage: number;
    life: number;
    colorHex: number;
    scale: [number, number, number];
    pierce: boolean;
    aoeRadius: number;
    element: SkillElement;
  }): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    const yaw = this.pyaw + opts.angleOffset;
    slot.active = true;
    slot.fromPlayer = true;
    slot.x = this.px + Math.sin(yaw) * 1.1;
    slot.y = 1.15;
    slot.z = this.pz + Math.cos(yaw) * 1.1;
    slot.vx = Math.sin(yaw) * opts.speed;
    slot.vz = Math.cos(yaw) * opts.speed;
    slot.radius = opts.radius;
    slot.damage = opts.damage;
    slot.life = opts.life;
    slot.pierce = opts.pierce;
    slot.hitIds.clear();
    slot.aoeRadius = opts.aoeRadius;
    slot.element = opts.element;
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(opts.colorHex);
    slot.mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
    slot.mesh.rotation.y = yaw;
    slot.mesh.position.set(slot.x, slot.y, slot.z);
    slot.mesh.visible = true;
  }

  private spawnDemonFireball(from: EnemyEntity, angleOffset = 0, speed = 10.5): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    const baseAngle = Math.atan2(this.px - from.x, this.pz - from.z) + angleOffset;
    slot.active = true;
    slot.fromPlayer = false;
    slot.x = from.x + Math.sin(baseAngle) * (from.radius + 0.5);
    slot.y = 1.2;
    slot.z = from.z + Math.cos(baseAngle) * (from.radius + 0.5);
    slot.vx = Math.sin(baseAngle) * speed;
    slot.vz = Math.cos(baseAngle) * speed;
    slot.radius = 0.55;
    slot.damage = from.damage;
    slot.life = 2.6;
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(from.kind === 'boss' ? 0xef4444 : 0xff5a1f);
    slot.mesh.scale.setScalar(from.kind === 'boss' ? 1.4 : 1.0);
    slot.mesh.position.set(slot.x, slot.y, slot.z);
    slot.mesh.visible = true;
  }

  private spawnDrop(kind: 'hp' | 'mp' | 'xp', x: number, z: number, value: number): void {
    const slot = this.drops.find((d) => !d.active);
    if (!slot) return;
    slot.active = true;
    slot.kind = kind;
    slot.x = x;
    slot.z = z;
    slot.value = value;
    const color = kind === 'hp' ? 0xef4444 : kind === 'mp' ? 0x38bdf8 : 0xfbbf24;
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    slot.mesh.position.set(x, 0.6, z);
    slot.mesh.visible = true;
  }

  private collectDrop(d: DropOrb): void {
    d.active = false;
    d.mesh.visible = false;
    soundEngine.playPickup();
    const eff = this.getEffectiveStats();
    if (d.kind === 'hp') {
      this.heroStats.hp = Math.min(eff.maxHp, this.heroStats.hp + d.value);
    } else if (d.kind === 'mp') {
      this.heroStats.mp = Math.min(eff.maxMp, this.heroStats.mp + d.value);
    } else {
      this.grantCombatXp(d.value);
    }
    this.spawnBurst(this.px, 1.0, this.pz, d.kind === 'hp' ? 0xef4444 : d.kind === 'mp' ? 0x38bdf8 : 0xfbbf24, 8);
  }

  private spawnBurst(x: number, y: number, z: number, hexColor: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particlePool[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particlePool.length;
      const theta = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 5.2;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(theta) * spd;
      slot.vy = 1.6 + Math.random() * 3.8;
      slot.vz = Math.sin(theta) * spd;
      slot.maxLife = 0.32 + Math.random() * 0.25;
      slot.life = slot.maxLife;
      slot.size = 0.7 + Math.random() * 0.8;
      slot.color.setHex(hexColor);
    }
  }

  private getDesiredMoveVector(): { x: number; z: number; len: number } {
    let f = -this.analogMoveY;
    let r = this.analogMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.virtualForward) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.virtualBackward) f -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.virtualRight) r += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.virtualLeft) r -= 1;

    const rawMag = Math.hypot(f, r);
    if (rawMag < 0.08) return { x: 0, z: 0, len: 0 };

    const clampMag = Math.min(1, rawMag);
    const nf = f / rawMag;
    const nr = r / rawMag;

    // Camera forward projected onto XZ plane
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    const mx = (fwdX * nf + rightX * nr) * clampMag;
    const mz = (fwdZ * nf + rightZ * nr) * clampMag;
    return { x: mx, z: mz, len: clampMag };
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 16);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, this.isSoftwareGl ? 0.14 : 0.05);

    this.updateVisualFX(dt);

    if (this.mode === 'title') {
      // Live world camera sweep framing the sunlit gatehouse, watchtowers, dummies & courtyard
      const angle = 0.28 + Math.sin(now * 0.0003) * 0.38;
      this.camera.position.set(Math.sin(angle) * 12.8, 3.65, Math.cos(angle) * 12.4);
      this.camera.lookAt(0, 2.35, -5.2);
    } else if (this.mode === 'cinematic') {
      // Gentle cinematic breath & particle drift
      const sc = (this.cinematicKind === 'opening' ? OPENING_CINEMATIC_SCENES : FINALE_CINEMATIC_SCENES)[
        this.cinematicSceneIdx
      ];
      if (sc) {
        const drift = Math.sin(now * 0.0008) * 0.25;
        this.camera.position.set(sc.cameraPos[0] + drift, sc.cameraPos[1], sc.cameraPos[2]);
        this.camera.lookAt(...sc.cameraLook);
      }
    } else if (this.mode === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updatePlayingSimulation(dt);
      }
      this.updateThirdPersonCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateVisualFX(dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }
    if (this.chestRewardTimer > 0) {
      this.chestRewardTimer -= dt;
      if (this.chestRewardTimer <= 0) this.recentChestReward = null;
    }

    // Flicker lantern/torch flames & drift ambient Elden-style golden/ember motes
    if (this.world) {
      const nowMs = performance.now();
      const t = nowMs * 0.008;
      this.world.torchFlames.forEach((f, idx) => {
        const s = 0.88 + Math.sin(t + idx * 1.3) * 0.16;
        f.scale.set(s, 1.0 + Math.cos(t * 1.2 + idx) * 0.2, s);
      });

      if (this.world.ambientMotes) {
        const { mesh, seeds } = this.world.ambientMotes;
        const sec = nowMs * 0.001;
        const count = mesh.count;
        for (let i = 0; i < count; i++) {
          const bx = seeds[i * 4];
          const by = seeds[i * 4 + 1];
          const bz = seeds[i * 4 + 2];
          const ph = seeds[i * 4 + 3];
          _dummy.position.set(
            bx + Math.sin(sec * 0.45 + ph) * 0.7,
            by + ((sec * 0.32 + ph) % 4.4),
            bz + Math.cos(sec * 0.38 + ph * 1.3) * 0.7
          );
          _dummy.rotation.set(sec + ph, sec * 0.7, 0);
          const s = 0.65 + Math.sin(sec * 1.6 + ph) * 0.35;
          _dummy.scale.setScalar(s);
          _dummy.updateMatrix();
          mesh.setMatrixAt(i, _dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Update particle ring buffer
    let dirty = false;
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        this.particleInst.setMatrixAt(i, _dummy.matrix);
      } else {
        p.vy -= 9.5 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.05, p.y + p.vy * dt);
        p.z += p.vz * dt;
        const frac = p.life / p.maxLife;
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.life * 6, p.life * 4, 0);
        _dummy.scale.setScalar(p.size * frac);
        _dummy.updateMatrix();
        this.particleInst.setMatrixAt(i, _dummy.matrix);
        this.particleInst.setColorAt(i, p.color);
      }
    }
    if (dirty) {
      this.particleInst.instanceMatrix.needsUpdate = true;
      if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
    }
  }

  private updatePlayingSimulation(dt: number): void {
    this.elapsedSeconds += dt;
    this.pSpecialCd = Math.max(0, this.pSpecialCd - dt);
    this.pSwordArtCd = Math.max(0, this.pSwordArtCd - dt);
    this.pMagicArtCd = Math.max(0, this.pMagicArtCd - dt);
    this.pPotionCd = Math.max(0, this.pPotionCd - dt);
    this.pComboWindow = Math.max(0, this.pComboWindow - dt);
    this.pBufferTimer = Math.max(0, this.pBufferTimer - dt);

    // Optional camera rotation via clickable HUD buttons
    if (this.virtualTurnLeft) this.camYaw += 2.2 * dt;
    if (this.virtualTurnRight) this.camYaw -= 2.2 * dt;

    // Active elemental buff duration & aura animation
    if (this.activeBuff) {
      this.activeBuff.remainingSec -= dt;
      this.auraGroup.rotation.y += dt * 2.4;
      const pulse = 0.94 + Math.sin(this.elapsedSeconds * 5.2) * 0.08;
      this.auraGroup.scale.set(pulse, 1, pulse);
      if (this.activeBuff.remainingSec <= 0) {
        this.activeBuff = null;
        this.auraGroup.visible = false;
      }
    }

    // Passive stamina & MP recovery scaled by gear & buffs
    const blockingInput =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has('KeyF') ||
      this.mouseBlockHeld ||
      this.virtualBlockHeld;

    const gearBonuses = computeGearBonuses(this.equippedGear);
    const eff = this.getEffectiveStats();
    const stamMult = this.activeBuff?.stamMult ?? 1.0;
    const speedMult = (this.activeBuff?.speedMult ?? 1.0) * gearBonuses.moveSpeedMult;

    if (
      this.pState !== 'dodge' &&
      !this.pState.startsWith('light') &&
      !this.pState.startsWith('rapid_') &&
      this.pState !== 'heavy'
    ) {
      const stamRate = (blockingInput ? 8 : 24) * stamMult;
      this.heroStats.stamina = Math.min(eff.maxStamina, this.heroStats.stamina + stamRate * dt);
    }
    this.heroStats.mp = Math.min(eff.maxMp, this.heroStats.mp + 3.2 * dt);

    if (this.pComboWindow <= 0 && (this.pState === 'idle' || this.pState === 'move')) {
      this.pComboStep = 0;
      this.pRapidStyleLabel = null;
    }

    this.tryConsumePlayerAction();

    // Update player action state & movement
    const moveVec = this.getDesiredMoveVector();
    if (moveVec.len > 0) {
      this.markObjective('move', 1);
    }

    if (this.pState === 'idle' || this.pState === 'move' || this.pState === 'block') {
      if (blockingInput) {
        if (this.pState !== 'block') this.pBlockAge = 0;
        this.pBlockAge += dt;
        this.pState = 'block';
        const spd = 2.6 * speedMult;
        this.pvx = moveVec.x * spd;
        this.pvz = moveVec.z * spd;
        this.pyaw = angleLerp(this.pyaw, this.camYaw + Math.PI, 1 - Math.exp(-12 * dt));
      } else {
        this.pBlockAge = 0;
        if (moveVec.len > 0.05) {
          this.pState = 'move';
          const spd = 6.8 * speedMult;
          this.pvx = moveVec.x * spd;
          this.pvz = moveVec.z * spd;
          const targetYaw = Math.atan2(moveVec.x, moveVec.z);
          this.pyaw = angleLerp(this.pyaw, targetYaw, 1 - Math.exp(-14 * dt));
          this.pWalkCycle += spd * moveVec.len * dt * 1.65;
        } else {
          this.pState = 'idle';
          this.pvx *= Math.exp(-16 * dt);
          this.pvz *= Math.exp(-16 * dt);
        }
      }
    } else if (this.pState === 'dodge') {
      this.pStateTimer -= dt;
      this.pvx *= Math.exp(-3.5 * dt);
      this.pvz *= Math.exp(-3.5 * dt);
      if (this.pStateTimer <= 0) this.pState = 'idle';
    } else if (this.pState === 'hurt') {
      this.pStateTimer -= dt;
      this.pvx *= Math.exp(-9 * dt);
      this.pvz *= Math.exp(-9 * dt);
      if (this.pStateTimer <= 0) this.pState = 'idle';
    } else if (
      this.pState.startsWith('light') ||
      this.pState.startsWith('rapid_') ||
      this.pState === 'heavy' ||
      this.pState === 'special' ||
      this.pState === 'sword_art' ||
      this.pState === 'magic_art'
    ) {
      this.pStateTimer -= dt;
      const lungeSpeed =
        this.pState === 'sword_art'
          ? 8.2
          : this.pState === 'rapid_finisher'
            ? 7.4
            : this.pState === 'rapid_flurry'
              ? 6.2
              : this.pState === 'rapid_crescent'
                ? 4.6
                : this.pState === 'heavy'
                  ? 4.2
                  : this.pState === 'magic_art'
                    ? 2.2
                    : 3.2;
      const fwdLunge = this.pStateTimer > 0.14 ? lungeSpeed : 0;
      this.pvx = Math.sin(this.pyaw) * fwdLunge;
      this.pvz = Math.cos(this.pyaw) * fwdLunge;

      // Active hit detection window
      const activeWin =
        this.pState === 'heavy'
          ? this.pStateTimer <= 0.28 && this.pStateTimer >= 0.12
          : this.pState === 'rapid_finisher'
            ? this.pStateTimer <= 0.28 && this.pStateTimer >= 0.1
            : this.pState === 'rapid_crescent'
              ? this.pStateTimer <= 0.24 && this.pStateTimer >= 0.08
              : this.pState === 'rapid_flurry'
                ? this.pStateTimer <= 0.2 && this.pStateTimer >= 0.06
                : this.pState === 'special' || this.pState === 'sword_art'
                  ? this.pStateTimer <= 0.34 && this.pStateTimer >= 0.14
                  : this.pState === 'magic_art'
                    ? this.pStateTimer <= 0.38 && this.pStateTimer >= 0.16
                    : this.pStateTimer <= 0.22 && this.pStateTimer >= 0.08;

      if (activeWin && !this.pDidHitThisSwing) {
        this.pDidHitThisSwing = true;
        this.resolvePlayerMeleeHits(
          this.pState as
            | 'light1'
            | 'light2'
            | 'light3'
            | 'rapid_flurry'
            | 'rapid_crescent'
            | 'rapid_finisher'
            | 'heavy'
            | 'special'
            | 'sword_art'
            | 'magic_art'
        );
      }

      if (this.pStateTimer <= 0) {
        this.pState = 'idle';
      }
    }

    // Integrate & resolve world obstacle collisions
    this.px += this.pvx * dt;
    this.pz += this.pvz * dt;
    if (this.world) {
      const resolved = resolveCircleObstacles(this.px, this.pz, 0.65, this.world.obstacles, this.world.bounds);
      this.px = resolved.x;
      this.pz = resolved.z;
    }

    // Hero hit flash decay & animation pose
    if (this.pHitFlashTimer > 0) {
      this.pHitFlashTimer -= dt;
      if (this.pHitFlashTimer <= 0) {
        this.setRigFlash(this.heroRig, false);
      }
    }
    this.animateRig(
      this.heroRig,
      this.pState,
      this.pStateTimer,
      this.pWalkCycle,
      this.px,
      this.pz,
      this.pyaw,
      dt
    );

    // Update enemies, projectiles, drops, and auto-opening treasure chests
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateDrops(dt);
    this.updateChests(dt);

    // HUD snapshot push (~24 Hz so overhead HP nameplate tracks Ren smoothly)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.04) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot(false);
    }
  }

  private resolvePlayerMeleeHits(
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
      | 'magic_art'
  ): void {
    const specialDef = attackType === 'special' ? SKILL_TREE_DEFINITIONS[this.equippedSkillId] : null;
    const range =
      attackType === 'magic_art'
        ? 4.8
        : attackType === 'sword_art'
          ? 4.5
          : attackType === 'rapid_finisher'
            ? 3.75
            : attackType === 'rapid_crescent'
              ? 3.55
              : attackType === 'rapid_flurry'
                ? 3.15
                : specialDef?.id === 'inferno_whirlwind'
                  ? 4.4
                  : specialDef?.id === 'solar_dragon_slash'
                    ? 4.6
                    : specialDef?.id === 'flame_draw'
                      ? 3.8
                      : attackType === 'special'
                        ? 4.2
                        : attackType === 'heavy'
                          ? 3.1
                          : 2.75;
    const halfAngle =
      attackType === 'magic_art' ||
      attackType === 'rapid_crescent' ||
      specialDef?.id === 'inferno_whirlwind'
        ? Math.PI * 0.85
        : attackType === 'special' || attackType === 'sword_art' || attackType === 'rapid_finisher'
          ? Math.PI * 0.65
          : Math.PI * 0.48;
    const isHeavy =
      attackType === 'heavy' ||
      attackType === 'special' ||
      attackType === 'sword_art' ||
      attackType === 'magic_art' ||
      attackType === 'rapid_crescent' ||
      attackType === 'rapid_finisher' ||
      attackType === 'light3';
    const effAttack = this.getEffectiveStats().attack;

    for (const enemy of this.enemies) {
      if (enemy.state === 'dead') continue;
      const hit = isPointInAttackArc({
        attackerX: this.px,
        attackerZ: this.pz,
        attackerYaw: this.pyaw,
        targetX: enemy.x,
        targetZ: enemy.z,
        targetRadius: enemy.radius,
        range,
        halfAngleRad: halfAngle,
      });
      if (!hit) continue;

      const enemyBlocking = enemy.state === 'block' && !isHeavy;
      let dmg = 0;
      if (attackType === 'sword_art') {
        dmg = computePlayerAttackDamage({
          baseAttack: effAttack,
          attackType: 'sword_art',
          targetBlocking: enemyBlocking,
        });
      } else if (attackType === 'magic_art') {
        dmg = Math.max(
          1,
          Math.round(computeElementalSkillDamage(effAttack, 'eclipse_judgement') * 0.62)
        );
      } else if (attackType === 'special' && specialDef) {
        const hasWave =
          specialDef.id === 'azure_crescent' || specialDef.id === 'solar_dragon_slash';
        dmg = Math.max(
          1,
          Math.round(
            computeElementalSkillDamage(effAttack, specialDef.id) * (hasWave ? 0.38 : 1.0)
          )
        );
      } else {
        dmg = computePlayerAttackDamage({
          baseAttack: effAttack,
          attackType,
          targetBlocking: enemyBlocking,
        });
      }

      this.damageEnemy(enemy, dmg, isHeavy, enemyBlocking);
      if (attackType === 'special' || attackType === 'sword_art' || attackType === 'magic_art') {
        this.markObjective('special', 1);
      } else {
        this.markObjective('strike', 1);
      }
    }
  }

  private damageEnemy(enemy: EnemyEntity, dmg: number, isHeavy: boolean, wasBlocked: boolean): void {
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.aggroed = true;
    enemy.hitFlashTimer = 0.06;
    this.setRigFlash(enemy.rig, true);

    if (wasBlocked) {
      soundEngine.playParry(false);
      this.spawnBurst(enemy.x, 1.3, enemy.z, 0xfef3c7, 7);
    } else {
      soundEngine.playHitImpact(isHeavy);
      this.spawnBurst(enemy.x, 1.2, enemy.z, enemy.kind === 'master' ? 0xfbbf24 : 0xef4444, isHeavy ? 14 : 7);
      // Knockback impulse
      const dx = enemy.x - this.px;
      const dz = enemy.z - this.pz;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      const kb = isHeavy ? 5.5 : 2.8;
      enemy.vx += (dx / len) * kb;
      enemy.vz += (dz / len) * kb;

      if (isHeavy) {
        this.hitstopTimer = 0.045;
        this.trauma = Math.min(1, this.trauma + 0.32);
      }
    }

    if (enemy.hp <= 0) {
      this.handleEnemyDeath(enemy);
    } else if (isHeavy && enemy.kind !== 'boss' && enemy.state !== 'windup') {
      enemy.state = 'hurt';
      enemy.stateTimer = 0.24;
    }
  }

  private handleEnemyDeath(enemy: EnemyEntity): void {
    enemy.state = 'dead';
    enemy.deathTimer = 0.55;
    this.kills += 1;
    soundEngine.playHitImpact(true);
    this.hitstopTimer = 0.065;
    this.trauma = Math.min(1, this.trauma + 0.45);
    this.spawnBurst(enemy.x, 1.2, enemy.z, 0xff4d2e, 22);

    if (enemy.kind === 'master') {
      this.markObjective('defeat_master', 1);
      this.handleStageVictory();
      return;
    }

    // Dungeon drops + immediate combat XP reward
    this.grantCombatXp(enemy.kind === 'elite' ? 40 : enemy.kind === 'boss' ? 80 : 20);
    this.spawnDrop('xp', enemy.x - 0.4, enemy.z, enemy.kind === 'elite' ? 55 : 25);
    this.spawnDrop('hp', enemy.x + 0.4, enemy.z, enemy.kind === 'elite' ? 40 : 25);
    if (enemy.kind === 'cultist' || enemy.kind === 'elite') {
      this.spawnDrop('mp', enemy.x, enemy.z + 0.4, 24);
    }

    if (enemy.kind === 'stalker' || enemy.kind === 'cultist') {
      this.markObjective('regulars', 1);
      const regularsObj = this.objectives.find((o) => o.id === 'regulars');
      if (regularsObj?.completed && !this.vanguardChestSpawned) {
        this.vanguardChestSpawned = true;
        this.spawnTreasureChest('vanguard', enemy.x, enemy.z);
      }
    } else if (enemy.kind === 'elite') {
      this.markObjective('elite', 1);
      this.spawnTreasureChest('elite', enemy.x, enemy.z);
    } else if (enemy.kind === 'boss') {
      this.markObjective('boss', 1);
      this.handleDungeonBossDefeated();
    }
  }

  private spawnTreasureChest(
    sourceKind: 'vanguard' | 'elite' | 'boss' | 'trial',
    rawX: number,
    rawZ: number
  ): void {
    let x = rawX;
    let z = rawZ;
    if (this.world) {
      const safe = resolveCircleObstacles(x, z, 0.9, this.world.obstacles, this.world.bounds);
      x = safe.x;
      z = safe.z;
    }
    const rig = createTreasureChestModel(this.tex.contactShadow);
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = Math.atan2(this.px - x, this.pz - z);
    this.scene.add(rig.root);

    this.chests.push({
      id: `chest_${Math.random().toString(36).slice(2, 7)}`,
      rig,
      x,
      z,
      sourceKind,
      opened: false,
      openAnim: 0,
      autoOpenTimer: 0.72,
      lifetimeAfterOpen: 6.5,
    });
    this.setBanner('Demon Cleared! A Treasure Chest materialized!', 2.2);
  }

  private openTreasureChest(chest: TreasureChestEntity): void {
    chest.opened = true;
    chest.rig.coreGem.visible = true;
    const reward = pickTreasureChestReward(chest.sourceKind, this.unlockedGear);
    this.applyChestReward(reward);
    this.spawnBurst(chest.x, 0.95, chest.z, 0xfbbf24, 28);
    soundEngine.playPickup();
  }

  private applyChestReward(reward: ChestReward): void {
    this.grantCombatXp(reward.xpGain);
    if (reward.gearItem) {
      if (!this.unlockedGear.includes(reward.gearItem.id)) {
        this.unlockedGear = [...this.unlockedGear, reward.gearItem.id];
      }
      // Auto-equip newly unlocked Hat/Coat/Charm so Ren visibly upgrades in battle
      if (reward.gearItem.slot === 'hat') {
        this.equippedGear = { ...this.equippedGear, hat: reward.gearItem.id };
      } else if (reward.gearItem.slot === 'coat') {
        this.equippedGear = { ...this.equippedGear, coat: reward.gearItem.id };
      } else {
        this.equippedGear = { ...this.equippedGear, charm: reward.gearItem.id };
      }
      applyHeroEquipmentToRig(this.heroRig, this.equippedGear, this.stageId);
      const eff = this.getEffectiveStats();
      this.heroStats.hp = Math.min(eff.maxHp, this.heroStats.hp + Math.max(12, reward.gearItem.maxHpBonus));
      this.heroStats.mp = Math.min(eff.maxMp, this.heroStats.mp + Math.max(8, reward.gearItem.maxMpBonus));
      this.heroStats.stamina = eff.maxStamina;
    }
    this.recentChestReward = reward;
    this.chestRewardTimer = 6.2;
    this.setBanner(
      reward.gearItem
        ? `Chest Opened: +${reward.xpGain} XP & ${reward.gearItem.name}!`
        : `Chest Opened: +${reward.xpGain} Skill XP!`,
      2.6
    );
    this.saveProgress();
    this.emitHudSnapshot(true);
  }

  private updateChests(dt: number): void {
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      if (!c.opened) {
        c.autoOpenTimer -= dt;
        const dist = Math.hypot(this.px - c.x, this.pz - c.z);
        if (dist < 2.8 || c.autoOpenTimer <= 0) {
          this.openTreasureChest(c);
        }
      } else {
        c.openAnim = Math.min(1, c.openAnim + dt * 2.6);
        c.rig.lidPivot.rotation.x = -c.openAnim * 1.78;
        const beamMat = c.rig.glowBeam.material as THREE.MeshBasicMaterial;
        beamMat.opacity = Math.max(0, Math.sin(c.openAnim * Math.PI) * 0.52);
        c.rig.coreGem.rotation.y += dt * 3.4;
        c.rig.coreGem.position.y = 0.72 + Math.sin(this.elapsedSeconds * 4.5) * 0.1;

        c.lifetimeAfterOpen -= dt;
        if (c.lifetimeAfterOpen < 0.8) {
          c.rig.root.scale.setScalar(Math.max(0.01, c.lifetimeAfterOpen / 0.8));
        }
        if (c.lifetimeAfterOpen <= 0) {
          this.scene.remove(c.rig.root);
          this.chests.splice(i, 1);
        }
      }
    }
  }

  private handleStageVictory(): void {
    const cfg = STAGE_CONFIGS[this.stageId];
    if (!this.completedStages.includes(this.stageId)) {
      this.completedStages = [...this.completedStages, this.stageId];
    }
    this.unlockedStageIndex = computeUnlockAfterVictory(this.stageId, this.unlockedStageIndex);
    this.heroStats = applyHeroXpAndStageBonus(this.heroStats, cfg.rewardXp, this.stageId);
    const chestReward = pickTreasureChestReward('trial', this.unlockedGear);
    this.applyChestReward(chestReward);
    soundEngine.playVictory();
    this.setMode('victory');
  }

  private handleDungeonBossDefeated(): void {
    if (!this.completedStages.includes('dungeon')) {
      this.completedStages = [...this.completedStages, 'dungeon'];
    }
    this.heroStats = applyHeroXpAndStageBonus(this.heroStats, STAGE_CONFIGS.dungeon.rewardXp, 'dungeon');
    const chestReward = pickTreasureChestReward('boss', this.unlockedGear);
    this.applyChestReward(chestReward);
    soundEngine.playVictory();
    // Play post-boss finale cinematic with Master Kenji & Four Demon Territories
    this.cinematicKind = 'finale';
    this.cinematicSceneIdx = 0;
    this.setMode('cinematic');
    this.applyCinematicScene(FINALE_CINEMATIC_SCENES[0]);
    soundEngine.playScrollUnfurl();
    this.onCinematicUpdate('finale', 0, FINALE_CINEMATIC_SCENES[0]);
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        if (e.hitFlashTimer <= 0) this.setRigFlash(e.rig, false);
      }

      if (e.state === 'dead') {
        e.deathTimer = Math.max(0, e.deathTimer - dt);
        e.rig.root.rotation.x = THREE.MathUtils.lerp(e.rig.root.rotation.x, -Math.PI * 0.46, 1 - Math.exp(-8 * dt));
        e.rig.root.position.y = THREE.MathUtils.lerp(e.rig.root.position.y, -0.3, 1 - Math.exp(-5 * dt));
        if (e.deathTimer <= 0) e.rig.root.visible = false;
        continue;
      }

      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.max(0.01, Math.hypot(dx, dz));
      const targetYaw = Math.atan2(dx, dz);

      if (!e.aggroed && dist <= e.aggroRange) {
        e.aggroed = true;
        if (e.kind === 'boss') {
          this.setBanner('Kurogane, Warden of the First Gate awakens!', 2.6);
          soundEngine.playDemonTelegraph(true);
        }
      }

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (!e.aggroed || (e.kind === 'master' && !this.sparringActive)) {
        e.yaw = angleLerp(e.yaw, targetYaw, 1 - Math.exp(-5 * dt));
        this.animateRig(e.rig, 'idle', 0, 0, e.x, e.z, e.yaw, dt);
        continue;
      }

      if (e.state === 'hurt') {
        e.stateTimer -= dt;
        e.vx *= Math.exp(-10 * dt);
        e.vz *= Math.exp(-10 * dt);
        if (e.stateTimer <= 0) e.state = 'idle';
      } else if (e.state === 'block') {
        e.stateTimer -= dt;
        e.yaw = angleLerp(e.yaw, targetYaw, 1 - Math.exp(-10 * dt));
        e.vx *= Math.exp(-10 * dt);
        e.vz *= Math.exp(-10 * dt);
        if (e.stateTimer <= 0) e.state = 'idle';
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        e.yaw = angleLerp(e.yaw, targetYaw, 1 - Math.exp(-6 * dt));
        e.vx *= Math.exp(-12 * dt);
        e.vz *= Math.exp(-12 * dt);

        if (e.rig.telegraphRing) {
          const mat = e.rig.telegraphRing.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.65;
          const pulse = 0.7 + (1 - Math.max(0, e.stateTimer) / 0.65) * 0.45;
          e.rig.telegraphRing.scale.setScalar(pulse);
        }

        if (e.stateTimer <= 0) {
          if (e.rig.telegraphRing) {
            (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
          }
          e.state = 'active';
          e.stateTimer = 0.24;
          e.didHitThisSwing = false;

          if (e.kind === 'cultist') {
            this.spawnDemonFireball(e, 0, 11.5);
            soundEngine.playSwordSwing(false);
          } else if (e.kind === 'boss' && e.attackPattern === 2) {
            // Triple shadow wave pattern
            this.spawnDemonFireball(e, -0.32, 12.5);
            this.spawnDemonFireball(e, 0, 13.5);
            this.spawnDemonFireball(e, 0.32, 12.5);
            soundEngine.playSpecialSlash();
          } else {
            // Forward lunge on melee strike
            e.vx = Math.sin(e.yaw) * (e.kind === 'stalker' ? 9.5 : 5.5);
            e.vz = Math.cos(e.yaw) * (e.kind === 'stalker' ? 9.5 : 5.5);
            soundEngine.playSwordSwing(e.kind === 'boss' || e.kind === 'elite');
          }
        }
      } else if (e.state === 'active') {
        e.stateTimer -= dt;
        e.vx *= Math.exp(-5 * dt);
        e.vz *= Math.exp(-5 * dt);

        if (!e.didHitThisSwing && e.kind !== 'cultist' && !(e.kind === 'boss' && e.attackPattern === 2)) {
          e.didHitThisSwing = true;
          const isAoeSlam = e.kind === 'boss' && e.attackPattern === 1;
          const hit = isPointInAttackArc({
            attackerX: e.x,
            attackerZ: e.z,
            attackerYaw: e.yaw,
            targetX: this.px,
            targetZ: this.pz,
            targetRadius: 0.65,
            range: isAoeSlam ? 4.3 : e.attackRange + 0.5,
            halfAngleRad: isAoeSlam ? Math.PI : Math.PI * 0.45,
          });
          if (isAoeSlam) {
            this.spawnBurst(e.x, 0.35, e.z, 0xff451a, 18);
            this.trauma = Math.min(1, this.trauma + 0.35);
          }
          if (hit) {
            this.applyHitToPlayer(e.damage, e);
          }
        }

        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = e.kind === 'boss' ? 0.55 : 0.42;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        e.vx *= Math.exp(-10 * dt);
        e.vz *= Math.exp(-10 * dt);
        if (e.stateTimer <= 0) e.state = 'idle';
      } else {
        // Decision policy per enemy archetype
        e.yaw = angleLerp(e.yaw, targetYaw, 1 - Math.exp(-9 * dt));

        if (e.kind === 'cultist') {
          // Kiter / Ranged policy: stay 6m..10m away
          if (dist < 5.2) {
            e.state = 'kite';
            e.vx = (-dx / dist) * e.speed;
            e.vz = (-dz / dist) * e.speed;
          } else if (dist > e.attackRange) {
            e.state = 'chase';
            e.vx = (dx / dist) * e.speed;
            e.vz = (dz / dist) * e.speed;
          } else {
            e.vx *= Math.exp(-8 * dt);
            e.vz *= Math.exp(-8 * dt);
            if (e.attackCooldown <= 0) {
              this.beginEnemyWindup(e, 0.58, 2.45);
            }
          }
        } else {
          // Melee Chaser / Master / Elite / Boss (Calm attack pacing so players can execute full rapid combos)
          if (dist > e.attackRange * 0.88) {
            e.state = 'chase';
            e.vx = (dx / dist) * e.speed;
            e.vz = (dz / dist) * e.speed;
          } else {
            e.vx *= Math.exp(-10 * dt);
            e.vz *= Math.exp(-10 * dt);
            if (e.attackCooldown <= 0) {
              if ((e.kind === 'master' || e.kind === 'elite') && Math.random() < 0.28) {
                e.state = 'block';
                e.stateTimer = 0.68;
                e.attackCooldown = 0.72;
              } else {
                const windup =
                  e.kind === 'boss'
                    ? 0.66
                    : e.kind === 'master'
                      ? this.stageId === 'stage1'
                        ? 0.58
                        : 0.5
                      : 0.54;
                const cd =
                  e.kind === 'boss'
                    ? 1.75
                    : e.kind === 'master'
                      ? this.stageId === 'stage1'
                        ? 1.55
                        : 1.35
                      : 1.65;
                this.beginEnemyWindup(e, windup, cd);
              }
            }
          }

          // Boss ranged pattern if player stays far
          if (e.kind === 'boss' && dist > 6.5 && e.attackCooldown <= 0) {
            e.attackPattern = 2;
            this.beginEnemyWindup(e, 0.78, 2.35);
          }
        }
      }

      e.x += e.vx * dt;
      e.z += e.vz * dt;
      if (this.world) {
        const res = resolveCircleObstacles(e.x, e.z, e.radius, this.world.obstacles, this.world.bounds);
        e.x = res.x;
        e.z = res.z;
      }

      // Soft separation between player and enemy
      const sepDx = this.px - e.x;
      const sepDz = this.pz - e.z;
      const sepDist = Math.hypot(sepDx, sepDz);
      const minSep = e.radius + 0.62;
      if (sepDist > 0.001 && sepDist < minSep) {
        const push = (minSep - sepDist) * 0.5;
        this.px += (sepDx / sepDist) * push;
        this.pz += (sepDz / sepDist) * push;
        e.x -= (sepDx / sepDist) * push;
        e.z -= (sepDz / sepDist) * push;
      }

      const animState: PlayerActionState | 'windup' =
        e.state === 'windup'
          ? 'windup'
          : e.state === 'active'
            ? e.kind === 'boss' || e.kind === 'elite'
              ? 'heavy'
              : 'light1'
            : e.state === 'block'
              ? 'block'
              : e.state === 'hurt'
                ? 'hurt'
                : Math.hypot(e.vx, e.vz) > 0.5
                  ? 'move'
                  : 'idle';

      this.animateRig(e.rig, animState, e.stateTimer, this.elapsedSeconds * 5.6, e.x, e.z, e.yaw, dt);
    }
  }

  private beginEnemyWindup(e: EnemyEntity, windupSec: number, cooldownAfter: number): void {
    e.state = 'windup';
    e.stateTimer = windupSec;
    e.attackCooldown = cooldownAfter;
    if (e.kind === 'boss') {
      e.attackPattern = (e.attackPattern + 1) % 3;
    }
    soundEngine.playDemonTelegraph(e.kind === 'boss');
  }

  private applyHitToPlayer(rawDamage: number, attacker?: EnemyEntity): void {
    if (this.pState === 'dead') return;

    let facingAttack = true;
    if (attacker) {
      const toAtkX = attacker.x - this.px;
      const toAtkZ = attacker.z - this.pz;
      const len = Math.max(0.01, Math.hypot(toAtkX, toAtkZ));
      const dot = (toAtkX / len) * Math.sin(this.pyaw) + (toAtkZ / len) * Math.cos(this.pyaw);
      facingAttack = dot > -0.15;
    }

    const gearDef = computeGearBonuses(this.equippedGear).defenseReduction;
    const res = resolveIncomingPlayerHit({
      rawDamage,
      isDodging: this.pState === 'dodge',
      isBlocking: this.pState === 'block',
      blockAgeSeconds: this.pBlockAge,
      facingAttack,
      wardReduction: Math.min(0.85, (this.activeBuff?.dmgReduction ?? 0) + gearDef),
      shieldHp: this.activeBuff?.shieldHp ?? 0,
    });

    if (this.activeBuff) {
      this.activeBuff.shieldHp = res.remainingShield;
    }

    if (res.evaded) {
      this.spawnBurst(this.px, 1.0, this.pz, 0x38bdf8, 6);
      return;
    }

    if (res.parried) {
      soundEngine.playParry(true);
      this.hitstopTimer = 0.055;
      this.spawnBurst(this.px, 1.2, this.pz, 0xfef08a, 14);
      this.markObjective('block', 1);
      if (attacker) {
        attacker.state = 'hurt';
        attacker.stateTimer = 0.65;
      }
      this.setBanner('Perfect Parry!', 1.1);
      return;
    }

    if (res.absorbedByShield > 0 && res.damage === 0) {
      soundEngine.playParry(false);
      this.spawnBurst(this.px, 1.2, this.pz, 0xc084fc, 12);
      if (this.activeBuff && this.activeBuff.reflectDamage > 0 && attacker && attacker.state !== 'dead') {
        this.damageEnemy(attacker, this.activeBuff.reflectDamage, false, false);
      }
      return;
    }

    if (res.blocked) {
      soundEngine.playParry(false);
      this.markObjective('block', 1);
      this.heroStats.hp = Math.max(0, this.heroStats.hp - res.damage);
      this.damageTaken += res.damage;
      this.spawnBurst(this.px, 1.2, this.pz, 0xfde68a, 8);
      if (this.heroStats.hp <= 0) this.handlePlayerDefeat();
      return;
    }

    // Direct hit
    this.heroStats.hp = Math.max(0, this.heroStats.hp - res.damage);
    this.damageTaken += res.damage;
    this.pHitFlashTimer = 0.08;
    this.setRigFlash(this.heroRig, true);
    this.trauma = Math.min(1, this.trauma + 0.42);
    soundEngine.playHitImpact(true);
    this.spawnBurst(this.px, 1.1, this.pz, 0xef4444, 12);

    if (this.activeBuff && this.activeBuff.reflectDamage > 0 && attacker && attacker.state !== 'dead') {
      this.damageEnemy(attacker, this.activeBuff.reflectDamage, false, false);
    }

    if (this.heroStats.hp <= 0) {
      this.pLightQueueCount = 0;
      this.handlePlayerDefeat();
    } else {
      this.pState = 'hurt';
      this.pStateTimer = 0.24;
      this.pLightQueueCount = 0;
    }
  }

  private handlePlayerDefeat(): void {
    this.pState = 'dead';
    this.pLightQueueCount = 0;
    soundEngine.playDefeat();
    this.setMode('defeat');
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      if (p.fromPlayer) {
        let hitSomething = false;
        for (const e of this.enemies) {
          if (e.state === 'dead' || p.hitIds.has(e.id)) continue;
          if (Math.hypot(e.x - p.x, e.z - p.z) <= e.radius + p.radius) {
            p.hitIds.add(e.id);
            hitSomething = true;

            if (p.aoeRadius > 0) {
              // Detonate AoE shockwave (Thunderclap Lance)
              const elCol = this.getElementHexColor(p.element);
              this.spawnBurst(p.x, 1.1, p.z, elCol, 24);
              this.trauma = Math.min(1, this.trauma + 0.45);
              for (const ae of this.enemies) {
                if (ae.state === 'dead') continue;
                if (Math.hypot(ae.x - p.x, ae.z - p.z) <= ae.radius + p.aoeRadius) {
                  this.damageEnemy(ae, p.damage, true, false);
                }
              }
              this.markObjective('special', 1);
              p.active = false;
              p.mesh.visible = false;
              break;
            } else {
              this.damageEnemy(e, p.damage, true, false);
              this.spawnBurst(e.x, 1.1, e.z, this.getElementHexColor(p.element), 10);
              this.markObjective('special', 1);
              if (!p.pierce) {
                p.active = false;
                p.mesh.visible = false;
                break;
              }
            }
          }
        }
        if (hitSomething && !p.active) continue;
      } else {
        if (Math.hypot(this.px - p.x, this.pz - p.z) <= 0.65 + p.radius) {
          this.applyHitToPlayer(p.damage);
          p.active = false;
          p.mesh.visible = false;
        }
      }
    }
  }

  private updateDrops(dt: number): void {
    for (const d of this.drops) {
      if (!d.active) continue;
      d.bobPhase += dt * 3.5;
      d.mesh.position.y = 0.55 + Math.sin(d.bobPhase) * 0.16;
      d.mesh.rotation.y += dt * 2.2;
      const dist = Math.hypot(this.px - d.x, this.pz - d.z);
      if (dist < 3.4) {
        // Magnetic pull toward player
        d.x = THREE.MathUtils.lerp(d.x, this.px, 1 - Math.exp(-6 * dt));
        d.z = THREE.MathUtils.lerp(d.z, this.pz, 1 - Math.exp(-6 * dt));
        d.mesh.position.x = d.x;
        d.mesh.position.z = d.z;
      }
      if (dist < 1.15) {
        this.collectDrop(d);
      }
    }
  }

  private setRigFlash(rig: ArticulatedActorRig, flash: boolean): void {
    for (const m of rig.hitFlashMeshes) {
      const mat = m.material as THREE.MeshStandardMaterial;
      if (!mat.emissive) continue;
      if (flash) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.85;
      } else {
        mat.emissive.copy(_zeroColor);
        mat.emissiveIntensity = 0;
      }
    }
  }

  private animateRig(
    rig: ArticulatedActorRig,
    state: PlayerActionState | 'windup',
    timer: number,
    walkCycle: number,
    x: number,
    z: number,
    yaw: number,
    dt: number
  ): void {
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = yaw;
    rig.root.rotation.x = 0;

    const arch = rig.archetype ?? 'hero';
    const t = this.elapsedSeconds;
    const k = 1 - Math.exp(-18 * dt);

    // Default combat-ready stance targets matching the reference video (00:01-00:05)
    let bodyY = Math.sin(t * 2.2 + x * 0.4) * 0.02;
    let bodyRotX = 0;
    let bodyRotY = 0;
    let torsoPitch = 0.06;
    let torsoYaw = 0;
    let headPitch = 0;
    let rArmX = -0.52;
    let rArmZ = -0.14;
    let rForearmX = -0.82;
    let lArmX = -0.38;
    let lArmZ = 0.18;
    let lForearmX = -0.86;
    let legL = -0.15;
    let shinL = 0.3;
    let legR = 0.14;
    let shinR = 0.22;
    let slashOpacity = 0;

    if (arch === 'hero') {
      // Deep agile crouching sword stance from the video (00:01-00:05)
      bodyY = -0.15 + Math.sin(t * 2.4 + x * 0.4) * 0.022;
      torsoPitch = 0.28;
      torsoYaw = 0.42;
      headPitch = -0.16;
      rArmX = -0.44;
      rArmZ = -0.18;
      rForearmX = -0.72;
      lArmX = -0.28;
      lArmZ = 0.28;
      lForearmX = -0.96;
      legL = -0.46;
      shinL = 0.74;
      legR = 0.34;
      shinR = 0.48;
    } else if (arch === 'master') {
      // Master Kenji's tall, calm, grounded swordmaster poise (00:03-00:05)
      bodyY = Math.sin(t * 1.8) * 0.015;
      torsoPitch = 0.04;
      torsoYaw = 0.14;
      rArmX = -0.32;
      rArmZ = -0.12;
      rForearmX = -0.58;
      lArmX = -0.24;
      lArmZ = 0.14;
      lForearmX = -0.46;
      legL = -0.08;
      shinL = 0.18;
      legR = 0.08;
      shinR = 0.14;
    } else if (arch === 'stalker') {
      torsoPitch = 0.44;
      headPitch = -0.34;
      rArmX = -0.82;
      rForearmX = -0.78;
      lArmX = -0.82;
      lForearmX = -0.78;
      legL = -0.34;
      shinL = 0.68;
      legR = -0.26;
      shinR = 0.56;
    } else if (arch === 'cultist') {
      bodyY = 0.22 + Math.sin(t * 2.5 + z * 0.3) * 0.08;
      torsoPitch = 0.08;
      lArmX = -0.48;
      lForearmX = -0.62;
      rArmX = -0.72;
      rForearmX = -0.68;
      legL = 0.12;
      shinL = 0.2;
      legR = -0.08;
      shinR = 0.26;
    }

    if (state === 'move') {
      if (arch === 'cultist') {
        bodyY = 0.26 + Math.sin(t * 3.1) * 0.07;
        torsoPitch = 0.24;
        rArmX = -0.65;
        lArmX = -0.45;
      } else if (arch === 'stalker') {
        bodyY = Math.abs(Math.sin(walkCycle * 1.15)) * 0.11;
        torsoPitch = 0.58;
        headPitch = -0.42;
        const s = Math.sin(walkCycle * 1.15);
        legL = s * 0.68 - 0.2;
        shinL = Math.max(0.15, -s * 0.72 + 0.55);
        legR = -s * 0.68 - 0.2;
        shinR = Math.max(0.15, s * 0.72 + 0.55);
        rArmX = -s * 0.65 - 0.65;
        lArmX = s * 0.65 - 0.65;
        rForearmX = -0.62;
        lForearmX = -0.62;
      } else if (arch === 'hero') {
        // Athletic realistic shinobi/samurai sprint: hip-shoulder counter-rotation, knee drive, recovery fold, katana tucked back
        const s = Math.sin(walkCycle);
        const c = Math.cos(walkCycle);
        bodyY = -0.07 + Math.abs(s) * 0.072;
        torsoPitch = 0.36;
        torsoYaw = s * 0.24;
        headPitch = -0.22;
        legL = s * 0.74 - 0.14;
        shinL = s > 0 ? Math.max(0.14, (1 - s) * 0.48) : 0.92 + Math.abs(s) * 0.24;
        legR = -s * 0.74 - 0.14;
        shinR = -s > 0 ? Math.max(0.14, (1 + s) * 0.48) : 0.92 + Math.abs(s) * 0.24;
        rArmX = -0.32 - s * 0.3;
        rArmZ = -0.24;
        rForearmX = -0.96 + c * 0.1;
        lArmX = s * 0.68 - 0.16;
        lArmZ = 0.18;
        lForearmX = -1.06 + Math.max(0, s) * 0.28;
      } else {
        // Natural athletic stride for Master Kenji & demon warriors
        const s = Math.sin(walkCycle);
        bodyY = Math.abs(s) * 0.06;
        torsoPitch = arch === 'master' ? 0.12 : 0.24;
        torsoYaw = s * 0.14;
        headPitch = -0.06;
        legL = s * 0.56;
        shinL = s > 0 ? 0.16 : 0.68 + Math.abs(s) * 0.22;
        legR = -s * 0.56;
        shinR = -s > 0 ? 0.16 : 0.68 + Math.abs(s) * 0.22;
        rArmX = -0.36 - s * 0.24;
        rForearmX = -0.74;
        lArmX = s * 0.48 - 0.16;
        lForearmX = -0.78;
      }
    } else if (state === 'block') {
      torsoPitch = 0.14;
      torsoYaw = -0.22;
      rArmX = -1.16;
      rArmZ = 0.62;
      rForearmX = -0.95;
      lArmX = -0.94;
      lArmZ = -0.4;
      lForearmX = -1.04;
      legL = -0.24;
      shinL = 0.46;
      legR = 0.22;
      shinR = 0.36;
    } else if (state === 'dodge') {
      const p = 1 - Math.min(1, timer / 0.34);
      bodyRotX = p * Math.PI * 2;
      bodyY = (1 - Math.cos(bodyRotX)) * 0.56 + Math.sin(p * Math.PI) * 0.16;
      torsoPitch = 0.42;
      rArmX = -0.92;
      rForearmX = -1.2;
      lArmX = -0.92;
      lForearmX = -1.2;
      legL = -1.05;
      shinL = 1.65;
      legR = -1.05;
      shinR = 1.65;
    } else if (state === 'windup') {
      torsoPitch = -0.24;
      torsoYaw = -0.48;
      headPitch = 0.12;
      rArmX = -2.35;
      rArmZ = -0.28;
      rForearmX = -0.35;
      lArmX = arch === 'cultist' ? -1.85 : -0.95;
      lForearmX = -0.65;
      legL = -0.28;
      shinL = 0.54;
      legR = 0.24;
      shinR = 0.36;
    } else if (state === 'light1') {
      const p = 1 - Math.min(1, timer / 0.3);
      torsoPitch = THREE.MathUtils.lerp(0.06, 0.28, p);
      torsoYaw = THREE.MathUtils.lerp(-0.92, 0.92, p);
      rArmX = THREE.MathUtils.lerp(-1.62, -0.32, p);
      rArmZ = THREE.MathUtils.lerp(-0.98, 0.9, p);
      rForearmX = THREE.MathUtils.lerp(-1.14, -0.16, p);
      lArmX = THREE.MathUtils.lerp(-0.82, 0.38, p);
      legL = -0.26;
      shinL = 0.48;
      legR = 0.28;
      shinR = 0.32;
      slashOpacity = p > 0.16 && p < 0.84 ? 0.8 : 0;
    } else if (state === 'light2') {
      const p = 1 - Math.min(1, timer / 0.3);
      torsoPitch = THREE.MathUtils.lerp(0.26, 0.06, p);
      torsoYaw = THREE.MathUtils.lerp(0.92, -0.96, p);
      rArmX = THREE.MathUtils.lerp(-0.4, -1.52, p);
      rArmZ = THREE.MathUtils.lerp(0.92, -0.98, p);
      rForearmX = THREE.MathUtils.lerp(-0.24, -0.88, p);
      lArmX = THREE.MathUtils.lerp(0.35, -0.8, p);
      legL = 0.24;
      shinL = 0.34;
      legR = -0.26;
      shinR = 0.46;
      slashOpacity = p > 0.16 && p < 0.84 ? 0.86 : 0;
    } else if (state === 'light3') {
      const p = 1 - Math.min(1, timer / 0.3);
      bodyRotY = arch === 'hero' ? p * Math.PI * 2 : 0;
      bodyY = Math.sin(p * Math.PI) * 0.36;
      torsoPitch = THREE.MathUtils.lerp(-0.22, 0.4, p);
      rArmX = THREE.MathUtils.lerp(-2.35, 0.44, p);
      rForearmX = THREE.MathUtils.lerp(-0.6, -0.15, p);
      slashOpacity = p > 0.22 && p < 0.86 ? 0.92 : 0;
    } else if (state === 'rapid_flurry') {
      // Twin-Fang Cross Slash: rapid X-whip strike with sharp shoulder torque
      const p = 1 - Math.min(1, timer / 0.27);
      const flip = p < 0.5 ? p * 2 : (p - 0.5) * 2;
      torsoPitch = 0.32;
      torsoYaw = p < 0.5 ? THREE.MathUtils.lerp(-1.05, 1.05, flip) : THREE.MathUtils.lerp(1.05, -1.05, flip);
      rArmX = p < 0.5 ? THREE.MathUtils.lerp(-1.7, -0.3, flip) : THREE.MathUtils.lerp(-0.3, -1.6, flip);
      rArmZ = p < 0.5 ? THREE.MathUtils.lerp(-1.1, 1.05, flip) : THREE.MathUtils.lerp(1.05, -1.1, flip);
      rForearmX = -0.28;
      lArmX = -0.55;
      lForearmX = -1.1;
      legL = -0.36;
      shinL = 0.64;
      legR = 0.32;
      shinR = 0.42;
      slashOpacity = p > 0.1 && p < 0.9 ? 0.94 : 0;
    } else if (state === 'rapid_crescent') {
      // Tempest Crescent: wide 360° whirlwind horizontal katana sweep
      const p = 1 - Math.min(1, timer / 0.32);
      bodyRotY = -p * Math.PI * 2;
      bodyY = -0.12 + Math.sin(p * Math.PI) * 0.14;
      torsoPitch = 0.26;
      torsoYaw = 0.45;
      rArmX = -1.36;
      rArmZ = THREE.MathUtils.lerp(-1.15, 1.15, p);
      rForearmX = -0.15;
      lArmX = -0.45;
      lArmZ = 0.72;
      legL = -0.34;
      shinL = 0.62;
      legR = 0.28;
      shinR = 0.42;
      slashOpacity = p > 0.12 && p < 0.88 ? 0.96 : 0;
    } else if (state === 'rapid_finisher') {
      // Heaven-Splitter Iaido: leaping aerial descent slam
      const p = 1 - Math.min(1, timer / 0.42);
      bodyY = Math.sin(p * Math.PI) * 0.58;
      torsoPitch = p < 0.38 ? THREE.MathUtils.lerp(0.1, -0.4, p / 0.38) : THREE.MathUtils.lerp(-0.4, 0.55, (p - 0.38) / 0.62);
      rArmX = p < 0.38 ? THREE.MathUtils.lerp(-0.8, -2.65, p / 0.38) : THREE.MathUtils.lerp(-2.65, 0.62, (p - 0.38) / 0.62);
      rForearmX = p < 0.38 ? -0.45 : -0.1;
      lArmX = p < 0.38 ? -2.2 : 0.42;
      legL = -0.44;
      shinL = 0.82;
      legR = 0.34;
      shinR = 0.48;
      slashOpacity = p > 0.35 && p < 0.9 ? 1.0 : 0;
    } else if (
      state === 'heavy' ||
      state === 'special' ||
      state === 'sword_art' ||
      state === 'magic_art'
    ) {
      const dur = state === 'heavy' ? 0.52 : state === 'magic_art' ? 0.5 : 0.44;
      const p = 1 - Math.min(1, timer / dur);
      if (state === 'magic_art' && arch === 'hero') {
        bodyY = Math.sin(p * Math.PI) * 0.42;
        bodyRotY = p * Math.PI * 2;
      }
      if (p < 0.34) {
        const w = p / 0.34;
        torsoPitch = THREE.MathUtils.lerp(0.08, -0.28, w);
        rArmX = THREE.MathUtils.lerp(-0.65, -2.42, w);
        rForearmX = -0.55;
        lArmX = -1.1;
        lForearmX = -0.8;
        legL = -0.32;
        shinL = 0.58;
      } else {
        const q = (p - 0.34) / 0.66;
        torsoPitch = THREE.MathUtils.lerp(-0.28, 0.46, q);
        rArmX = THREE.MathUtils.lerp(-2.42, 0.48, q);
        rForearmX = THREE.MathUtils.lerp(-0.55, -0.15, q);
        lArmX = THREE.MathUtils.lerp(-1.1, 0.35, q);
        legL = -0.24;
        shinL = 0.44;
        legR = 0.28;
        shinR = 0.36;
        slashOpacity = q > 0.06 && q < 0.82 ? 0.94 : 0;
      }
    } else if (state === 'hurt') {
      torsoPitch = -0.34;
      headPitch = -0.24;
      rArmX = -0.1;
      lArmX = -0.1;
      legL = -0.22;
      shinL = 0.45;
    }

    if (state === 'dodge') {
      rig.bodyPivot.rotation.x = bodyRotX;
    } else {
      rig.bodyPivot.rotation.x = THREE.MathUtils.lerp(rig.bodyPivot.rotation.x, 0, k);
    }
    if ((state === 'light3' || state === 'magic_art' || state === 'rapid_crescent') && arch === 'hero') {
      rig.bodyPivot.rotation.y = bodyRotY;
    } else {
      rig.bodyPivot.rotation.y = THREE.MathUtils.lerp(rig.bodyPivot.rotation.y, 0, k);
    }
    rig.bodyPivot.position.y = THREE.MathUtils.lerp(rig.bodyPivot.position.y, bodyY, k);

    rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, torsoPitch, k);
    rig.torso.rotation.y = THREE.MathUtils.lerp(rig.torso.rotation.y, torsoYaw, k);
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, headPitch, k);

    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, rArmX, k);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(rig.rightArm.rotation.z, rArmZ, k);
    if (rig.rightForearm) {
      rig.rightForearm.rotation.x = THREE.MathUtils.lerp(rig.rightForearm.rotation.x, rForearmX, k);
    }

    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, lArmX, k);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, lArmZ, k);
    if (rig.leftForearm) {
      rig.leftForearm.rotation.x = THREE.MathUtils.lerp(rig.leftForearm.rotation.x, lForearmX, k);
    }

    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, legL, k);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, legR, k);
    if (rig.leftShin) {
      rig.leftShin.rotation.x = THREE.MathUtils.lerp(rig.leftShin.rotation.x, shinL, k);
    }
    if (rig.rightShin) {
      rig.rightShin.rotation.x = THREE.MathUtils.lerp(rig.rightShin.rotation.x, shinR, k);
    }

    if (rig.cloakStrips && rig.cloakStrips.length > 0) {
      const moving =
        state === 'move' ||
        state === 'dodge' ||
        state === 'light3' ||
        state.startsWith('rapid_') ||
        state === 'heavy' ||
        state === 'special' ||
        state === 'sword_art' ||
        state === 'magic_art';
      const baseLift = moving ? 0.44 : 0.16;
      const amp = moving ? 0.15 : 0.045;
      for (let i = 0; i < rig.cloakStrips.length; i++) {
        const strip = rig.cloakStrips[i];
        const wave = baseLift + Math.sin(t * (moving ? 9.5 : 3.2) + i * 1.15) * amp;
        strip.rotation.x = THREE.MathUtils.lerp(strip.rotation.x, wave, k);
      }
    } else if (rig.cloak) {
      const flutter = state === 'move' || state === 'dodge' ? 0.38 + Math.sin(walkCycle * 1.4) * 0.1 : 0.16;
      rig.cloak.rotation.x = THREE.MathUtils.lerp(rig.cloak.rotation.x, flutter, k);
    }

    if (rig.auraCore) {
      rig.auraCore.rotation.z = t * 1.6;
      const pulse = 0.94 + Math.sin(t * 4.5) * 0.08;
      rig.auraCore.scale.setScalar(pulse);
    }

    if (rig.jawPivot) {
      const jawTarget =
        state === 'windup' || state === 'heavy' || state === 'light1'
          ? 0.48
          : 0.12 + Math.abs(Math.sin(t * 6.5)) * 0.18;
      rig.jawPivot.rotation.x = THREE.MathUtils.lerp(rig.jawPivot.rotation.x, jawTarget, k);
    }

    if (rig.slashArc) {
      (rig.slashArc.material as THREE.MeshBasicMaterial).opacity = slashOpacity;
      rig.slashArc.rotation.z =
        state === 'light2'
          ? Math.PI
          : state === 'rapid_flurry'
            ? (1 - Math.min(1, timer / 0.27)) * Math.PI * 1.5
            : state === 'rapid_crescent'
              ? -(1 - Math.min(1, timer / 0.32)) * Math.PI * 2
              : 0;
      const arcScale = state === 'rapid_crescent' || state === 'rapid_finisher' ? 1.35 : 1.0;
      rig.slashArc.scale.setScalar(arcScale);
    }
  }

  private updateThirdPersonCamera(dt: number): void {
    // Heroic over-the-right-shoulder offset showcasing both fighters & courtyard architecture
    const rightX = Math.cos(this.camYaw) * 0.48;
    const rightZ = -Math.sin(this.camYaw) * 0.48;

    // Anchor at hero shoulder/upper-torso
    _v1.set(this.px + rightX, 1.42, this.pz + rightZ);

    // Dynamic pullback on movement or heavy/special swings
    const actionPullback =
      this.pState === 'move' ? 0.35 : this.pState === 'heavy' || this.pState === 'special' ? 0.55 : 0;
    const targetDist = this.camDist + actionPullback;

    // Desired offset behind and slightly above the player
    const horizDist = Math.cos(this.camPitch) * targetDist;
    const vertOffset = Math.sin(this.camPitch) * targetDist + 0.54;
    _v2.set(
      this.px + rightX + Math.sin(this.camYaw) * horizDist,
      vertOffset,
      this.pz + rightZ + Math.cos(this.camYaw) * horizDist
    );

    // Raycast from player shoulder toward desired camera pos to prevent wall/pillar clipping
    let clampedDist = _v1.distanceTo(_v2);
    if (this.world && this.world.colliderMeshes.length > 0) {
      _rayDir.subVectors(_v2, _v1).normalize();
      this.raycaster.set(_v1, _rayDir);
      this.raycaster.far = clampedDist;
      const hits = this.raycaster.intersectObjects(this.world.colliderMeshes, true);
      if (hits.length > 0 && hits[0].distance < clampedDist) {
        clampedDist = Math.max(1.6, hits[0].distance - 0.42);
        _v2.copy(_v1).addScaledVector(_rayDir, clampedDist);
      }
    }
    _v2.y = Math.max(0.75, _v2.y);

    const damp = 1 - Math.exp(-11 * dt);
    this.camSmoothPos.lerp(_v2, damp);

    // Look ahead along over-shoulder sightline
    _v3.set(
      this.px + rightX - Math.sin(this.camYaw) * 1.65,
      1.36,
      this.pz + rightZ - Math.cos(this.camYaw) * 1.65
    );
    this.camSmoothLook.lerp(_v3, damp);

    this.camera.position.copy(this.camSmoothPos);
    if (this.trauma > 0.01) {
      const shake = this.trauma * this.trauma * 0.28;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }
    this.camera.lookAt(this.camSmoothLook);
  }

  private getInteractPrompt(): string | null {
    if (this.stageId !== 'dungeon' && this.world?.dungeonGatePos) {
      const d = Math.hypot(this.px - this.world.dungeonGatePos.x, this.pz - this.world.dungeonGatePos.z);
      if (d < 4.5) {
        return this.unlockedStageIndex >= 3
          ? 'Press [E] to Enter the First Demon Dungeon'
          : 'First Demon Gate (Locked — Clear Trial III)';
      }
    }
    return null;
  }

  private emitHudSnapshot(force: boolean): void {
    void force;
    const cfg = STAGE_CONFIGS[this.stageId];

    let bossTarget: EnemyHudSnapshot | null = null;
    let activeTarget: EnemyHudSnapshot | null = null;
    let bestDist = 14;

    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (e.kind === 'boss' && e.aggroed) {
        bossTarget = {
          id: e.id,
          name: e.name,
          subtitle: e.subtitle,
          kind: e.kind,
          hp: Math.round(e.hp),
          maxHp: e.maxHp,
          portrait: e.portrait,
          telegraphLabel: e.state === 'windup' ? (e.attackPattern === 1 ? 'Abyssal Slam' : e.attackPattern === 2 ? 'Shadow Waves' : 'Dark Cleave') : undefined,
        };
      }
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < bestDist && e.kind !== 'boss') {
        bestDist = d;
        activeTarget = {
          id: e.id,
          name: e.name,
          subtitle: e.subtitle,
          kind: e.kind,
          hp: Math.round(e.hp),
          maxHp: e.maxHp,
          portrait: e.portrait,
          telegraphLabel: e.state === 'windup' ? 'Incoming Strike!' : undefined,
        };
      }
    }

    const equippedDef = SKILL_TREE_DEFINITIONS[this.equippedSkillId];
    const buffSnap: ActiveBuffSnapshot | null = this.activeBuff
      ? {
          skillId: this.activeBuff.skillId,
          name: this.activeBuff.name,
          element: this.activeBuff.element,
          remainingSec: Number(Math.max(0, this.activeBuff.remainingSec).toFixed(1)),
          totalSec: this.activeBuff.totalSec,
          shieldHp: Math.round(this.activeBuff.shieldHp),
        }
      : null;

    const gearBonuses = computeGearBonuses(this.equippedGear);
    const eff = this.getEffectiveStats();

    // Project Ren's overhead anchor to 2D viewport % for floating HP bar + adjacent name
    let heroScreenPos: { x: number; y: number } | null = null;
    if (this.mode === 'playing' && this.heroRig.root.visible) {
      _v1.set(this.px, 2.04, this.pz);
      _v1.project(this.camera);
      if (_v1.z > -1 && _v1.z < 1 && Math.abs(_v1.x) <= 1.04 && Math.abs(_v1.y) <= 1.04) {
        heroScreenPos = {
          x: (_v1.x * 0.5 + 0.5) * 100,
          y: (-_v1.y * 0.5 + 0.5) * 100,
        };
      }
    }

    const snap: HudSnapshot = {
      mode: this.mode,
      stageId: this.stageId,
      stageTitle: cfg.title,
      stageSubtitle: cfg.subtitle,
      hero: {
        ...eff,
        hp: Math.round(eff.hp),
        mp: Math.round(eff.mp),
        stamina: Math.round(eff.stamina),
      },
      heroName: 'Ren',
      heroScreenPos,
      gearBonuses,
      comboCount: this.pComboStep,
      rapidStyleLabel: this.pRapidStyleLabel,
      specialCooldown: Number(this.pSpecialCd.toFixed(1)),
      specialMaxCooldown: equippedDef.cooldown,
      swordArtCooldown: Number(this.pSwordArtCd.toFixed(1)),
      swordArtMaxCooldown: SKILL_TREE_DEFINITIONS.crimson_iaido.cooldown,
      swordArtUnlocked: this.unlockedSkills.includes('crimson_iaido'),
      magicArtCooldown: Number(this.pMagicArtCd.toFixed(1)),
      magicArtMaxCooldown: SKILL_TREE_DEFINITIONS.eclipse_judgement.cooldown,
      magicArtUnlocked: this.unlockedSkills.includes('eclipse_judgement'),
      customHeroPortrait: this.avatarProfile?.portraitDataUrl ?? null,
      equippedSkillId: this.equippedSkillId,
      unlockedSkills: [...this.unlockedSkills],
      unlockedGear: [...this.unlockedGear],
      equippedGear: { ...this.equippedGear },
      recentChestReward: this.recentChestReward,
      activeBuff: buffSnap,
      interactPrompt: this.getInteractPrompt(),
      objectives: this.objectives.map((o) => ({ ...o })),
      sparringActive: this.sparringActive,
      bossTarget,
      activeTarget,
      masterPromptQuote: null,
      kills: this.kills,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      damageTaken: Math.round(this.damageTaken),
      unlockedStageIndex: this.unlockedStageIndex,
      completedStages: [...this.completedStages],
      bannerMessage: this.bannerMessage,
      hpPotions: this.hpPotions,
      hpPotionMax: INITIAL_HP_POTIONS,
      hpPotionCooldown: Number(this.pPotionCd.toFixed(1)),
      hpPotionMaxCooldown: HP_POTION_COOLDOWN_SEC,
    };

    this.onHudUpdate(snap);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    if (this.world) this.world.dispose();
    this.tex.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
