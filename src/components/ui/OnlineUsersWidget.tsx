"use client";

import React, { useState } from "react";
import { Users, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import type { PlayerState } from "@/types/lounge";

interface OnlineUsersWidgetProps {
  players: PlayerState[];
  localEmail: string | null;
  connected: boolean;
  onSelectPlayer: (player: PlayerState) => void;
}

export function OnlineUsersWidget({
  players,
  localEmail,
  connected,
  onSelectPlayer,
}: OnlineUsersWidgetProps) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="pointer-events-auto fixed top-4 left-4 z-30 w-64 max-w-[calc(100vw-2rem)] sm:w-72">
      <div className="overflow-hidden rounded-2xl border border-white/15 bg-slate-950/70 shadow-2xl backdrop-blur-xl">
        {/* Header Toggle */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-left transition hover:bg-white/5"
        >
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  connected ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                  connected ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
            </span>
            <Users className="h-4 w-4 text-sky-300" />
            <span className="text-xs font-semibold text-white">
              Đang ngắm cảnh ({players.length})
            </span>
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {/* Online User List */}
        {expanded && (
          <div className="max-h-64 space-y-1 overflow-y-auto border-t border-white/10 p-2">
            {players.map((p) => {
              const isMe =
                localEmail &&
                p.email.toLowerCase() === localEmail.toLowerCase();
              return (
                <button
                  key={p.email}
                  type="button"
                  onClick={() => !isMe && onSelectPlayer(p)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                    isMe
                      ? "cursor-default bg-sky-500/15 ring-1 ring-sky-400/30"
                      : "hover:bg-white/10"
                  }`}
                >
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 text-xs font-bold text-white shadow"
                    style={{ backgroundColor: p.avatar.shirtColor }}
                  >
                    {p.displayName.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-white">
                        {p.displayName}
                      </span>
                      {isMe && (
                        <span className="rounded bg-sky-500/30 px-1.5 py-0.2 text-[9px] font-medium text-sky-200">
                          Bạn
                        </span>
                      )}
                      {p.isBot && (
                        <span className="rounded bg-violet-500/25 px-1.5 py-0.2 text-[9px] font-medium text-violet-200">
                          Bot
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[10px] text-slate-400">
                      {p.email}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-sky-300/90">
                      <Sparkles className="h-2.5 w-2.5 shrink-0" />
                      <span className="truncate">{p.activityText}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
