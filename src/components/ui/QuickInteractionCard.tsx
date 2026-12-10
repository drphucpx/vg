"use client";

import React from "react";
import {
  X,
  Hand,
  Heart,
  Coffee,
  Sparkles,
  Footprints,
  MessageCircle,
} from "lucide-react";
import type { InteractionType, PlayerState } from "@/types/lounge";

interface QuickInteractionCardProps {
  target: PlayerState | null;
  onClose: () => void;
  onInteract: (type: InteractionType, target: PlayerState) => void;
  onOpenDM: (target: PlayerState) => void;
}

export function QuickInteractionCard({
  target,
  onClose,
  onInteract,
  onOpenDM,
}: QuickInteractionCardProps) {
  if (!target) return null;

  const actions: Array<{
    type: InteractionType;
    label: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      type: "wave",
      label: "Vẫy tay chào",
      icon: <Hand className="h-4 w-4" />,
      accent: "hover:bg-amber-500/20 hover:border-amber-400/40 text-amber-200",
    },
    {
      type: "heart",
      label: "Bắn tim 3D",
      icon: <Heart className="h-4 w-4" />,
      accent: "hover:bg-rose-500/20 hover:border-rose-400/40 text-rose-200",
    },
    {
      type: "coffee",
      label: "Mời cà phê",
      icon: <Coffee className="h-4 w-4" />,
      accent: "hover:bg-orange-500/20 hover:border-orange-400/40 text-orange-200",
    },
    {
      type: "highfive",
      label: "Đập tay High-five",
      icon: <Sparkles className="h-4 w-4" />,
      accent: "hover:bg-yellow-500/20 hover:border-yellow-400/40 text-yellow-200",
    },
    {
      type: "walk_next",
      label: "Đi tới đứng cạnh",
      icon: <Footprints className="h-4 w-4" />,
      accent: "hover:bg-emerald-500/20 hover:border-emerald-400/40 text-emerald-200",
    },
  ];

  return (
    <div className="pointer-events-auto fixed bottom-6 left-1/2 z-40 w-[340px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-3xl border border-white/20 bg-slate-950/85 p-4 shadow-2xl backdrop-blur-2xl">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 text-base font-bold text-white shadow-lg"
            style={{ backgroundColor: target.avatar.shirtColor }}
          >
            {target.displayName.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-white">
              {target.displayName}
            </div>
            <div className="truncate text-[11px] text-slate-400">
              {target.email}
            </div>
            {target.bio && (
              <div className="mt-0.5 truncate text-[11px] text-sky-300/90">
                {target.bio}
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-2">
        {actions.map((act) => (
          <button
            key={act.type}
            type="button"
            onClick={() => {
              onInteract(act.type, target);
              onClose();
            }}
            className={`flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium transition ${act.accent}`}
          >
            {act.icon}
            <span className="truncate">{act.label}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={() => {
            onOpenDM(target);
            onClose();
          }}
          className="flex items-center gap-2 rounded-2xl border border-sky-400/30 bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/30"
        >
          <MessageCircle className="h-4 w-4" />
          <span className="truncate">Nhắn tin riêng</span>
        </button>
      </div>
    </div>
  );
}
