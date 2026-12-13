import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyHeroXpAndStageBonus,
  canUnlockSkill,
  computeElementalSkillDamage,
  computeGearBonuses,
  computePlayerAttackDamage,
  computeUnlockAfterVictory,
  createInitialHeroStats,
  getEffectiveHeroStats,
  getMapNodeStatus,
  isPointInAttackArc,
  isStageUnlocked,
  pickTreasureChestReward,
  resolveCircleObstacles,
  resolveIncomingPlayerHit,
  unlockSkillNode,
} from './combatMath';

test('hero progression scales XP, spendableXp, level, and permanent stage bonuses', () => {
  const base = createInitialHeroStats();
  assert.equal(base.level, 1);
  assert.equal(base.maxHp, 360);
  assert.equal(base.spendableXp, 0);

  const afterStage1 = applyHeroXpAndStageBonus(base, 120, 'stage1');
  assert.equal(afterStage1.level, 2);
  assert.equal(afterStage1.spendableXp, 120);
  assert.ok(afterStage1.maxHp > base.maxHp + 75);
  assert.ok(afterStage1.maxMp > base.maxMp + 15);
  assert.ok(afterStage1.maxStamina > base.maxStamina + 15);
  assert.ok(afterStage1.attack > base.attack + 5);
  assert.equal(afterStage1.hp, afterStage1.maxHp);
});

test('equipped coats, hats, and charms boost hero combat stats and treasure chests unlock new gear', () => {
  const base = createInitialHeroStats();
  const equipped = {
    hat: 'wolf_mask' as const,
    coat: 'emberweave_haori' as const,
    charm: 'jade_spirit_bell' as const,
  };
  const bonuses = computeGearBonuses(equipped);
  assert.equal(bonuses.attackBonus, 19);
  assert.ok(bonuses.defenseReduction > 0.2);
  assert.ok(bonuses.moveSpeedMult > 1.1);

  const effective = getEffectiveHeroStats(base, equipped);
  assert.equal(effective.attack, base.attack + 19);
  assert.equal(effective.maxHp, base.maxHp + bonuses.maxHpBonus);
  assert.equal(effective.maxMp, base.maxMp + bonuses.maxMpBonus);

  const chest1 = pickTreasureChestReward('vanguard', ['kurosawa_coat', 'no_hat']);
  assert.equal(chest1.xpGain, 35);
  assert.equal(chest1.gearItem?.id, 'ronin_kasa');

  const chest2 = pickTreasureChestReward('boss', ['kurosawa_coat', 'no_hat', 'ronin_kasa']);
  assert.equal(chest2.xpGain, 120);
  assert.equal(chest2.gearItem?.id, 'ashen_cloak');
});

test('map node status marks completed stages replayable, next stage available, and future stages locked', () => {
  assert.equal(getMapNodeStatus('stage1', 0, []), 'available');
  assert.equal(getMapNodeStatus('stage2', 0, []), 'locked');
  assert.equal(getMapNodeStatus('stage1', 1, ['stage1']), 'completed');
  assert.equal(getMapNodeStatus('stage2', 1, ['stage1']), 'available');
  assert.equal(getMapNodeStatus('dungeon', 1, ['stage1']), 'locked');
});

test('skill tree enforces prerequisites and deducts spendable XP on unlock', () => {
  const startUnlocked = ['azure_crescent'] as const;
  assert.equal(canUnlockSkill('inferno_whirlwind', [...startUnlocked], 300), false);
  assert.equal(canUnlockSkill('flame_draw', [...startUnlocked], 30), false);
  assert.equal(canUnlockSkill('flame_draw', [...startUnlocked], 150), true);

  const step1 = unlockSkillNode('flame_draw', [...startUnlocked], 150);
  assert.ok(step1 !== null);
  assert.equal(step1.spendableXp, 105);
  assert.ok(step1.unlockedSkills.includes('flame_draw'));

  assert.equal(canUnlockSkill('flame_draw', step1.unlockedSkills, 105), false);
  assert.equal(canUnlockSkill('inferno_whirlwind', step1.unlockedSkills, step1.spendableXp), true);
  const step2 = unlockSkillNode('inferno_whirlwind', step1.unlockedSkills, step1.spendableXp);
  assert.ok(step2 !== null);
  assert.equal(step2.spendableXp, 15);
});

test('elemental skill damage scales cleanly across sword, projectile, and buff skills', () => {
  const starter = computeElementalSkillDamage(25, 'azure_crescent');
  const iaido = computeElementalSkillDamage(25, 'crimson_iaido');
  const eclipse = computeElementalSkillDamage(25, 'eclipse_judgement');
  const dragon = computeElementalSkillDamage(25, 'solar_dragon_slash');
  const kunai = computeElementalSkillDamage(25, 'frost_kunai');
  const ward = computeElementalSkillDamage(25, 'iron_lotus_ward');

  assert.equal(starter, 53);
  assert.ok(iaido > starter);
  assert.ok(eclipse > iaido);
  assert.ok(dragon > eclipse);
  assert.ok(kunai > 0);
  assert.equal(ward, 0);
});

test('stage unlock progression gates stages until previous stage is cleared', () => {
  let unlocked = 0;
  assert.equal(isStageUnlocked('stage1', unlocked), true);
  assert.equal(isStageUnlocked('stage2', unlocked), false);
  assert.equal(isStageUnlocked('stage3', unlocked), false);
  assert.equal(isStageUnlocked('dungeon', unlocked), false);

  unlocked = computeUnlockAfterVictory('stage1', unlocked);
  assert.equal(isStageUnlocked('stage2', unlocked), true);
  assert.equal(isStageUnlocked('stage3', unlocked), false);

  unlocked = computeUnlockAfterVictory('stage2', unlocked);
  unlocked = computeUnlockAfterVictory('stage3', unlocked);
  assert.equal(isStageUnlocked('dungeon', unlocked), true);
});

test('attack damage scales across combo steps, rapid slash styles, heavy, special, sword_art, magic_art, and blocking', () => {
  const l1 = computePlayerAttackDamage({ baseAttack: 22, attackType: 'light1' });
  const l3 = computePlayerAttackDamage({ baseAttack: 22, attackType: 'light3' });
  const rapidFlurry = computePlayerAttackDamage({ baseAttack: 22, attackType: 'rapid_flurry' });
  const rapidCrescent = computePlayerAttackDamage({ baseAttack: 22, attackType: 'rapid_crescent' });
  const rapidFinisher = computePlayerAttackDamage({ baseAttack: 22, attackType: 'rapid_finisher' });
  const heavy = computePlayerAttackDamage({ baseAttack: 22, attackType: 'heavy' });
  const special = computePlayerAttackDamage({ baseAttack: 22, attackType: 'special' });
  const swordArt = computePlayerAttackDamage({ baseAttack: 22, attackType: 'sword_art' });
  const magicArt = computePlayerAttackDamage({ baseAttack: 22, attackType: 'magic_art' });
  const blocked = computePlayerAttackDamage({
    baseAttack: 22,
    attackType: 'heavy',
    targetBlocking: true,
  });

  assert.ok(l3 > l1);
  assert.ok(rapidFlurry > l3);
  assert.ok(rapidCrescent > rapidFlurry);
  assert.ok(rapidFinisher > rapidCrescent);
  assert.ok(heavy > l3);
  assert.ok(special > heavy);
  assert.ok(swordArt > special);
  assert.ok(magicArt > swordArt);
  assert.ok(blocked < heavy);
  // Tripled enemy HP guarantee: starter special blow cannot defeat Trial I boss (1140 HP) in one hit
  assert.ok(special * 2 < 1140);
});

test('incoming hit resolution handles dodge i-frames, parry, chip block, wards, and shields', () => {
  const dodged = resolveIncomingPlayerHit({
    rawDamage: 30,
    isDodging: true,
    isBlocking: false,
    blockAgeSeconds: 0,
    facingAttack: true,
  });
  assert.deepEqual(dodged, {
    damage: 0,
    blocked: false,
    parried: false,
    evaded: true,
    absorbedByShield: 0,
    remainingShield: 0,
  });

  const parried = resolveIncomingPlayerHit({
    rawDamage: 30,
    isDodging: false,
    isBlocking: true,
    blockAgeSeconds: 0.12,
    facingAttack: true,
  });
  assert.equal(parried.parried, true);
  assert.equal(parried.damage, 0);

  const guarded = resolveIncomingPlayerHit({
    rawDamage: 30,
    isDodging: false,
    isBlocking: true,
    blockAgeSeconds: 0.6,
    facingAttack: true,
  });
  assert.equal(guarded.blocked, true);
  assert.equal(guarded.parried, false);
  assert.ok(guarded.damage > 0 && guarded.damage < 30);

  const unguarded = resolveIncomingPlayerHit({
    rawDamage: 30,
    isDodging: false,
    isBlocking: true,
    blockAgeSeconds: 0.1,
    facingAttack: false,
  });
  assert.equal(unguarded.damage, 30);

  const warded = resolveIncomingPlayerHit({
    rawDamage: 40,
    isDodging: false,
    isBlocking: false,
    blockAgeSeconds: 0,
    facingAttack: true,
    wardReduction: 0.55,
  });
  assert.equal(warded.damage, 18);

  const shielded = resolveIncomingPlayerHit({
    rawDamage: 50,
    isDodging: false,
    isBlocking: false,
    blockAgeSeconds: 0,
    facingAttack: true,
    shieldHp: 65,
  });
  assert.equal(shielded.damage, 0);
  assert.equal(shielded.absorbedByShield, 50);
  assert.equal(shielded.remainingShield, 15);
});

test('sword arc hit detection accurately checks range and forward cone', () => {
  const hitFront = isPointInAttackArc({
    attackerX: 0,
    attackerZ: 0,
    attackerYaw: 0,
    targetX: 0.4,
    targetZ: 2.2,
    targetRadius: 0.6,
    range: 2.6,
    halfAngleRad: Math.PI / 3,
  });
  assert.equal(hitFront, true);

  const missBehind = isPointInAttackArc({
    attackerX: 0,
    attackerZ: 0,
    attackerYaw: 0,
    targetX: 0,
    targetZ: -2.0,
    targetRadius: 0.6,
    range: 2.6,
    halfAngleRad: Math.PI / 3,
  });
  assert.equal(missBehind, false);

  const missFar = isPointInAttackArc({
    attackerX: 0,
    attackerZ: 0,
    attackerYaw: 0,
    targetX: 0,
    targetZ: 5.0,
    targetRadius: 0.5,
    range: 2.6,
    halfAngleRad: Math.PI / 3,
  });
  assert.equal(missFar, false);
});

test('circle vs AABB obstacle collision pushes actor cleanly outside pillars and bounds', () => {
  const obstacles = [{ x: 0, z: 0, halfW: 1.5, halfD: 1.5 }];
  const bounds = { minX: -20, maxX: 20, minZ: -20, maxZ: 20 };

  const pushed = resolveCircleObstacles(1.2, 0.2, 0.7, obstacles, bounds);
  assert.ok(pushed.x >= 2.19);

  const clamped = resolveCircleObstacles(-25, 30, 0.7, obstacles, bounds);
  assert.equal(clamped.x, -19.3);
  assert.equal(clamped.z, 19.3);
});
