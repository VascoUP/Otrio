"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { PLAYER_COLORS } from "@/lib/colors";
import type { ChatMessage, PlayerId } from "@/lib/otrio";

interface ChatPanelProps {
  messages: ChatMessage[];
  myPlayerId: PlayerId | null;
  canSend: boolean;
  sending: boolean;
  onSend: (text: string) => Promise<boolean>;
  onClose?: () => void;
  className?: string;
}

const QUICK_REPLIES = ["Nice move!", "Ooh, close!", "GG!", "Rematch?"];

function formatTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function ChatPanel({
  messages,
  myPlayerId,
  canSend,
  sending,
  onSend,
  onClose,
  className = "",
}: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  async function submitText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending || !canSend) return;
    const ok = await onSend(trimmed);
    if (ok) {
      setDraft("");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitText(draft);
  }

  return (
    <div
      className={[
        "flex flex-col rounded-3xl border border-slate-800 bg-slate-900/75 shadow-xl backdrop-blur overflow-hidden",
        className,
      ].join(" ")}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold text-white">Room Chat</h2>
          {messages.length > 0 && (
            <span className="rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-400">
              {messages.length}
            </span>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
            aria-label="Close chat"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-2.5 min-h-[220px] max-h-[420px] lg:max-h-[480px]">
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center px-4">
            <p className="text-xs font-medium text-slate-400">No messages yet</p>
            <p className="mt-1 text-[11px] text-slate-500">
              Say hi or send a quick reaction while you play.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = myPlayerId !== null && msg.senderId === myPlayerId;
            const theme = PLAYER_COLORS[msg.senderColor] ?? PLAYER_COLORS.coral;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
              >
                <div className="mb-1 flex items-center gap-1.5 px-1">
                  {!isMine && (
                    <span className={`h-2 w-2 rounded-full ${theme.dot}`} />
                  )}
                  <span className="text-[11px] font-medium text-slate-400">
                    {isMine ? "You" : msg.senderName}
                  </span>
                  <span className="text-[10px] text-slate-600">
                    {formatTime(msg.timestamp)}
                  </span>
                </div>
                <div
                  className={[
                    "max-w-[85%] break-words rounded-2xl border px-3 py-2 text-xs leading-relaxed",
                    isMine
                      ? `${theme.bgSoft} ${theme.border} text-slate-100 rounded-tr-sm`
                      : "border-slate-800 bg-slate-800/80 text-slate-200 rounded-tl-sm",
                  ].join(" ")}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Input / Quick Replies */}
      {canSend ? (
        <div className="border-t border-slate-800/90 bg-slate-950/50 p-3 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REPLIES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                disabled={sending}
                onClick={() => submitText(phrase)}
                className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:border-slate-700 hover:bg-slate-800 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
              >
                {phrase}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={300}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-600/20"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white hover:bg-rose-400 disabled:opacity-45 transition-colors cursor-pointer"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <div className="border-t border-slate-800/90 bg-slate-950/40 px-4 py-2.5 text-center text-[11px] text-slate-500">
          Join as a player to send messages
        </div>
      )}
    </div>
  );
}
