"use client";

import { PLAYER_COLORS } from "@/lib/colors";
import type { Inventory, PieceSize, PlayerColor } from "@/lib/otrio";

interface PieceTrayProps {
  inventory: Inventory;
  color: PlayerColor;
  selectedSize: PieceSize | null;
  disabled: boolean;
  onSelect: (size: PieceSize) => void;
}

const SIZE_META: {
  size: PieceSize;
  label: string;
  shortcut: string;
  radius: number;
  strokeWidth: number;
  filled?: boolean;
}[] = [
  { size: "small", label: "Small", shortcut: "1", radius: 8, strokeWidth: 4, filled: true },
  { size: "medium", label: "Medium", shortcut: "2", radius: 13, strokeWidth: 4.5 },
  { size: "large", label: "Large", shortcut: "3", radius: 18, strokeWidth: 5 },
];

export function PieceTray({
  inventory,
  color,
  selectedSize,
  disabled,
  onSelect,
}: PieceTrayProps) {
  const theme = PLAYER_COLORS[color];

  return (
    <div className="mx-auto w-full max-w-[440px]">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          Your Pieces
        </span>
        <span className="text-[11px] text-slate-500 hidden sm:inline">
          Keys 1 · 2 · 3 to switch size
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        {SIZE_META.map((item) => {
          const count = inventory[item.size];
          const isEmpty = count <= 0;
          const isSelected = selectedSize === item.size && !isEmpty;

          return (
            <button
              key={item.size}
              type="button"
              disabled={disabled || isEmpty}
              onClick={() => onSelect(item.size)}
              className={[
                "relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-3 py-3 transition-all duration-150",
                isSelected
                  ? `${theme.bgSoft} ${theme.border} ring-2 ring-offset-2 ring-offset-[#0d1017] shadow-lg`
                  : "border-slate-800 bg-slate-900/70 hover:border-slate-700 hover:bg-slate-800/70",
                isEmpty || disabled
                  ? "opacity-45 cursor-not-allowed"
                  : "cursor-pointer",
              ].join(" ")}
              style={
                isSelected
                  ? { boxShadow: `0 0 24px -6px ${theme.glow}` }
                  : undefined
              }
            >
              <span className="absolute left-2.5 top-2 hidden sm:inline text-[10px] font-mono text-slate-500">
                {item.shortcut}
              </span>

              <svg viewBox="0 0 44 44" className="h-10 w-10" aria-hidden="true">
                <circle
                  cx="22"
                  cy="22"
                  r={item.radius}
                  fill={item.filled ? theme.fill : "none"}
                  stroke={theme.stroke}
                  strokeWidth={item.filled ? 2 : item.strokeWidth}
                />
              </svg>

              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-200">
                  {item.label}
                </span>
                <span
                  className={[
                    "rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
                    isEmpty
                      ? "bg-slate-800 text-slate-500"
                      : "bg-slate-800/90 text-slate-100",
                  ].join(" ")}
                >
                  ×{count}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function OpponentInventoryStrip({
  name,
  inventory,
  color,
}: {
  name: string;
  inventory: Inventory;
  color: PlayerColor;
}) {
  const theme = PLAYER_COLORS[color];
  return (
    <div className="mx-auto flex w-full max-w-[440px] items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/50 px-3.5 py-2 text-xs text-slate-400">
      <div className="flex items-center gap-2 truncate">
        <span className={`h-2.5 w-2.5 rounded-full ${theme.dot}`} />
        <span className="truncate font-medium text-slate-300">{name}</span>
        <span className="text-slate-500">remaining:</span>
      </div>
      <div className="flex items-center gap-3 tabular-nums">
        <span>
          S <strong className="text-slate-200">{inventory.small}</strong>
        </span>
        <span>
          M <strong className="text-slate-200">{inventory.medium}</strong>
        </span>
        <span>
          L <strong className="text-slate-200">{inventory.large}</strong>
        </span>
      </div>
    </div>
  );
}
