import React from 'react';
import { Flame, Shield, Sparkles, Swords, Wind, X, Zap, Snowflake } from 'lucide-react';
import { AWAKENED_ARTS_IDS, SKILL_TREE_BRANCHES, SKILL_TREE_DEFINITIONS } from '../game/constants';
import { canUnlockSkill } from '../game/combatMath';
import type { HudSnapshot, SkillElement, SkillId } from '../game/types';

interface SkillTreeModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onUnlockSkill: (id: SkillId) => void;
  onEquipSkill: (id: SkillId) => void;
}

const ELEMENT_STYLES: Record<
  SkillElement,
  { border: string; badge: string; text: string; activeBg: string }
> = {
  azure: {
    border: 'border-[#38bdf8]/50',
    badge: 'bg-[#0c273b] text-[#7dd3fc] border-[#38bdf8]/40',
    text: 'text-[#7dd3fc]',
    activeBg: 'bg-[#0c2336]',
  },
  fire: {
    border: 'border-[#f97316]/55',
    badge: 'bg-[#331608] text-[#fdba74] border-[#f97316]/45',
    text: 'text-[#fb923c]',
    activeBg: 'bg-[#2a1207]',
  },
  frost: {
    border: 'border-[#67e8f9]/55',
    badge: 'bg-[#0b2a33] text-[#a5f3fc] border-[#67e8f9]/45',
    text: 'text-[#67e8f9]',
    activeBg: 'bg-[#0b232b]',
  },
  wind: {
    border: 'border-[#4ade80]/55',
    badge: 'bg-[#0a2918] text-[#86efac] border-[#4ade80]/45',
    text: 'text-[#4ade80]',
    activeBg: 'bg-[#0a2114]',
  },
  lightning: {
    border: 'border-[#facc15]/55',
    badge: 'bg-[#2e2606] text-[#fde047] border-[#facc15]/45',
    text: 'text-[#facc15]',
    activeBg: 'bg-[#261f06]',
  },
  spirit: {
    border: 'border-[#c084fc]/55',
    badge: 'bg-[#26113b] text-[#e9d5ff] border-[#c084fc]/45',
    text: 'text-[#c084fc]',
    activeBg: 'bg-[#1e0e2e]',
  },
};

function ElementIcon({ element }: { element: SkillElement }) {
  const cls = 'h-4 w-4 shrink-0';
  switch (element) {
    case 'fire':
      return <Flame className={cls} />;
    case 'frost':
      return <Snowflake className={cls} />;
    case 'wind':
      return <Wind className={cls} />;
    case 'lightning':
      return <Zap className={cls} />;
    case 'spirit':
      return <Shield className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

export const SkillTreeModal: React.FC<SkillTreeModalProps> = ({
  hud,
  onClose,
  onUnlockSkill,
  onEquipSkill,
}) => {
  const { hero, unlockedSkills, equippedSkillId } = hud;
  const starter = SKILL_TREE_DEFINITIONS.azure_crescent;
  const equippedDef = SKILL_TREE_DEFINITIONS[equippedSkillId];
  const equippedStyle = ELEMENT_STYLES[equippedDef.element];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c0705]/92 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Elemental Magic and Skill Tree"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded border border-[#d89c4a]/45 bg-[#150e0a] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d89c4a]/20 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-[#f5ebd8] uppercase">
              Elemental Magic & Skill Tree
            </h2>
            <p className="text-xs text-[#a89378]">
              Spend XP to unlock skills for [Q], or awaken Sword Art [R] & Magic Art [C] in Trial II.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded border border-[#ecc284]/45 bg-[#24180c] px-3.5 py-1.5 text-xs font-semibold text-[#ecc284]">
              Available XP:{' '}
              <span className="font-mono-num text-sm font-bold text-[#fef3c7]">
                {hero.spendableXp}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Skill Tree"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#d89c4a]/25 bg-[#241811] text-[#f3e9d8] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6 space-y-5">
          {/* Equipped [Q] Skill & Starter Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#d89c4a]/20 bg-[#1e140e] p-3.5">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded border ${equippedStyle.badge}`}
              >
                <ElementIcon element={equippedDef.element} />
              </div>
              <div>
                <div className="text-[11px] font-bold tracking-wider text-[#a89378] uppercase">
                  Active [Q] Technique
                </div>
                <div className={`font-display text-sm font-bold ${equippedStyle.text}`}>
                  {equippedDef.name}
                  <span className="ml-2 font-mono-num text-xs font-normal text-[#d6c2a5]">
                    {equippedDef.mpCost} MP · {equippedDef.cooldown.toFixed(1)}s CD
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#a89378]">Base Art:</span>
              <button
                type="button"
                onClick={() => onEquipSkill('azure_crescent')}
                className={`cursor-pointer rounded border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  equippedSkillId === 'azure_crescent'
                    ? 'border-[#38bdf8] bg-[#0c273b] text-[#e0f2fe]'
                    : 'border-[#d89c4a]/25 bg-[#231811] text-[#d6c2a5] hover:border-[#ecc284] hover:text-white'
                }`}
              >
                {equippedSkillId === 'azure_crescent'
                  ? `Equipped: ${starter.name}`
                  : `Equip ${starter.name}`}
              </button>
            </div>
          </div>

          {/* Dedicated [R] Sword Art & [C] Magic Art Row */}
          <div className="grid gap-3 md:grid-cols-2">
            {AWAKENED_ARTS_IDS.map((skillId) => {
              const def = SKILL_TREE_DEFINITIONS[skillId];
              const unlocked = unlockedSkills.includes(skillId);
              const eligible = canUnlockSkill(skillId, unlockedSkills, hero.spendableXp);
              const isSword = skillId === 'crimson_iaido';
              const st = ELEMENT_STYLES[def.element];

              return (
                <div
                  key={skillId}
                  className={`flex flex-col justify-between rounded border p-3.5 ${
                    unlocked ? `${st.border} ${st.activeBg}` : 'border-[#d89c4a]/25 bg-[#1a110c]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className={`flex h-8 w-8 items-center justify-center rounded border ${st.badge}`}>
                        {isSword ? <Swords className="h-4 w-4" /> : <ElementIcon element={def.element} />}
                      </span>
                      <div>
                        <div className="text-[10px] font-bold tracking-wider text-[#ecc284] uppercase">
                          {isSword ? 'Dedicated Sword Art [R]' : 'Dedicated Magic Art [C]'}
                        </div>
                        <div className="font-display text-sm font-bold text-[#f5ebd8]">{def.name}</div>
                      </div>
                    </div>
                    <span className="font-mono-num shrink-0 rounded bg-white/8 px-2 py-0.5 text-[10px] font-semibold text-[#fdba74]">
                      {def.mpCost} MP · {Math.round(def.damageMultiplier * 100)}% ATK
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-[#d6c2a5]">{def.summary}</p>

                  <div className="mt-3 flex items-center justify-between border-t border-[#d89c4a]/15 pt-2 text-[11px]">
                    <span className="text-[#a89378]">
                      {unlocked
                        ? `Active on [${isSword ? 'R' : 'C'}] Button`
                        : isSword
                          ? 'Auto-awakens in Trial II or Lv.2'
                          : 'Auto-awakens during Trial II drill or Lv.3'}
                    </span>
                    {unlocked ? (
                      <span className="rounded border border-[#ecc284]/60 bg-[#362412] px-2.5 py-0.5 font-bold text-[#ecc284]">
                        Awakened
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!eligible}
                        onClick={() => onUnlockSkill(skillId)}
                        className={`rounded border px-3 py-1 font-bold ${
                          eligible
                            ? 'cursor-pointer border-[#b93228] bg-[#812420] text-[#f5ebd8] hover:bg-[#9c2b26]'
                            : 'cursor-not-allowed border-[#d89c4a]/15 bg-[#1b120d] text-[#7d6852]'
                        }`}
                      >
                        Unlock Early · {def.xpCost} XP
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 3 Elemental Skill Branches */}
          <div className="grid gap-4 lg:grid-cols-3">
            {SKILL_TREE_BRANCHES.map((branch) => (
              <section
                key={branch.branch}
                className="flex flex-col rounded border border-[#d89c4a]/20 bg-[#1a110c] p-4"
              >
                <div className="border-b border-[#d89c4a]/15 pb-3">
                  <h3 className="font-display text-sm font-bold tracking-wider text-[#f5ebd8] uppercase">
                    {branch.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#a89378]">{branch.subtitle}</p>
                </div>

                <div className="mt-4 flex flex-col gap-3">
                  {branch.skills.map((skillId, idx) => {
                    const def = SKILL_TREE_DEFINITIONS[skillId];
                    const unlocked = unlockedSkills.includes(skillId);
                    const equipped = equippedSkillId === skillId;
                    const eligible = canUnlockSkill(skillId, unlockedSkills, hero.spendableXp);
                    const prereqMissing =
                      !unlocked && def.prereqId !== null && !unlockedSkills.includes(def.prereqId);
                    const st = ELEMENT_STYLES[def.element];

                    return (
                      <div key={skillId} className="relative">
                        {idx > 0 && (
                          <div
                            aria-hidden="true"
                            className={`mx-auto -mt-3 mb-1 h-3 w-0.5 ${
                              unlocked || eligible ? 'bg-[#d4a359]/70' : 'bg-white/15'
                            }`}
                          />
                        )}

                        <div
                          className={`rounded border p-3.5 transition-colors ${
                            equipped
                              ? `${st.border} ${st.activeBg}`
                              : unlocked
                                ? 'border-[#d89c4a]/25 bg-[#231710]'
                                : eligible
                                  ? 'border-[#ecc284]/55 bg-[#24180f]'
                                  : 'border-[#d89c4a]/10 bg-[#120c09] opacity-75'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`flex h-7 w-7 items-center justify-center rounded border ${st.badge}`}
                              >
                                <ElementIcon element={def.element} />
                              </span>
                              <div>
                                <div className="text-[10px] font-bold tracking-wider text-[#a89378] uppercase">
                                  Tier {def.tier} · {def.element}
                                </div>
                                <div className="font-display text-sm font-bold text-[#f5ebd8]">
                                  {def.name}
                                </div>
                              </div>
                            </div>

                            <span className="font-mono-num shrink-0 rounded bg-white/8 px-2 py-0.5 text-[10px] font-semibold text-[#fdba74]">
                              {def.mpCost} MP
                            </span>
                          </div>

                          <p className="mt-2 text-xs leading-snug text-[#d6c2a5]">{def.summary}</p>

                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#d89c4a]/15 pt-2.5 text-[11px]">
                            <span className="font-mono-num text-[#a89378]">
                              {def.damageMultiplier > 0
                                ? `${Math.round(def.damageMultiplier * 100)}% ATK`
                                : `${def.durationSec}s Buff`}{' '}
                              · {def.cooldown.toFixed(1)}s CD
                            </span>

                            {equipped ? (
                              <span className="rounded border border-[#ecc284]/60 bg-[#362412] px-2.5 py-1 text-[11px] font-bold text-[#ecc284]">
                                Equipped [Q]
                              </span>
                            ) : unlocked ? (
                              <button
                                type="button"
                                onClick={() => onEquipSkill(skillId)}
                                className="cursor-pointer rounded border border-[#d89c4a]/35 bg-[#2c1e14] px-3 py-1 text-[11px] font-semibold text-[#f5ebd8] hover:border-[#ecc284] hover:bg-[#3b281a] whitespace-nowrap"
                              >
                                Equip [Q]
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!eligible}
                                onClick={() => onUnlockSkill(skillId)}
                                className={`rounded border px-3 py-1 text-[11px] font-bold whitespace-nowrap ${
                                  eligible
                                    ? 'cursor-pointer border-[#b93228] bg-[#812420] text-[#f5ebd8] hover:bg-[#9c2b26]'
                                    : 'cursor-not-allowed border-[#d89c4a]/15 bg-[#1b120d] text-[#7d6852]'
                                }`}
                              >
                                {prereqMissing
                                  ? `Needs ${SKILL_TREE_DEFINITIONS[def.prereqId!].name}`
                                  : `Unlock · ${def.xpCost} XP`}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
