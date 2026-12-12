import React from 'react';
import { Crown, Shield, Shirt, Sparkles, X } from 'lucide-react';
import { ASSET_PATHS, GEAR_CATALOG } from '../game/constants';
import type { GearId, GearItem, GearSlot, HudSnapshot } from '../game/types';

interface InventoryModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onEquipGear: (id: GearId) => void;
}

const RARITY_BADGE: Record<GearItem['rarity'], string> = {
  Common: 'border-[#d89c4a]/25 bg-[#241912] text-[#d6c2a5]',
  Rare: 'border-[#c86428]/55 bg-[#331a0e] text-[#fed7aa]',
  Epic: 'border-[#b93228]/60 bg-[#361310] text-[#fca5a5]',
  Legendary: 'border-[#ecc284]/65 bg-[#382611] text-[#fde68a]',
};

const SLOT_SECTIONS: Array<{
  slot: GearSlot;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    slot: 'hat',
    title: 'Hats & Visors',
    subtitle: 'Visible headgear worn into trials & dungeon',
    icon: <Crown className="h-4 w-4 text-[#ecc284]" />,
  },
  {
    slot: 'coat',
    title: 'Coats & Cloaks',
    subtitle: 'Reinforced haori coats granting HP, DEF & ATK',
    icon: <Shirt className="h-4 w-4 text-[#fdba74]" />,
  },
  {
    slot: 'charm',
    title: 'Battle Charms',
    subtitle: 'Armguards & sacred bells found in Treasure Chests',
    icon: <Sparkles className="h-4 w-4 text-[#fca5a5]" />,
  },
];

export const InventoryModal: React.FC<InventoryModalProps> = ({
  hud,
  onClose,
  onEquipGear,
}) => {
  const allGear = Object.values(GEAR_CATALOG);
  const { hero, gearBonuses, unlockedGear, equippedGear } = hud;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c0705]/92 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Armory and Battle Gear"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded border border-[#d89c4a]/45 bg-[#150e0a] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#d89c4a]/20 px-6 py-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-10 shrink-0 overflow-hidden rounded border border-[#d89c4a]/60 bg-[#241811]">
              <img
                src={ASSET_PATHS.heroPortrait}
                alt="Ren of House Kurosawa"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-[#f5ebd8] uppercase">
                Ren’s Armory & Itinerary
              </h2>
              <p className="text-xs text-[#a89378]">
                Treasure Chests drop Hats, Coats, and Charms that visibly upgrade Ren and strengthen combat stats.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Armory"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#d89c4a]/25 bg-[#241811] text-[#f3e9d8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-5">
          {/* Total Effective Combat Stats Strip */}
          <div className="grid grid-cols-2 gap-2.5 rounded border border-[#d89c4a]/20 bg-[#1e140e] p-3.5 sm:grid-cols-6 text-center">
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Attack</div>
              <div className="font-mono-num text-sm font-bold text-[#f5ebd8]">
                {hero.attack}{' '}
                {gearBonuses.attackBonus > 0 && (
                  <span className="text-[11px] text-[#a3e635]">(+{gearBonuses.attackBonus})</span>
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Max HP</div>
              <div className="font-mono-num text-sm font-bold text-[#fca5a5]">
                {hero.maxHp}{' '}
                {gearBonuses.maxHpBonus > 0 && (
                  <span className="text-[11px] text-[#a3e635]">(+{gearBonuses.maxHpBonus})</span>
                )}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Max MP</div>
              <div className="font-mono-num text-sm font-bold text-[#fdba74]">{hero.maxMp}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Stamina</div>
              <div className="font-mono-num text-sm font-bold text-[#bef264]">{hero.maxStamina}</div>
            </div>
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Armor DEF</div>
              <div className="font-mono-num flex items-center justify-center gap-1 text-sm font-bold text-[#ecc284]">
                <Shield className="h-3.5 w-3.5" />
                {Math.round(gearBonuses.defenseReduction * 100)}%
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#a89378] uppercase">Move Speed</div>
              <div className="font-mono-num text-sm font-bold text-[#a3e635]">
                {Math.round(gearBonuses.moveSpeedMult * 100)}%
              </div>
            </div>
          </div>

          {/* 3 Gear Slot Columns */}
          <div className="grid gap-4 lg:grid-cols-3">
            {SLOT_SECTIONS.map((sec) => {
              const items = allGear.filter((g) => g.slot === sec.slot);
              return (
                <section
                  key={sec.slot}
                  className="flex flex-col rounded border border-[#d89c4a]/20 bg-[#1a110c] p-4"
                >
                  <div className="flex items-center gap-2 border-b border-[#d89c4a]/15 pb-3">
                    {sec.icon}
                    <div>
                      <h3 className="font-display text-sm font-bold tracking-wider text-[#f5ebd8] uppercase">
                        {sec.title}
                      </h3>
                      <p className="text-[11px] text-[#a89378]">{sec.subtitle}</p>
                    </div>
                  </div>

                  <div className="mt-3.5 flex flex-col gap-3">
                    {items.map((item) => {
                      const unlocked = unlockedGear.includes(item.id);
                      const isEquipped =
                        equippedGear[item.slot] === item.id;

                      return (
                        <div
                          key={item.id}
                          className={`rounded border p-3 transition-colors ${
                            isEquipped
                              ? 'border-[#ecc284] bg-[#2a1d11]'
                              : unlocked
                                ? 'border-[#d89c4a]/25 bg-[#231710]'
                                : 'border-[#d89c4a]/10 bg-[#120c09] opacity-60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-display text-sm font-bold text-[#f5ebd8]">
                                {item.name}
                              </div>
                              <span
                                className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  RARITY_BADGE[item.rarity]
                                }`}
                              >
                                {item.rarity}
                              </span>
                            </div>

                            {isEquipped ? (
                              <span className="rounded border border-[#ecc284]/60 bg-[#362412] px-2.5 py-1 text-[11px] font-bold text-[#ecc284]">
                                Equipped
                              </span>
                            ) : unlocked ? (
                              <button
                                type="button"
                                onClick={() => onEquipGear(item.id)}
                                className="cursor-pointer rounded border border-[#d89c4a]/35 bg-[#2c1e14] px-3 py-1 text-[11px] font-semibold text-[#f5ebd8] hover:border-[#ecc284] hover:bg-[#3b281a] whitespace-nowrap"
                              >
                                Equip
                              </button>
                            ) : (
                              <span className="rounded border border-[#d89c4a]/15 bg-[#1b120d] px-2 py-1 text-[10px] font-medium text-[#7d6852] whitespace-nowrap">
                                Chest Loot
                              </span>
                            )}
                          </div>

                          <p className="mt-2 text-xs leading-snug text-[#d6c2a5]">{item.summary}</p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
