"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Link2, Sparkles, Users } from "lucide-react";
import { COLOR_OPTIONS } from "@/lib/colors";
import type { PlayerColor, PlayerId, PublicRoomState } from "@/lib/otrio";
import { RulesCard } from "@/components/RulesCard";

export default function HomePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [color, setColor] = useState<PlayerColor>("coral");
  const [joinCode, setJoinCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateGame(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || undefined,
          color,
        }),
      });
      const data = (await res.json()) as {
        room?: PublicRoomState;
        playerId?: PlayerId;
        token?: string;
        error?: string;
      };

      if (!res.ok || !data.room || !data.token || !data.playerId) {
        throw new Error(data.error || "Could not create game room.");
      }

      try {
        localStorage.setItem(
          `otrio:seat:${data.room.id}`,
          JSON.stringify({ token: data.token, playerId: data.playerId })
        );
      } catch {
        // Ignore storage restrictions
      }

      router.push(`/game/${data.room.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setCreating(false);
    }
  }

  function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = joinCode
      .trim()
      .replace(/^.*\/game\//i, "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase();
    if (!cleaned) return;
    router.push(`/game/${cleaned}`);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-between px-4 py-10 sm:px-6 sm:py-14">
      <div className="space-y-10">
        {/* Hero */}
        <header className="flex flex-col items-center text-center space-y-4">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-700/70 bg-slate-900/90 shadow-xl">
            <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r="25"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="5"
              />
              <circle
                cx="32"
                cy="32"
                r="16"
                fill="none"
                stroke="#14b8a6"
                strokeWidth="5"
              />
              <circle cx="32" cy="32" r="7" fill="#f59e0b" />
            </svg>
          </div>

          <div className="space-y-2">
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white">
              Otrio <span className="text-rose-400">Online</span>
            </h1>
            <p className="mx-auto max-w-lg text-base text-slate-400">
              The concentric strategy game — play head-to-head with a friend
              anywhere. Create a room, send the link, and play live.
            </p>
          </div>
        </header>

        {/* Action Cards */}
        <section className="grid grid-cols-1 md:grid-cols-5 gap-5">
          {/* Create Game */}
          <form
            onSubmit={handleCreateGame}
            className="md:col-span-3 rounded-3xl border border-slate-800 bg-slate-900/75 p-6 shadow-2xl backdrop-blur space-y-5"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                <Link2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Start a New Game
                </h2>
                <p className="text-xs text-slate-400">
                  Get a private link to send to your friend
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="host-name"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Your Name <span className="text-slate-500">(optional)</span>
                </label>
                <input
                  id="host-name"
                  type="text"
                  maxLength={24}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Player 1"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-slate-300">
                  Ring Color
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {COLOR_OPTIONS.map((option) => {
                    const active = color === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setColor(option.id)}
                        className={[
                          "flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all cursor-pointer",
                          active
                            ? `${option.bgSoft} ${option.border} text-white ring-1 ring-white/20`
                            : "border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-700 hover:text-slate-200",
                        ].join(" ")}
                      >
                        <span
                          className={`h-3 w-3 rounded-full ${option.dot}`}
                        />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={creating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition-all hover:from-rose-400 hover:to-rose-500 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {creating ? "Creating Room..." : "Create Game & Get Link"}
            </button>
          </form>

          {/* Join by Code */}
          <form
            onSubmit={handleJoinByCode}
            className="md:col-span-2 flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900/55 p-6 shadow-xl space-y-5"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/15 text-teal-400">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    Have a Code?
                  </h2>
                  <p className="text-xs text-slate-400">
                    Join a friend&apos;s room directly
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="room-code"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Room Code or Invite Link
                </label>
                <input
                  id="room-code"
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="e.g. K7M2XP"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider text-white placeholder-slate-500 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!joinCode.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm font-semibold text-slate-100 transition-all hover:border-teal-500/50 hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
            >
              Join Room
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </section>

        {/* How to Play */}
        <section className="rounded-3xl border border-slate-800/80 bg-slate-900/45 p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
            How to Play
          </h2>
          <RulesCard />
        </section>
      </div>

      <footer className="mt-10 text-center text-xs text-slate-500">
        No accounts required · Rooms stay active for 24 hours
      </footer>
    </main>
  );
}
