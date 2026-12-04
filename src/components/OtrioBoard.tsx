"use client";

import { useState } from "react";
import { PLAYER_COLORS } from "@/lib/colors";
import type {
  Board,
  MoveRecord,
  PieceSize,
  PlayerColor,
  PlayerId,
  WinInfo,
} from "@/lib/otrio";

interface OtrioBoardProps {
  board: Board;
  playerColors: Record<PlayerId, PlayerColor>;
  selectedSize: PieceSize | null;
  canPlay: boolean;
  myPlayerId: PlayerId | null;
  winInfo: WinInfo | null;
  lastMove: MoveRecord | null;
  onPlace: (cellIndex: number, size: PieceSize) => void;
}

const RING_GEOMETRY: Record<
  PieceSize,
  { radius: number; strokeWidth: number; filled?: boolean }
> = {
  large: { radius: 40, strokeWidth: 7.5 },
  medium: { radius: 26, strokeWidth: 7 },
  small: { radius: 11, strokeWidth: 6, filled: true },
};

export function OtrioBoard({
  board,
  playerColors,
  selectedSize,
  canPlay,
  myPlayerId,
  winInfo,
  lastMove,
  onPlace,
}: OtrioBoardProps) {
  const [hoveredCell, setHoveredCell] = useState<number | null>(null);

  const isWinningSlot = (cellIndex: number, size: PieceSize) => {
    if (!winInfo) return false;
    return winInfo.cells.some(
      (c) => c.cellIndex === cellIndex && c.size === size
    );
  };

  const myColorTheme = myPlayerId ? PLAYER_COLORS[playerColors[myPlayerId]] : null;

  return (
    <div className="relative mx-auto w-full max-w-[440px]">
      {/* Board frame */}
      <div className="rounded-3xl border border-slate-700/70 bg-gradient-to-b from-slate-800/90 to-slate-900/95 p-3 sm:p-4 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)]">
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
          {board.map((cell, cellIndex) => {
            const canPlaceHere =
              canPlay &&
              selectedSize !== null &&
              cell[selectedSize] === null;

            const isHovered = hoveredCell === cellIndex && canPlaceHere;
            const isLastMoveCell = lastMove?.cellIndex === cellIndex;

            return (
              <button
                key={cellIndex}
                type="button"
                disabled={!canPlaceHere}
                onClick={() => {
                  if (canPlaceHere && selectedSize) {
                    onPlace(cellIndex, selectedSize);
                  }
                }}
                onMouseEnter={() => setHoveredCell(cellIndex)}
                onMouseLeave={() => setHoveredCell(null)}
                aria-label={`Row ${Math.floor(cellIndex / 3) + 1}, Column ${(cellIndex % 3) + 1}${
                  canPlaceHere && selectedSize ? ` — place ${selectedSize} ring` : ""
                }`}
                className={[
                  "group relative aspect-square rounded-2xl border transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400",
                  "bg-gradient-to-br from-[#161a24] to-[#11141c] shadow-inner",
                  canPlaceHere
                    ? "cursor-pointer border-slate-700/80 hover:border-slate-500 hover:bg-[#1c2130]"
                    : "cursor-default border-slate-800/80",
                  isLastMoveCell && !winInfo
                    ? "ring-1 ring-slate-500/50"
                    : "",
                ].join(" ")}
              >
                <svg
                  viewBox="0 0 100 100"
                  className="h-full w-full p-1.5"
                  aria-hidden="true"
                >
                  {(["large", "medium", "small"] as PieceSize[]).map((size) => {
                    const owner = cell[size];
                    const geom = RING_GEOMETRY[size];
                    const isWin = isWinningSlot(cellIndex, size);
                    const isLast =
                      lastMove?.cellIndex === cellIndex &&
                      lastMove?.size === size;
                    const showGhost =
                      owner === null && isHovered && selectedSize === size;

                    // Base recessed groove
                    const groove = geom.filled ? (
                      <circle
                        cx="50"
                        cy="50"
                        r={geom.radius}
                        fill="#1e2433"
                        stroke="#283044"
                        strokeWidth="1.5"
                      />
                    ) : (
                      <circle
                        cx="50"
                        cy="50"
                        r={geom.radius}
                        fill="none"
                        stroke="#232a3b"
                        strokeWidth={geom.strokeWidth}
                      />
                    );

                    if (owner !== null) {
                      const theme = PLAYER_COLORS[playerColors[owner]];
                      const dimmed = winInfo !== null && !isWin;
                      return (
                        <g key={size}>
                          {groove}
                          <circle
                            cx="50"
                            cy="50"
                            r={geom.radius}
                            fill={geom.filled ? theme.fill : "none"}
                            stroke={theme.stroke}
                            strokeWidth={geom.filled ? 3 : geom.strokeWidth}
                            style={{
                              color: theme.stroke,
                              opacity: dimmed ? 0.32 : 1,
                              filter: isWin
                                ? `drop-shadow(0 0 8px ${theme.glow})`
                                : isLast
                                  ? `drop-shadow(0 0 4px ${theme.glow})`
                                  : undefined,
                            }}
                            className={[
                              "transition-opacity duration-300",
                              isLast ? "animate-ring-pop" : "",
                              isWin ? "animate-win-pulse" : "",
                            ].join(" ")}
                          />
                        </g>
                      );
                    }

                    if (showGhost && myColorTheme) {
                      return (
                        <g key={size}>
                          {groove}
                          <circle
                            cx="50"
                            cy="50"
                            r={geom.radius}
                            fill={geom.filled ? myColorTheme.fill : "none"}
                            stroke={myColorTheme.stroke}
                            strokeWidth={geom.filled ? 2.5 : geom.strokeWidth}
                            strokeDasharray={geom.filled ? undefined : "6 4"}
                            opacity={0.55}
                          />
                        </g>
                      );
                    }

                    return <g key={size}>{groove}</g>;
                  })}
                </svg>

                {/* Subtle indicator dot on the cell of the most recent move */}
                {isLastMoveCell && !winInfo && (
                  <span
                    className="pointer-events-none absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-slate-300/70"
                    title="Last move"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
