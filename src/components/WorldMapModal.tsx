import React from 'react';
import { Check, Compass, Lock, Skull, Swords, X } from 'lucide-react';
import { getMapNodeStatus } from '../game/combatMath';
import { STAGE_CONFIGS, WORLD_MAP_NODES } from '../game/constants';
import type { HudSnapshot, StageId } from '../game/types';

interface RealmMapCanvasProps {
  unlockedStageIndex: number;
  completedStages: StageId[];
  currentStageId?: StageId;
  onSelectStage: (id: StageId) => void;
  compact?: boolean;
}

export const RealmMapCanvas: React.FC<RealmMapCanvasProps> = ({
  unlockedStageIndex,
  completedStages,
  currentStageId,
  onSelectStage,
  compact = false,
}) => {
  return (
    <div
      className={`relative w-full overflow-hidden rounded border border-[#d89c4a]/45 bg-[#150e0a] shadow-2xl ${
        compact ? 'h-56' : 'h-[360px] sm:h-[410px]'
      }`}
    >
      {/* Illustrated Golden-Hour Autumn Terrain & Contour SVG Backdrop */}
      <svg
        viewBox="0 0 800 440"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="mapGlow" cx="50%" cy="48%" r="65%">
            <stop offset="0%" stopColor="#2e2017" />
            <stop offset="65%" stopColor="#1b120d" />
            <stop offset="100%" stopColor="#100a07" />
          </radialGradient>
          <linearGradient id="trailGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ecc284" />
            <stop offset="60%" stopColor="#c86428" />
            <stop offset="100%" stopColor="#9e2b24" />
          </linearGradient>
        </defs>

        <rect width="800" height="440" fill="url(#mapGlow)" />

        {/* Topographic Contour Rings */}
        <ellipse cx="145" cy="318" rx="145" ry="95" fill="none" stroke="#d89c4a" strokeOpacity="0.14" strokeWidth="1.2" />
        <ellipse cx="145" cy="318" rx="105" ry="68" fill="none" stroke="#d89c4a" strokeOpacity="0.18" strokeWidth="1" />
        <ellipse cx="320" cy="215" rx="135" ry="90" fill="none" stroke="#a89378" strokeOpacity="0.12" strokeWidth="1" />
        <ellipse cx="670" cy="130" rx="145" ry="105" fill="none" stroke="#9e2b24" strokeOpacity="0.2" strokeWidth="1.4" />
        <ellipse cx="670" cy="130" rx="98" ry="70" fill="none" stroke="#c86428" strokeOpacity="0.26" strokeWidth="1.2" />

        {/* Golden-Haze Mountain Ridge Silhouettes */}
        <path
          d="M0 140 L75 78 L148 118 L225 56 L305 112 L385 68 L475 110 L555 48 L645 96 L735 34 L800 84 L800 0 L0 0 Z"
          fill="#261b14"
          fillOpacity="0.65"
        />
        <path
          d="M420 440 L510 355 L600 398 L700 315 L800 375 L800 440 Z"
          fill="#1b110c"
          fillOpacity="0.65"
        />

        {/* Map Compass Rose Watermark */}
        <g transform="translate(82, 74)" opacity="0.32">
          <circle cx="0" cy="0" r="24" fill="none" stroke="#ecc284" strokeWidth="1.2" />
          <path d="M0 -28 L5 -5 L28 0 L5 5 L0 28 L-5 5 L-28 0 L-5 -5 Z" fill="#ecc284" />
        </g>

        {/* Winding Dirt Pilgrim Road Connecting the 4 Circular Stage Nodes */}
        <path
          d="M 128 317 Q 220 280, 312 211 T 496 273 Q 590 230, 672 132"
          fill="none"
          stroke="#4d3829"
          strokeOpacity="0.65"
          strokeWidth="6"
          strokeDasharray="10 8"
        />

        {/* Illuminated Progress Segments */}
        {unlockedStageIndex >= 1 && (
          <path
            d="M 128 317 Q 220 280, 312 211"
            fill="none"
            stroke="url(#trailGrad)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        )}
        {unlockedStageIndex >= 2 && (
          <path
            d="M 312 211 Q 405 150, 496 273"
            fill="none"
            stroke="url(#trailGrad)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        )}
        {unlockedStageIndex >= 3 && (
          <path
            d="M 496 273 Q 590 230, 672 132"
            fill="none"
            stroke="url(#trailGrad)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        )}
      </svg>

      {/* Map Header Legend */}
      <div className="relative z-10 flex items-center justify-between border-b border-[#d89c4a]/20 bg-[#120c09]/85 px-4 py-2 text-[11px]">
        <div className="flex items-center gap-2 font-display font-bold tracking-wider text-[#ecc284] uppercase">
          <Compass className="h-3.5 w-3.5" />
          <span>Realm of Kurosawa · Chapter I</span>
        </div>
        <div className="hidden items-center gap-3 text-[10px] text-[#d6c2a5] sm:flex">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#84a93c]" /> Cleared
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#ecc284]" /> Unlocked
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#4d3829]" /> Locked
          </span>
        </div>
      </div>

      {/* Circular Level Nodes */}
      <div className="relative z-10 h-[calc(100%-34px)] w-full">
        {WORLD_MAP_NODES.map((node) => {
          const status = getMapNodeStatus(node.id, unlockedStageIndex, completedStages);
          const locked = status === 'locked';
          const completed = status === 'completed';
          const isCurrent = currentStageId === node.id;
          const isBossNode = node.id === 'dungeon';
          const cfg = STAGE_CONFIGS[node.id];

          return (
            <div
              key={node.id}
              style={{ left: `${node.xPct}%`, top: `${node.yPct}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            >
              <button
                type="button"
                disabled={locked}
                data-map-node={node.id}
                aria-label={`${cfg.title} (${status})`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!locked) onSelectStage(node.id);
                }}
                className={`group relative flex flex-col items-center justify-center rounded-full border-2 transition-transform duration-150 ${
                  compact ? 'h-14 w-14' : 'h-18 w-18 sm:h-20 sm:w-20'
                } ${
                  locked
                    ? 'cursor-not-allowed border-[#d89c4a]/20 bg-[#18100b]/92 text-[#7d6852] opacity-75'
                    : completed
                      ? 'cursor-pointer border-[#84a93c] bg-[#1e2612] text-[#ecfccb] shadow-[0_0_20px_rgba(132,169,60,0.28)] hover:scale-105'
                      : isBossNode
                        ? 'cursor-pointer border-[#b93228] bg-[#361310] text-[#fef2f2] shadow-[0_0_24px_rgba(185,50,40,0.42)] hover:scale-105'
                        : 'cursor-pointer border-[#ecc284] bg-[#2c1e12] text-[#fef3c7] shadow-[0_0_22px_rgba(236,194,132,0.35)] hover:scale-105'
                } ${isCurrent ? 'ring-2 ring-[#f5ebd8]/80 ring-offset-2 ring-offset-[#150e0a]' : ''}`}
              >
                {locked ? (
                  <Lock className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
                ) : isBossNode ? (
                  <Skull className={compact ? 'h-4 w-4 text-[#f87171]' : 'h-5 w-5 text-[#f87171]'} />
                ) : (
                  <Swords className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
                )}
                <span className="font-display mt-0.5 text-[11px] font-extrabold tracking-wider uppercase">
                  {node.nodeNumber}
                </span>

                {completed && (
                  <span
                    className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#283315] bg-[#84a93c] text-[#141a09]"
                    title="Completed — Click to Replay"
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
              </button>

              {/* Node Title Plaque */}
              <div
                className={`mt-1.5 rounded border px-2 py-0.5 text-center shadow-lg ${
                  locked
                    ? 'border-[#d89c4a]/15 bg-[#120c09]/90 text-[#7d6852]'
                    : completed
                      ? 'border-[#84a93c]/50 bg-[#181f0f]/95 text-[#ecfccb]'
                      : 'border-[#d89c4a]/50 bg-[#1a110b]/95 text-[#f5ebd8]'
                }`}
              >
                <div className="font-display text-[11px] font-bold whitespace-nowrap">
                  {node.shortTitle} · {cfg.difficulty === 'Chapter 1 Dungeon' ? 'Boss' : cfg.difficulty}
                </div>
                {!compact && (
                  <div className="text-[9px] text-[#a89378] whitespace-nowrap">
                    {locked ? 'Locked' : completed ? 'Replay Available' : 'Click Circle to Enter'}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface WorldMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onSelectStage: (id: StageId) => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  hud,
  onClose,
  onSelectStage,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c0705]/92 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Realm Map"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded border border-[#d89c4a]/45 bg-[#150e0a] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#d89c4a]/20 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-[#f5ebd8] uppercase">
              Kurosawa Realm Map
            </h2>
            <p className="text-xs text-[#a89378]">
              Select any completed or unlocked circular region node to travel there. Locked realms unseal after victory.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Realm Map"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded border border-[#d89c4a]/25 bg-[#241811] text-[#f3e9d8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-4">
          <RealmMapCanvas
            unlockedStageIndex={hud.unlockedStageIndex}
            completedStages={hud.completedStages}
            currentStageId={hud.stageId}
            onSelectStage={(id) => {
              onClose();
              onSelectStage(id);
            }}
          />

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {WORLD_MAP_NODES.map((node) => {
              const status = getMapNodeStatus(
                node.id,
                hud.unlockedStageIndex,
                hud.completedStages
              );
              const locked = status === 'locked';
              return (
                <div
                  key={node.id}
                  className={`rounded border p-3 text-xs ${
                    locked
                      ? 'border-[#d89c4a]/15 bg-[#110b08] opacity-60'
                      : 'border-[#d89c4a]/35 bg-[#1f150f]'
                  }`}
                >
                  <div className="font-display font-bold text-[#ecc284]">
                    {node.shortTitle} · {node.regionName}
                  </div>
                  <div className="mt-1 text-[11px] text-[#d6c2a5]">{node.rewardSummary}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
