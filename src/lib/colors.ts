import type { PlayerColor } from "./otrio";

export interface ColorTheme {
  id: PlayerColor;
  label: string;
  stroke: string;
  fill: string;
  glow: string;
  bgSoft: string;
  border: string;
  text: string;
  dot: string;
}

export const PLAYER_COLORS: Record<PlayerColor, ColorTheme> = {
  coral: {
    id: "coral",
    label: "Coral",
    stroke: "#f43f5e",
    fill: "#fb7185",
    glow: "rgba(244, 63, 94, 0.55)",
    bgSoft: "bg-rose-500/15",
    border: "border-rose-500/40",
    text: "text-rose-400",
    dot: "bg-rose-500",
  },
  teal: {
    id: "teal",
    label: "Teal",
    stroke: "#14b8a6",
    fill: "#2dd4bf",
    glow: "rgba(20, 184, 166, 0.55)",
    bgSoft: "bg-teal-500/15",
    border: "border-teal-500/40",
    text: "text-teal-400",
    dot: "bg-teal-500",
  },
  amber: {
    id: "amber",
    label: "Amber",
    stroke: "#f59e0b",
    fill: "#fbbf24",
    glow: "rgba(245, 158, 11, 0.55)",
    bgSoft: "bg-amber-500/15",
    border: "border-amber-500/40",
    text: "text-amber-400",
    dot: "bg-amber-500",
  },
  violet: {
    id: "violet",
    label: "Violet",
    stroke: "#8b5cf6",
    fill: "#a78bfa",
    glow: "rgba(139, 92, 246, 0.55)",
    bgSoft: "bg-violet-500/15",
    border: "border-violet-500/40",
    text: "text-violet-400",
    dot: "bg-violet-500",
  },
};

export const COLOR_OPTIONS: ColorTheme[] = [
  PLAYER_COLORS.coral,
  PLAYER_COLORS.teal,
  PLAYER_COLORS.amber,
  PLAYER_COLORS.violet,
];
