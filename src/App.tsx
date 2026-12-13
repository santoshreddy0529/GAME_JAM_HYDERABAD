import { useCallback, useEffect, useRef, useState } from 'react';
import { CinematicOverlay } from './components/CinematicOverlay';
import { FaceCaptureModal } from './components/FaceCaptureModal';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { InventoryModal } from './components/InventoryModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { TitleScreen } from './components/TitleScreen';
import { WorldMapModal } from './components/WorldMapModal';
import {
  clearSavedAvatarProfile,
  loadHasPromptedAvatar,
  loadSavedAvatarProfile,
  markAvatarPrompted,
  type PlayerAvatarProfile,
} from './game/avatarPhoto';
import { computeGearBonuses, createInitialHeroStats } from './game/combatMath';
import {
  DEFAULT_EQUIPPED_GEAR,
  FINALE_CINEMATIC_SCENES,
  HP_POTION_COOLDOWN_SEC,
  INITIAL_HP_POTIONS,
  OPENING_CINEMATIC_SCENES,
  STAGE_CONFIGS,
} from './game/constants';
import { ActionRpgEngine } from './game/engine';
import type { CinematicSceneDef, GearId, HudSnapshot, SkillId, StageId } from './game/types';

type PendingPlayIntent =
  | { kind: 'story' }
  | { kind: 'quick' }
  | { kind: 'stage'; id: StageId };

const INITIAL_SAVED_AVATAR = loadSavedAvatarProfile();
const SHOULD_AUTO_PROMPT_AVATAR =
  !INITIAL_SAVED_AVATAR &&
  !loadHasPromptedAvatar() &&
  (typeof window === 'undefined' ||
    new URLSearchParams(window.location.search).get('autostart') !== '1');

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  stageId: 'stage1',
  stageTitle: STAGE_CONFIGS.stage1.title,
  stageSubtitle: STAGE_CONFIGS.stage1.subtitle,
  hero: createInitialHeroStats(),
  heroName: 'Ren',
  heroScreenPos: null,
  gearBonuses: computeGearBonuses(DEFAULT_EQUIPPED_GEAR),
  comboCount: 0,
  rapidStyleLabel: null,
  specialCooldown: 0,
  specialMaxCooldown: 3.2,
  swordArtCooldown: 0,
  swordArtMaxCooldown: 3.6,
  swordArtUnlocked: false,
  magicArtCooldown: 0,
  magicArtMaxCooldown: 5.8,
  magicArtUnlocked: false,
  equippedSkillId: 'azure_crescent',
  unlockedSkills: ['azure_crescent'],
  unlockedGear: ['no_hat', 'kurosawa_coat'],
  equippedGear: { ...DEFAULT_EQUIPPED_GEAR },
  recentChestReward: null,
  activeBuff: null,
  interactPrompt: null,
  objectives: [],
  sparringActive: false,
  bossTarget: null,
  activeTarget: null,
  masterPromptQuote: null,
  kills: 0,
  elapsedSeconds: 0,
  damageTaken: 0,
  unlockedStageIndex: 0,
  completedStages: [],
  bannerMessage: null,
  hpPotions: INITIAL_HP_POTIONS,
  hpPotionMax: INITIAL_HP_POTIONS,
  hpPotionCooldown: 0,
  hpPotionMaxCooldown: HP_POTION_COOLDOWN_SEC,
  customHeroPortrait: INITIAL_SAVED_AVATAR?.portraitDataUrl ?? null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ActionRpgEngine | null>(null);
  const pausedForOverlayRef = useRef(false);
  const hasPromptedFaceRef = useRef(Boolean(INITIAL_SAVED_AVATAR) || loadHasPromptedAvatar());

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [cinematic, setCinematic] = useState<{
    kind: 'opening' | 'finale';
    scene: CinematicSceneDef | null;
  }>({ kind: 'opening', scene: null });
  const [muted, setMuted] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [skillTreeOpen, setSkillTreeOpen] = useState(false);
  const [worldMapOpen, setWorldMapOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [avatarProfile, setAvatarProfile] = useState<PlayerAvatarProfile | null>(INITIAL_SAVED_AVATAR);
  const [faceCaptureOpen, setFaceCaptureOpen] = useState(SHOULD_AUTO_PROMPT_AVATAR);
  const [pendingIntent, setPendingIntent] = useState<PendingPlayIntent | null>(null);

  const onHudRef = useRef((snap: HudSnapshot) => {
    setHud(snap);
  });
  const onCinematicRef = useRef(
    (kind: 'opening' | 'finale', _idx: number, scene: CinematicSceneDef | null) => {
      setCinematic({ kind, scene });
    }
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new ActionRpgEngine(
      container,
      (snap) => onHudRef.current(snap),
      (kind, idx, sc) => onCinematicRef.current(kind, idx, sc)
    );
    engineRef.current = engine;
    const saved = loadSavedAvatarProfile();
    if (saved) {
      engine.setAvatarProfile(saved);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const closeAllOverlays = useCallback((resumeIfPaused: boolean) => {
    setCodexOpen(false);
    setSkillTreeOpen(false);
    setWorldMapOpen(false);
    setInventoryOpen(false);
    if (resumeIfPaused && pausedForOverlayRef.current) {
      pausedForOverlayRef.current = false;
      engineRef.current?.togglePause();
    }
  }, []);

  const pauseIfPlaying = useCallback(() => {
    if (hud.mode === 'playing') {
      pausedForOverlayRef.current = true;
      engineRef.current?.togglePause();
    }
  }, [hud.mode]);

  const handleOpenSkillTree = useCallback(() => {
    setCodexOpen(false);
    setWorldMapOpen(false);
    setInventoryOpen(false);
    pauseIfPlaying();
    setSkillTreeOpen(true);
  }, [pauseIfPlaying]);

  const handleOpenWorldMap = useCallback(() => {
    setCodexOpen(false);
    setSkillTreeOpen(false);
    setInventoryOpen(false);
    pauseIfPlaying();
    setWorldMapOpen(true);
  }, [pauseIfPlaying]);

  const handleOpenInventory = useCallback(() => {
    setCodexOpen(false);
    setSkillTreeOpen(false);
    setWorldMapOpen(false);
    pauseIfPlaying();
    setInventoryOpen(true);
  }, [pauseIfPlaying]);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (faceCaptureOpen) {
          e.preventDefault();
          e.stopPropagation();
          hasPromptedFaceRef.current = true;
          markAvatarPrompted();
          setPendingIntent(null);
          setFaceCaptureOpen(false);
          return;
        }
        if (skillTreeOpen || worldMapOpen || inventoryOpen || codexOpen) {
          e.preventDefault();
          e.stopPropagation();
          closeAllOverlays(true);
          return;
        }
      }
      if (faceCaptureOpen) return;
      if (e.code === 'KeyM') {
        handleToggleMute();
      } else if (e.code === 'KeyB' && (hud.mode === 'playing' || hud.mode === 'title')) {
        setSkillTreeOpen(false);
        setWorldMapOpen(false);
        setInventoryOpen(false);
        setCodexOpen((prev) => !prev);
      } else if (
        e.code === 'KeyT' &&
        (hud.mode === 'playing' || hud.mode === 'paused' || hud.mode === 'title' || hud.mode === 'victory')
      ) {
        e.preventDefault();
        if (skillTreeOpen) {
          closeAllOverlays(true);
        } else {
          handleOpenSkillTree();
        }
      } else if (
        e.code === 'KeyG' &&
        (hud.mode === 'playing' || hud.mode === 'paused' || hud.mode === 'title' || hud.mode === 'victory')
      ) {
        e.preventDefault();
        if (worldMapOpen) {
          closeAllOverlays(true);
        } else {
          handleOpenWorldMap();
        }
      } else if (
        e.code === 'KeyI' &&
        (hud.mode === 'playing' || hud.mode === 'paused' || hud.mode === 'title' || hud.mode === 'victory')
      ) {
        e.preventDefault();
        if (inventoryOpen) {
          closeAllOverlays(true);
        } else {
          handleOpenInventory();
        }
      }
    };
    window.addEventListener('keydown', onGlobalKey, true);
    return () => window.removeEventListener('keydown', onGlobalKey, true);
  }, [
    closeAllOverlays,
    codexOpen,
    faceCaptureOpen,
    handleOpenInventory,
    handleOpenSkillTree,
    handleOpenWorldMap,
    handleToggleMute,
    hud.mode,
    inventoryOpen,
    skillTreeOpen,
    worldMapOpen,
  ]);

  const executeIntent = useCallback(
    (intent: PendingPlayIntent) => {
      pausedForOverlayRef.current = false;
      closeAllOverlays(false);
      if (intent.kind === 'story') {
        engineRef.current?.startOpeningCinematic();
      } else if (intent.kind === 'quick') {
        engineRef.current?.startStage('stage1');
      } else {
        engineRef.current?.startStage(intent.id);
      }
    },
    [closeAllOverlays]
  );

  const beginOrPromptFace = useCallback(
    (intent: PendingPlayIntent) => {
      if (hud.mode === 'title' && !hasPromptedFaceRef.current) {
        setPendingIntent(intent);
        setFaceCaptureOpen(true);
        return;
      }
      executeIntent(intent);
    },
    [executeIntent, hud.mode]
  );

  const handleStartStory = useCallback(() => {
    beginOrPromptFace({ kind: 'story' });
  }, [beginOrPromptFace]);

  const handleQuickPlay = useCallback(() => {
    beginOrPromptFace({ kind: 'quick' });
  }, [beginOrPromptFace]);

  const handleSelectStage = useCallback(
    (id: StageId) => {
      beginOrPromptFace({ kind: 'stage', id });
    },
    [beginOrPromptFace]
  );

  const handleConfirmAvatar = useCallback(
    (profile: PlayerAvatarProfile) => {
      hasPromptedFaceRef.current = true;
      markAvatarPrompted();
      setAvatarProfile(profile);
      engineRef.current?.setAvatarProfile(profile);
      setFaceCaptureOpen(false);
      const nextIntent = pendingIntent;
      setPendingIntent(null);
      if (nextIntent) {
        executeIntent(nextIntent);
      }
    },
    [executeIntent, pendingIntent]
  );

  const handleUseDefaultAvatar = useCallback(() => {
    hasPromptedFaceRef.current = true;
    markAvatarPrompted();
    clearSavedAvatarProfile();
    setAvatarProfile(null);
    engineRef.current?.setAvatarProfile(null);
    setFaceCaptureOpen(false);
    const nextIntent = pendingIntent;
    setPendingIntent(null);
    if (nextIntent) {
      executeIntent(nextIntent);
    }
  }, [executeIntent, pendingIntent]);

  const handleUnlockSkill = useCallback((id: SkillId) => {
    engineRef.current?.unlockSkill(id);
  }, []);

  const handleEquipSkill = useCallback((id: SkillId) => {
    engineRef.current?.equipSkill(id);
  }, []);

  const handleEquipGear = useCallback((id: GearId) => {
    engineRef.current?.equipGear(id);
  }, []);

  const pendingIntentLabel =
    pendingIntent?.kind === 'story'
      ? 'Begin Journey'
      : pendingIntent?.kind === 'quick'
        ? 'Enter Courtyard'
        : pendingIntent?.kind === 'stage'
          ? `Enter ${STAGE_CONFIGS[pendingIntent.id].title}`
          : undefined;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0b0d13]">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="absolute inset-0 h-full w-full"
      />

      {hud.mode === 'title' && (
        <TitleScreen
          unlockedStageIndex={hud.unlockedStageIndex}
          completedStages={hud.completedStages}
          spendableXp={hud.hero.spendableXp}
          unlockedGearCount={hud.unlockedGear.length}
          customHeroPortrait={hud.customHeroPortrait ?? avatarProfile?.portraitDataUrl ?? null}
          onStartStory={handleStartStory}
          onQuickPlay={handleQuickPlay}
          onSelectStage={handleSelectStage}
          onOpenFaceCapture={() => {
            setPendingIntent(null);
            setFaceCaptureOpen(true);
          }}
          onOpenCodex={() => setCodexOpen(true)}
          onOpenSkillTree={handleOpenSkillTree}
          onOpenInventory={handleOpenInventory}
          disableShortcuts={
            faceCaptureOpen || codexOpen || skillTreeOpen || worldMapOpen || inventoryOpen
          }
        />
      )}

      {hud.mode === 'cinematic' && cinematic.scene && (
        <CinematicOverlay
          kind={cinematic.kind}
          scene={cinematic.scene}
          totalScenes={
            cinematic.kind === 'opening'
              ? OPENING_CINEMATIC_SCENES.length
              : FINALE_CINEMATIC_SCENES.length
          }
          customHeroPortrait={hud.customHeroPortrait ?? avatarProfile?.portraitDataUrl ?? null}
          onNext={() => engineRef.current?.advanceCinematic()}
          onSkip={() => engineRef.current?.skipCinematic()}
        />
      )}

      {(hud.mode === 'playing' || hud.mode === 'paused') && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.togglePause()}
          onOpenCodex={() => setCodexOpen(true)}
          onOpenSkillTree={handleOpenSkillTree}
          onOpenWorldMap={handleOpenWorldMap}
          onOpenInventory={handleOpenInventory}
          onCycleSkill={() => engineRef.current?.cycleEquippedSkill()}
          onVirtualInput={(k, active) => engineRef.current?.setVirtualInput(k, active)}
          onAnalogMove={(x, y) => engineRef.current?.setAnalogMove(x, y)}
          onTriggerAction={(a) => engineRef.current?.triggerAction(a)}
        />
      )}

      <GameModals
        hud={hud}
        codexOpen={codexOpen}
        skillTreeOpen={skillTreeOpen}
        worldMapOpen={worldMapOpen}
        inventoryOpen={inventoryOpen}
        onCloseCodex={() => setCodexOpen(false)}
        onOpenSkillTree={handleOpenSkillTree}
        onOpenWorldMap={handleOpenWorldMap}
        onOpenInventory={handleOpenInventory}
        onResume={() => engineRef.current?.togglePause()}
        onRestartStage={() => engineRef.current?.startStage(hud.stageId)}
        onSelectStage={handleSelectStage}
        onReturnTitle={() => {
          pausedForOverlayRef.current = false;
          closeAllOverlays(false);
          engineRef.current?.returnToTitle();
        }}
        onResetSave={() => engineRef.current?.resetProgress()}
      />

      {skillTreeOpen && (
        <SkillTreeModal
          hud={hud}
          onClose={() => closeAllOverlays(true)}
          onUnlockSkill={handleUnlockSkill}
          onEquipSkill={handleEquipSkill}
        />
      )}

      {worldMapOpen && (
        <WorldMapModal
          hud={hud}
          onClose={() => closeAllOverlays(true)}
          onSelectStage={handleSelectStage}
        />
      )}

      {inventoryOpen && (
        <InventoryModal
          hud={hud}
          onClose={() => closeAllOverlays(true)}
          onEquipGear={handleEquipGear}
        />
      )}

      <FaceCaptureModal
        open={faceCaptureOpen}
        existingProfile={avatarProfile}
        pendingIntentLabel={pendingIntentLabel}
        onConfirm={handleConfirmAvatar}
        onUseDefault={handleUseDefaultAvatar}
        onClose={() => {
          hasPromptedFaceRef.current = true;
          markAvatarPrompted();
          setPendingIntent(null);
          setFaceCaptureOpen(false);
        }}
      />
    </main>
  );
}
