"use client";

import React, { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type { ScheduledSceneChange } from "@/types/lounge";

interface CountdownOverlayProps {
  scheduled: ScheduledSceneChange | null;
  clockOffsetMs: number;
}

export function CountdownOverlay({
  scheduled,
  clockOffsetMs,
}: CountdownOverlayProps) {
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (!scheduled) {
      setRemainingMs(0);
      return;
    }

    const tick = () => {
      const estServerNow = Date.now() + clockOffsetMs;
      setRemainingMs(Math.max(0, scheduled.targetTimestamp - estServerNow));
    };

    tick();
    const timer = setInterval(tick, 50);
    return () => clearInterval(timer);
  }, [scheduled, clockOffsetMs]);

  if (!scheduled || remainingMs <= 0) return null;

  const secondsLeft = Math.ceil(remainingMs / 1000);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4">
      <div className="flex items-center gap-4 rounded-3xl border border-sky-400/40 bg-slate-950/85 px-6 py-3.5 shadow-2xl shadow-sky-500/20 backdrop-blur-2xl">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 text-2xl font-extrabold text-white shadow-lg">
          {secondsLeft}
        </div>
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Đồng bộ chuyển cảnh toàn phòng...</span>
          </div>
          <div className="text-sm font-bold text-white">
            Sắp chuyển sang: {scheduled.sceneName}
          </div>
          <div className="text-[11px] text-slate-400">
            Kích hoạt bởi {scheduled.triggeredByName} • Đang tải trước khung cảnh
          </div>
        </div>
      </div>
    </div>
  );
}
