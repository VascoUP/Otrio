export type PlayerId = 1 | 2;
export type PieceSize = "small" | "medium" | "large";
export type PlayerColor = "coral" | "teal" | "amber" | "violet";

export const PIECE_SIZES: readonly PieceSize[] = ["small", "medium", "large"] as const;

export interface Cell {
  small: PlayerId | null;
  medium: PlayerId | null;
  large: PlayerId | null;
}

export type Board = Cell[];

export interface Inventory {
  small: number;
  medium: number;
  large: number;
}

export type WinType = "same-size" | "ascending" | "descending" | "concentric";

export interface WinCell {
  cellIndex: number;
  size: PieceSize;
}

export interface WinInfo {
  winner: PlayerId;
  type: WinType;
  cells: WinCell[];
}

export interface MoveRecord {
  player: PlayerId;
  cellIndex: number;
  size: PieceSize;
  moveNumber: number;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  senderId: PlayerId;
  senderName: string;
  senderColor: PlayerColor;
  text: string;
  timestamp: number;
}

export interface PublicPlayer {
  id: PlayerId;
  name: string;
  color: PlayerColor;
  joinedAt: number;
}

export interface PublicRoomState {
  id: string;
  board: Board;
  inventories: Record<PlayerId, Inventory>;
  currentTurn: PlayerId;
  startingPlayer: PlayerId;
  status: "waiting" | "playing" | "finished";
  winner: PlayerId | "draw" | null;
  winInfo: WinInfo | null;
  players: {
    1: PublicPlayer | null;
    2: PublicPlayer | null;
  };
  scores: {
    1: number;
    2: number;
    draws: number;
  };
  moves: MoveRecord[];
  messages: ChatMessage[];
  rematchRequests: PlayerId[];
  version: number;
  createdAt: number;
  updatedAt: number;
}

export const WIN_LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createEmptyBoard(): Board {
  return Array.from({ length: 9 }, () => ({
    small: null,
    medium: null,
    large: null,
  }));
}

export function createInitialInventory(): Inventory {
  return { small: 3, medium: 3, large: 3 };
}

export function createInitialInventories(): Record<PlayerId, Inventory> {
  return {
    1: createInitialInventory(),
    2: createInitialInventory(),
  };
}

export function cloneBoard(board: Board): Board {
  return board.map((cell) => ({ ...cell }));
}

export function checkWin(board: Board, player: PlayerId): WinInfo | null {
  // 1. Concentric (all 3 sizes in the same cell)
  for (let i = 0; i < 9; i++) {
    const cell = board[i];
    if (cell.small === player && cell.medium === player && cell.large === player) {
      return {
        winner: player,
        type: "concentric",
        cells: [
          { cellIndex: i, size: "small" },
          { cellIndex: i, size: "medium" },
          { cellIndex: i, size: "large" },
        ],
      };
    }
  }

  // 2. Same size in a row/col/diag
  for (const [a, b, c] of WIN_LINES) {
    for (const size of PIECE_SIZES) {
      if (
        board[a][size] === player &&
        board[b][size] === player &&
        board[c][size] === player
      ) {
        return {
          winner: player,
          type: "same-size",
          cells: [
            { cellIndex: a, size },
            { cellIndex: b, size },
            { cellIndex: c, size },
          ],
        };
      }
    }
  }

  // 3. Ascending (small -> medium -> large) in a line
  for (const [a, b, c] of WIN_LINES) {
    if (
      board[a].small === player &&
      board[b].medium === player &&
      board[c].large === player
    ) {
      return {
        winner: player,
        type: "ascending",
        cells: [
          { cellIndex: a, size: "small" },
          { cellIndex: b, size: "medium" },
          { cellIndex: c, size: "large" },
        ],
      };
    }
  }

  // 4. Descending (large -> medium -> small) in a line
  for (const [a, b, c] of WIN_LINES) {
    if (
      board[a].large === player &&
      board[b].medium === player &&
      board[c].small === player
    ) {
      return {
        winner: player,
        type: "descending",
        cells: [
          { cellIndex: a, size: "large" },
          { cellIndex: b, size: "medium" },
          { cellIndex: c, size: "small" },
        ],
      };
    }
  }

  return null;
}

export function hasAnyLegalMove(board: Board, inventory: Inventory): boolean {
  for (const size of PIECE_SIZES) {
    if (inventory[size] > 0) {
      for (let i = 0; i < 9; i++) {
        if (board[i][size] === null) {
          return true;
        }
      }
    }
  }
  return false;
}

export function isValidMove(
  board: Board,
  inventories: Record<PlayerId, Inventory>,
  player: PlayerId,
  cellIndex: number,
  size: PieceSize
): { ok: true } | { ok: false; error: string } {
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex > 8) {
    return { ok: false, error: "Invalid cell index." };
  }
  if (!PIECE_SIZES.includes(size)) {
    return { ok: false, error: "Invalid piece size." };
  }
  if (inventories[player][size] <= 0) {
    return { ok: false, error: `No ${size} pieces remaining.` };
  }
  if (board[cellIndex][size] !== null) {
    return { ok: false, error: "That ring slot is already occupied." };
  }
  return { ok: true };
}

export function describeWinType(winInfo: WinInfo): string {
  switch (winInfo.type) {
    case "concentric":
      return "Concentric Bullseye";
    case "same-size": {
      const size = winInfo.cells[0]?.size ?? "same";
      return `Three ${size.charAt(0).toUpperCase() + size.slice(1)} in a Row`;
    }
    case "ascending":
    case "descending":
      return "Ordered Sequence (S-M-L)";
  }
}

export function getOpponent(player: PlayerId): PlayerId {
  return player === 1 ? 2 : 1;
}
