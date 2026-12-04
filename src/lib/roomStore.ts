import crypto from "node:crypto";
import {
  checkWin,
  createEmptyBoard,
  createInitialInventories,
  getOpponent,
  hasAnyLegalMove,
  isValidMove,
  type ChatMessage,
  type PieceSize,
  type PlayerColor,
  type PlayerId,
  type PublicPlayer,
  type PublicRoomState,
} from "./otrio";

interface InternalPlayer extends PublicPlayer {
  token: string;
}

interface InternalRoom extends Omit<PublicRoomState, "players"> {
  players: {
    1: InternalPlayer | null;
    2: InternalPlayer | null;
  };
}

type RoomListener = (room: PublicRoomState) => void;

const ROOM_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const ROOM_TTL_SECONDS = 24 * 60 * 60;
const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_CHAT_MESSAGES = 100;
const MAX_CHAT_LENGTH = 300;

const globalStore = globalThis as unknown as {
  __otrioRooms?: Map<string, InternalRoom>;
  __otrioListeners?: Map<string, Set<RoomListener>>;
};

const memoryRooms = (globalStore.__otrioRooms ??= new Map<string, InternalRoom>());
const roomListeners = (globalStore.__otrioListeners ??= new Map<
  string,
  Set<RoomListener>
>());

function getRedisConfig(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url, token };
}

export function isRedisEnabled(): boolean {
  return getRedisConfig() !== null;
}

async function redisCommand(command: string[]): Promise<unknown> {
  const config = getRedisConfig();
  if (!config) {
    throw new Error("Redis is not configured.");
  }
  const res = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Upstash Redis error: ${res.status}`);
  }
  const data = (await res.json()) as { result?: unknown; error?: string };
  if (data.error) {
    throw new Error(data.error);
  }
  return data.result;
}

function redisKey(roomId: string): string {
  return `otrio:room:${roomId.toUpperCase()}`;
}

function pruneExpiredMemoryRooms() {
  const now = Date.now();
  for (const [id, room] of memoryRooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      memoryRooms.delete(id);
    }
  }
}

async function loadRoom(roomId: string): Promise<InternalRoom | null> {
  const normalized = roomId.trim().toUpperCase();
  if (!normalized) return null;

  if (isRedisEnabled()) {
    const raw = (await redisCommand(["GET", redisKey(normalized)])) as
      | string
      | null;
    if (!raw) return null;
    return JSON.parse(raw) as InternalRoom;
  }

  pruneExpiredMemoryRooms();
  return memoryRooms.get(normalized) ?? null;
}

async function saveRoom(room: InternalRoom): Promise<void> {
  room.updatedAt = Date.now();
  room.version += 1;

  if (isRedisEnabled()) {
    await redisCommand([
      "SET",
      redisKey(room.id),
      JSON.stringify(room),
      "EX",
      String(ROOM_TTL_SECONDS),
    ]);
  } else {
    memoryRooms.set(room.id, room);
  }

  broadcastRoom(toPublicRoom(room));
}

function broadcastRoom(publicRoom: PublicRoomState) {
  const listeners = roomListeners.get(publicRoom.id);
  if (!listeners || listeners.size === 0) return;
  for (const listener of listeners) {
    try {
      listener(publicRoom);
    } catch {
      // Ignore closed stream listeners
    }
  }
}

export function subscribeRoom(
  roomId: string,
  listener: RoomListener
): () => void {
  const id = roomId.trim().toUpperCase();
  let set = roomListeners.get(id);
  if (!set) {
    set = new Set();
    roomListeners.set(id, set);
  }
  set.add(listener);

  return () => {
    const current = roomListeners.get(id);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      roomListeners.delete(id);
    }
  };
}

export function toPublicRoom(room: InternalRoom): PublicRoomState {
  const strip = (p: InternalPlayer | null): PublicPlayer | null =>
    p
      ? {
          id: p.id,
          name: p.name,
          color: p.color,
          joinedAt: p.joinedAt,
        }
      : null;

  return {
    id: room.id,
    board: room.board,
    inventories: room.inventories,
    currentTurn: room.currentTurn,
    startingPlayer: room.startingPlayer,
    status: room.status,
    winner: room.winner,
    winInfo: room.winInfo,
    players: {
      1: strip(room.players[1]),
      2: strip(room.players[2]),
    },
    scores: room.scores,
    moves: room.moves,
    messages: room.messages ?? [],
    rematchRequests: room.rematchRequests,
    version: room.version,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

function generateRoomCode(): string {
  const bytes = crypto.randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

function generateToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

function sanitizeName(name: string | undefined, fallback: string): string {
  const trimmed = (name ?? "").trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : fallback;
}

function pickOpponentColor(hostColor: PlayerColor): PlayerColor {
  if (hostColor === "coral") return "teal";
  if (hostColor === "teal") return "coral";
  if (hostColor === "amber") return "violet";
  return "amber";
}

export async function createRoom(
  hostName?: string,
  hostColor: PlayerColor = "coral"
): Promise<{ room: PublicRoomState; playerId: PlayerId; token: string }> {
  let id = generateRoomCode();
  for (let attempts = 0; attempts < 5; attempts++) {
    const existing = await loadRoom(id);
    if (!existing) break;
    id = generateRoomCode();
  }

  const now = Date.now();
  const token = generateToken();
  const validColors: PlayerColor[] = ["coral", "teal", "amber", "violet"];
  const safeColor: PlayerColor = validColors.includes(hostColor)
    ? hostColor
    : "coral";

  const room: InternalRoom = {
    id,
    board: createEmptyBoard(),
    inventories: createInitialInventories(),
    currentTurn: 1,
    startingPlayer: 1,
    status: "waiting",
    winner: null,
    winInfo: null,
    players: {
      1: {
        id: 1,
        name: sanitizeName(hostName, "Player 1"),
        color: safeColor,
        token,
        joinedAt: now,
      },
      2: null,
    },
    scores: { 1: 0, 2: 0, draws: 0 },
    moves: [],
    messages: [],
    rematchRequests: [],
    version: 0,
    createdAt: now,
    updatedAt: now,
  };

  await saveRoom(room);
  return { room: toPublicRoom(room), playerId: 1, token };
}

export async function getRoom(roomId: string): Promise<PublicRoomState | null> {
  const room = await loadRoom(roomId);
  return room ? toPublicRoom(room) : null;
}

export async function identifyPlayer(
  roomId: string,
  token: string | null | undefined
): Promise<PlayerId | null> {
  if (!token) return null;
  const room = await loadRoom(roomId);
  if (!room) return null;
  if (room.players[1]?.token === token) return 1;
  if (room.players[2]?.token === token) return 2;
  return null;
}

export async function joinRoom(
  roomId: string,
  playerName?: string,
  existingToken?: string | null
): Promise<
  | {
      room: PublicRoomState;
      playerId: PlayerId | null;
      token: string | null;
      role: "player" | "spectator";
    }
  | { error: string; status: number }
> {
  const room = await loadRoom(roomId);
  if (!room) {
    return { error: "Game room not found.", status: 404 };
  }

  // Reconnect existing player if token matches
  if (existingToken) {
    if (room.players[1]?.token === existingToken) {
      if (playerName?.trim()) {
        room.players[1].name = sanitizeName(playerName, room.players[1].name);
        await saveRoom(room);
      }
      return {
        room: toPublicRoom(room),
        playerId: 1,
        token: existingToken,
        role: "player",
      };
    }
    if (room.players[2]?.token === existingToken) {
      if (playerName?.trim()) {
        room.players[2].name = sanitizeName(playerName, room.players[2].name);
        await saveRoom(room);
      }
      return {
        room: toPublicRoom(room),
        playerId: 2,
        token: existingToken,
        role: "player",
      };
    }
  }

  // Join as Player 2 if seat is open
  if (!room.players[2]) {
    const token = generateToken();
    const hostColor = room.players[1]?.color ?? "coral";
    room.players[2] = {
      id: 2,
      name: sanitizeName(playerName, "Player 2"),
      color: pickOpponentColor(hostColor),
      token,
      joinedAt: Date.now(),
    };
    if (room.status === "waiting") {
      room.status = "playing";
    }
    await saveRoom(room);
    return {
      room: toPublicRoom(room),
      playerId: 2,
      token,
      role: "player",
    };
  }

  // Otherwise join as spectator
  return {
    room: toPublicRoom(room),
    playerId: null,
    token: null,
    role: "spectator",
  };
}

export async function makeMove(
  roomId: string,
  token: string,
  cellIndex: number,
  size: PieceSize
): Promise<{ room: PublicRoomState } | { error: string; status: number }> {
  const room = await loadRoom(roomId);
  if (!room) {
    return { error: "Game room not found.", status: 404 };
  }

  const playerId: PlayerId | null =
    room.players[1]?.token === token
      ? 1
      : room.players[2]?.token === token
        ? 2
        : null;

  if (!playerId) {
    return { error: "Only active players can make a move.", status: 403 };
  }

  if (room.status === "waiting") {
    return { error: "Waiting for your friend to join first.", status: 400 };
  }

  if (room.status === "finished") {
    return { error: "This round has already ended.", status: 400 };
  }

  if (room.currentTurn !== playerId) {
    return { error: "It is not your turn.", status: 409 };
  }

  const check = isValidMove(room.board, room.inventories, playerId, cellIndex, size);
  if (!check.ok) {
    return { error: check.error, status: 400 };
  }

  // Apply move
  room.board[cellIndex][size] = playerId;
  room.inventories[playerId][size] -= 1;
  room.moves.push({
    player: playerId,
    cellIndex,
    size,
    moveNumber: room.moves.length + 1,
    timestamp: Date.now(),
  });

  // Evaluate win or draw
  const winInfo = checkWin(room.board, playerId);
  if (winInfo) {
    room.status = "finished";
    room.winner = playerId;
    room.winInfo = winInfo;
    room.scores[playerId] += 1;
    room.rematchRequests = [];
  } else {
    const nextPlayer = getOpponent(playerId);
    if (!hasAnyLegalMove(room.board, room.inventories[nextPlayer])) {
      room.status = "finished";
      room.winner = "draw";
      room.winInfo = null;
      room.scores.draws += 1;
      room.rematchRequests = [];
    } else {
      room.currentTurn = nextPlayer;
    }
  }

  await saveRoom(room);
  return { room: toPublicRoom(room) };
}

export async function requestRematch(
  roomId: string,
  token: string
): Promise<{ room: PublicRoomState } | { error: string; status: number }> {
  const room = await loadRoom(roomId);
  if (!room) {
    return { error: "Game room not found.", status: 404 };
  }

  const playerId: PlayerId | null =
    room.players[1]?.token === token
      ? 1
      : room.players[2]?.token === token
        ? 2
        : null;

  if (!playerId) {
    return { error: "Only players can request a rematch.", status: 403 };
  }

  if (room.status !== "finished") {
    return { error: "Rematch is only available after a game ends.", status: 400 };
  }

  if (!room.rematchRequests.includes(playerId)) {
    room.rematchRequests.push(playerId);
  }

  // Start new round as soon as both players agree
  if (room.rematchRequests.includes(1) && room.rematchRequests.includes(2)) {
    const nextStarter = getOpponent(room.startingPlayer);
    room.board = createEmptyBoard();
    room.inventories = createInitialInventories();
    room.startingPlayer = nextStarter;
    room.currentTurn = nextStarter;
    room.status = "playing";
    room.winner = null;
    room.winInfo = null;
    room.moves = [];
    room.rematchRequests = [];
  }

  await saveRoom(room);
  return { room: toPublicRoom(room) };
}

export async function sendChatMessage(
  roomId: string,
  token: string,
  text: string
): Promise<{ room: PublicRoomState } | { error: string; status: number }> {
  const room = await loadRoom(roomId);
  if (!room) {
    return { error: "Game room not found.", status: 404 };
  }

  const playerId: PlayerId | null =
    room.players[1]?.token === token
      ? 1
      : room.players[2]?.token === token
        ? 2
        : null;

  if (!playerId) {
    return { error: "Only active players can send chat messages.", status: 403 };
  }

  const trimmed = text.trim().slice(0, MAX_CHAT_LENGTH);
  if (!trimmed) {
    return { error: "Message cannot be empty.", status: 400 };
  }

  const sender = room.players[playerId]!;
  const message: ChatMessage = {
    id: crypto.randomBytes(8).toString("hex"),
    senderId: playerId,
    senderName: sender.name,
    senderColor: sender.color,
    text: trimmed,
    timestamp: Date.now(),
  };

  room.messages = [...(room.messages ?? []), message].slice(-MAX_CHAT_MESSAGES);

  await saveRoom(room);
  return { room: toPublicRoom(room) };
}
