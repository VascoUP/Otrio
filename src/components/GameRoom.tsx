"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  HelpCircle,
  Home,
  MessageCircle,
  RotateCcw,
  Share2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { PLAYER_COLORS } from "@/lib/colors";
import {
  describeWinType,
  getOpponent,
  PIECE_SIZES,
  type PieceSize,
  type PlayerColor,
  type PlayerId,
  type PublicRoomState,
} from "@/lib/otrio";
import {
  playChatSound,
  playJoinSound,
  playPlaceSound,
  playWinSound,
} from "@/lib/sound";
import { ChatPanel } from "@/components/ChatPanel";
import { OtrioBoard } from "@/components/OtrioBoard";
import { OpponentInventoryStrip, PieceTray } from "@/components/PieceTray";
import { RulesCard } from "@/components/RulesCard";

interface StoredSeat {
  token: string;
  playerId: PlayerId;
}

function loadStoredSeat(roomId: string): StoredSeat | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`otrio:seat:${roomId.toUpperCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSeat>;
    if (
      typeof parsed.token === "string" &&
      (parsed.playerId === 1 || parsed.playerId === 2)
    ) {
      return { token: parsed.token, playerId: parsed.playerId };
    }
  } catch {
    // ignore
  }
  return null;
}

function saveStoredSeat(roomId: string, seat: StoredSeat) {
  try {
    localStorage.setItem(
      `otrio:seat:${roomId.toUpperCase()}`,
      JSON.stringify(seat)
    );
  } catch {
    // ignore
  }
}

export function GameRoom({ roomId }: { roomId: string }) {
  const normalizedRoomId = roomId.toUpperCase();

  const [room, setRoom] = useState<PublicRoomState | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [seat, setSeat] = useState<StoredSeat | null>(null);
  const [isSpectator, setIsSpectator] = useState(false);
  const [joinName, setJoinName] = useState("");
  const [joining, setJoining] = useState(false);

  const [selectedSize, setSelectedSize] = useState<PieceSize | null>("medium");
  const [submittingMove, setSubmittingMove] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [connected, setConnected] = useState(false);
  const [copied, setCopied] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [sendingChat, setSendingChat] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);

  const prevRoomRef = useRef<PublicRoomState | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const seatRef = useRef<StoredSeat | null>(seat);
  seatRef.current = seat;
  const mobileChatOpenRef = useRef(mobileChatOpen);
  mobileChatOpenRef.current = mobileChatOpen;

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/game/${normalizedRoomId}`
      : `/game/${normalizedRoomId}`;

  // Initial load & seat recovery
  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      setNotFound(false);

      const saved = loadStoredSeat(normalizedRoomId);
      const headers: HeadersInit = {};
      if (saved?.token) {
        headers["x-player-token"] = saved.token;
      }

      try {
        const res = await fetch(`/api/rooms/${normalizedRoomId}`, {
          headers,
          cache: "no-store",
        });

        if (res.status === 404) {
          if (!cancelled) {
            setNotFound(true);
            setLoading(false);
          }
          return;
        }

        if (!res.ok) {
          throw new Error("Failed to load room");
        }

        const data = (await res.json()) as {
          room: PublicRoomState;
          playerId: PlayerId | null;
        };

        if (cancelled) return;

        setRoom(data.room);
        prevRoomRef.current = data.room;

        if (data.playerId && saved?.token) {
          setSeat({ token: saved.token, playerId: data.playerId });
          setIsSpectator(false);
        } else if (data.room.players[2] !== null) {
          setSeat(null);
          setIsSpectator(true);
        } else {
          setSeat(null);
          setIsSpectator(false);
        }
      } catch {
        if (!cancelled) {
          setActionError("Could not connect to the game server.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [normalizedRoomId]);

  // Live SSE updates
  useEffect(() => {
    if (notFound || loading) return;

    const source = new EventSource(`/api/rooms/${normalizedRoomId}/stream`);

    source.onopen = () => {
      setConnected(true);
    };

    source.addEventListener("state", (event) => {
      try {
        const incoming = JSON.parse(
          (event as MessageEvent).data
        ) as PublicRoomState;

        setRoom((current) => {
          if (current && incoming.version < current.version) {
            return current;
          }

          // Audio & unread feedback for state transitions
          if (current) {
            const prevMsgCount = current.messages?.length ?? 0;
            const nextMessages = incoming.messages ?? [];
            const addedCount = nextMessages.length - prevMsgCount;

            if (addedCount > 0) {
              const latestMsg = nextMessages[nextMessages.length - 1];
              const isFromOther =
                !seatRef.current || latestMsg?.senderId !== seatRef.current.playerId;

              if (isFromOther) {
                if (!mobileChatOpenRef.current) {
                  setUnreadChat((c) => c + addedCount);
                }
                if (!mutedRef.current) {
                  playChatSound();
                }
              }
            }

            if (!mutedRef.current) {
              if (!current.players[2] && incoming.players[2]) {
                playJoinSound();
              } else if (
                current.status !== "finished" &&
                incoming.status === "finished" &&
                incoming.winner !== "draw"
              ) {
                playWinSound();
              } else if (incoming.moves.length > current.moves.length) {
                const latest = incoming.moves[incoming.moves.length - 1];
                if (latest) {
                  playPlaceSound(latest.size);
                }
              }
            }
          }

          prevRoomRef.current = incoming;
          return incoming;
        });
      } catch {
        // Ignore malformed SSE frames
      }
    });

    source.onerror = () => {
      setConnected(false);
    };

    return () => {
      source.close();
      setConnected(false);
    };
  }, [normalizedRoomId, notFound, loading]);

  // Keep selectedSize valid whenever player's inventory changes
  const myInventory = useMemo(() => {
    if (!room || !seat) return null;
    return room.inventories[seat.playerId];
  }, [room, seat]);

  useEffect(() => {
    if (!myInventory) return;
    if (selectedSize && myInventory[selectedSize] > 0) return;
    const nextAvailable =
      PIECE_SIZES.find((s) => myInventory[s] > 0) ?? null;
    setSelectedSize(nextAvailable);
  }, [myInventory, selectedSize]);

  // Keyboard shortcuts 1 / 2 / 3 for piece sizes
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (!myInventory) return;
      if (e.key === "1" && myInventory.small > 0) setSelectedSize("small");
      if (e.key === "2" && myInventory.medium > 0) setSelectedSize("medium");
      if (e.key === "3" && myInventory.large > 0) setSelectedSize("large");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [myInventory]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoining(true);
    setActionError(null);

    try {
      const res = await fetch(`/api/rooms/${normalizedRoomId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: joinName.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        room?: PublicRoomState;
        playerId?: PlayerId | null;
        token?: string | null;
        role?: "player" | "spectator";
        error?: string;
      };

      if (!res.ok || !data.room) {
        throw new Error(data.error || "Could not join room.");
      }

      setRoom(data.room);
      if (data.playerId && data.token) {
        const newSeat = { token: data.token, playerId: data.playerId };
        setSeat(newSeat);
        saveStoredSeat(normalizedRoomId, newSeat);
        setIsSpectator(false);
        if (!muted) playJoinSound();
      } else {
        setIsSpectator(true);
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to join room."
      );
    } finally {
      setJoining(false);
    }
  };

  const handlePlace = useCallback(
    async (cellIndex: number, size: PieceSize) => {
      if (!seat || !room || submittingMove) return;
      setSubmittingMove(true);
      setActionError(null);

      try {
        const res = await fetch(`/api/rooms/${normalizedRoomId}/move`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: seat.token,
            cellIndex,
            size,
          }),
        });
        const data = (await res.json()) as {
          room?: PublicRoomState;
          error?: string;
        };

        if (!res.ok || !data.room) {
          throw new Error(data.error || "Move rejected.");
        }

        if (!muted) {
          if (data.room.status === "finished" && data.room.winner !== "draw") {
            playWinSound();
          } else {
            playPlaceSound(size);
          }
        }
        setRoom(data.room);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : "Move failed.");
      } finally {
        setSubmittingMove(false);
      }
    },
    [seat, room, submittingMove, normalizedRoomId, muted]
  );

  const handleRematch = async () => {
    if (!seat) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/rooms/${normalizedRoomId}/rematch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: seat.token }),
      });
      const data = (await res.json()) as {
        room?: PublicRoomState;
        error?: string;
      };
      if (!res.ok || !data.room) {
        throw new Error(data.error || "Could not request rematch.");
      }
      setRoom(data.room);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Rematch request failed."
      );
    }
  };

  const handleSendChat = useCallback(
    async (text: string): Promise<boolean> => {
      if (!seat || sendingChat) return false;
      setSendingChat(true);
      setActionError(null);
      try {
        const res = await fetch(`/api/rooms/${normalizedRoomId}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: seat.token, text }),
        });
        const data = (await res.json()) as {
          room?: PublicRoomState;
          error?: string;
        };
        if (!res.ok || !data.room) {
          throw new Error(data.error || "Could not send message.");
        }
        setRoom(data.room);
        return true;
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : "Could not send message."
        );
        return false;
      } finally {
        setSendingChat(false);
      }
    },
    [seat, sendingChat, normalizedRoomId]
  );

  const copyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback prompt
      window.prompt("Copy this link and send it to your friend:", inviteUrl);
    }
  };

  const shareInviteLink = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "Play Otrio with me!",
          text: "Join my Otrio game room:",
          url: inviteUrl,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to copy
      }
    }
    await copyInviteLink();
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-slate-700 border-t-rose-400" />
          <span className="text-sm">Loading game room {normalizedRoomId}...</span>
        </div>
      </main>
    );
  }

  if (notFound || !room) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-2xl space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <X className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-white">Room Not Found</h1>
            <p className="text-sm text-slate-400">
              Room <span className="font-mono text-slate-200">{normalizedRoomId}</span>{" "}
              doesn&apos;t exist or has expired.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-400 transition-colors"
          >
            <Home className="h-4 w-4" />
            Create a New Game
          </Link>
        </div>
      </main>
    );
  }

  const playerColors: Record<PlayerId, PlayerColor> = {
    1: room.players[1]?.color ?? "coral",
    2: room.players[2]?.color ?? "teal",
  };

  const p1 = room.players[1];
  const p2 = room.players[2];
  const p1Theme = PLAYER_COLORS[playerColors[1]];
  const p2Theme = PLAYER_COLORS[playerColors[2]];

  const needsToJoin = !seat && !isSpectator && !p2;
  const isMyTurn =
    seat !== null &&
    room.status === "playing" &&
    room.currentTurn === seat.playerId;

  const lastMove =
    room.moves.length > 0 ? room.moves[room.moves.length - 1] : null;

  const opponentId: PlayerId | null = seat ? getOpponent(seat.playerId) : null;
  const opponent = opponentId ? room.players[opponentId] : null;

  const iRequestedRematch =
    seat !== null && room.rematchRequests.includes(seat.playerId);
  const opponentRequestedRematch =
    opponentId !== null && room.rematchRequests.includes(opponentId);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl lg:max-w-5xl flex-col px-4 py-5 sm:py-7 gap-5">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700 hover:text-white transition-colors"
            title="Back to Home"
          >
            <Home className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-white">
                OTRIO
              </span>
              <span className="rounded-md border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-xs text-slate-300">
                {room.id}
              </span>
              <span
                className="inline-flex items-center gap-1 text-[11px] text-slate-400"
                title={connected ? "Connected live" : "Reconnecting..."}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    connected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                  }`}
                />
                <span className="hidden sm:inline">
                  {connected ? "Live" : "Syncing"}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={shareInviteLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-700 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" />
                Invite
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileChatOpen(true);
              setUnreadChat(0);
            }}
            className="relative flex lg:hidden h-9 items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 px-2.5 text-xs font-medium text-slate-200 hover:border-slate-700 hover:bg-slate-800 transition-colors cursor-pointer"
            title="Open chat"
          >
            <MessageCircle className="h-4 w-4" />
            <span className="hidden sm:inline">Chat</span>
            {unreadChat > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow">
                {unreadChat > 9 ? "9+" : unreadChat}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700 hover:text-white transition-colors cursor-pointer"
            title={muted ? "Unmute sounds" : "Mute sounds"}
          >
            {muted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowRules(true)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-700 hover:text-white transition-colors cursor-pointer"
            title="How to play"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        <div className="flex flex-col gap-5 min-w-0">
          {/* Friend Join Prompt */}
      {needsToJoin && (
        <section className="rounded-3xl border border-teal-500/30 bg-slate-900/90 p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {p1?.name ?? "A friend"} invited you to play Otrio!
              </h2>
              <p className="text-xs text-slate-400">
                Enter your name (optional) and jump right into the game.
              </p>
            </div>
          </div>

          <form onSubmit={handleJoin} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              maxLength={24}
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              placeholder="Your name (Player 2)"
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
            <button
              type="submit"
              disabled={joining}
              className="rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-teal-500/20 hover:from-teal-400 hover:to-emerald-400 disabled:opacity-60 cursor-pointer"
            >
              {joining ? "Joining..." : "Join & Play"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setIsSpectator(true)}
            className="text-xs text-slate-400 hover:text-slate-200 underline underline-offset-2 cursor-pointer"
          >
            Just watch as a spectator
          </button>
        </section>
      )}

      {/* Waiting for Friend Invite Banner */}
      {room.status === "waiting" && seat?.playerId === 1 && (
        <section className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Waiting for your friend to join...
              </h2>
              <p className="text-xs text-slate-300">
                Send them this link — the game starts automatically as soon as they open it.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 truncate rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 font-mono text-xs text-slate-200 focus:outline-none"
            />
            <button
              type="button"
              onClick={copyInviteLink}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-400 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Link
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Scoreboard & Turn Bar */}
      <section className="grid grid-cols-2 gap-3">
        {/* Player 1 Card */}
        <div
          className={[
            "rounded-2xl border px-3.5 py-3 transition-all",
            room.status === "playing" && room.currentTurn === 1
              ? `${p1Theme.bgSoft} ${p1Theme.border} shadow-md`
              : "border-slate-800 bg-slate-900/60",
          ].join(" ")}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`h-3 w-3 shrink-0 rounded-full ${p1Theme.dot}`} />
              <span className="truncate text-sm font-semibold text-white">
                {p1?.name ?? "Player 1"}
                {seat?.playerId === 1 && (
                  <span className="ml-1 text-[11px] font-normal text-slate-400">
                    (You)
                  </span>
                )}
              </span>
            </div>
            <span className="text-lg font-bold tabular-nums text-white">
              {room.scores[1]}
            </span>
          </div>
          <div className="mt-1 h-4 text-[11px] font-medium">
            {room.status === "playing" && room.currentTurn === 1 ? (
              <span className={p1Theme.text}>
                {seat?.playerId === 1 ? "Your turn" : "Thinking..."}
              </span>
            ) : room.status === "finished" && room.winner === 1 ? (
              <span className="text-amber-400">Winner!</span>
            ) : (
              <span className="text-slate-500">Player 1</span>
            )}
          </div>
        </div>

        {/* Player 2 Card */}
        <div
          className={[
            "rounded-2xl border px-3.5 py-3 transition-all",
            room.status === "playing" && room.currentTurn === 2
              ? `${p2Theme.bgSoft} ${p2Theme.border} shadow-md`
              : "border-slate-800 bg-slate-900/60",
          ].join(" ")}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`h-3 w-3 shrink-0 rounded-full ${
                  p2 ? p2Theme.dot : "bg-slate-600"
                }`}
              />
              <span className="truncate text-sm font-semibold text-white">
                {p2 ? p2.name : "Waiting..."}
                {seat?.playerId === 2 && (
                  <span className="ml-1 text-[11px] font-normal text-slate-400">
                    (You)
                  </span>
                )}
              </span>
            </div>
            <span className="text-lg font-bold tabular-nums text-white">
              {room.scores[2]}
            </span>
          </div>
          <div className="mt-1 h-4 text-[11px] font-medium">
            {!p2 ? (
              <span className="text-slate-500">Open seat</span>
            ) : room.status === "playing" && room.currentTurn === 2 ? (
              <span className={p2Theme.text}>
                {seat?.playerId === 2 ? "Your turn" : "Thinking..."}
              </span>
            ) : room.status === "finished" && room.winner === 2 ? (
              <span className="text-amber-400">Winner!</span>
            ) : (
              <span className="text-slate-500">Player 2</span>
            )}
          </div>
        </div>
      </section>

      {/* Finished Banner & Rematch */}
      {room.status === "finished" && (
        <section className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                {room.winner === "draw"
                  ? "It's a Draw!"
                  : `${room.players[room.winner!]?.name ?? `Player ${room.winner}`} wins!`}
              </div>
              <div className="text-xs text-amber-200/80">
                {room.winInfo
                  ? describeWinType(room.winInfo)
                  : "All pieces played with no winning pattern."}
              </div>
            </div>
          </div>

          {seat && (
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={handleRematch}
                disabled={iRequestedRematch}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {iRequestedRematch
                  ? "Waiting for friend..."
                  : opponentRequestedRematch
                    ? "Accept Rematch"
                    : "Play Again"}
              </button>
              {opponentRequestedRematch && !iRequestedRematch && (
                <span className="text-[11px] text-amber-200">
                  {opponent?.name ?? "Opponent"} wants a rematch!
                </span>
              )}
            </div>
          )}
        </section>
      )}

      {/* Spectator Notice */}
      {isSpectator && (
        <div className="mx-auto rounded-full border border-slate-700/80 bg-slate-900/80 px-3.5 py-1 text-xs text-slate-300">
          Spectating live match
        </div>
      )}

      {/* Error Toast */}
      {actionError && (
        <div className="mx-auto w-full max-w-[440px] rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300 flex items-center justify-between">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-200 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 3x3 Otrio Board */}
      <OtrioBoard
        board={room.board}
        playerColors={playerColors}
        selectedSize={selectedSize}
        canPlay={isMyTurn && !submittingMove}
        myPlayerId={seat?.playerId ?? null}
        winInfo={room.winInfo}
        lastMove={lastMove}
        onPlace={handlePlace}
      />

      {/* Piece Tray (for active players) */}
      {seat && myInventory && (
        <div className="space-y-3">
          <PieceTray
            inventory={myInventory}
            color={playerColors[seat.playerId]}
            selectedSize={selectedSize}
            disabled={room.status === "finished"}
            onSelect={setSelectedSize}
          />
          {opponent && opponentId && (
            <OpponentInventoryStrip
              name={opponent.name}
              inventory={room.inventories[opponentId]}
              color={playerColors[opponentId]}
            />
          )}
        </div>
      )}
        </div>

        {/* Desktop Side Chat Panel */}
        <aside className="hidden lg:block sticky top-6">
          <ChatPanel
            messages={room.messages ?? []}
            myPlayerId={seat?.playerId ?? null}
            canSend={seat !== null}
            sending={sendingChat}
            onSend={handleSendChat}
          />
        </aside>
      </div>

      {/* Mobile Chat Drawer */}
      {mobileChatOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileChatOpen(false)}
        >
          <div
            className="w-full sm:max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <ChatPanel
              messages={room.messages ?? []}
              myPlayerId={seat?.playerId ?? null}
              canSend={seat !== null}
              sending={sendingChat}
              onSend={handleSendChat}
              onClose={() => setMobileChatOpen(false)}
              className="rounded-b-none sm:rounded-b-3xl"
            />
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowRules(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">How to Play Otrio</h2>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <RulesCard compact />
          </div>
        </div>
      )}
    </main>
  );
}
