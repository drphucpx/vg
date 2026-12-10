"use client";

import React from "react";
import {
  X,
  Image as ImageIcon,
  Music,
  MessageCircle,
  User,
  Sparkles,
  LogOut,
} from "lucide-react";

export type ControlTabKey =
  | "scenes"
  | "music"
  | "chat"
  | "avatar"
  | "atmosphere";

interface ControlPanelProps {
  open: boolean;
  activeTab: ControlTabKey;
  unreadChatCount: number;
  userEmail: string;
  onSelectTab: (tab: ControlTabKey) => void;
  onClose: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const TABS: Array<{
  id: ControlTabKey;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: "scenes", label: "Cảnh", icon: <ImageIcon className="h-3.5 w-3.5" /> },
  { id: "music", label: "Nhạc", icon: <Music className="h-3.5 w-3.5" /> },
  { id: "chat", label: "Chat", icon: <MessageCircle className="h-3.5 w-3.5" /> },
  { id: "avatar", label: "Nhân vật", icon: <User className="h-3.5 w-3.5" /> },
  { id: "atmosphere", label: "Hiệu ứng", icon: <Sparkles className="h-3.5 w-3.5" /> },
];

export function ControlPanel({
  open,
  activeTab,
  unreadChatCount,
  userEmail,
  onSelectTab,
  onClose,
  onLogout,
  children,
}: ControlPanelProps) {
  if (!open) return null;

  return (
    <aside
      data-testid="control-panel"
      className="pointer-events-auto fixed top-16 right-4 bottom-4 z-30 flex w-[355px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-950/80 shadow-2xl backdrop-blur-2xl"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <div className="text-xs font-bold text-white">
            Bảng Điều Khiển Lounge
          </div>
          <div className="truncate text-[10px] text-slate-400">{userEmail}</div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onLogout}
            title="Đổi tài khoản Gmail"
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium text-slate-300 transition hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Đổi Gmail</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Thu gọn bảng điều khiển"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 5 Tabs */}
      <div className="grid grid-cols-5 gap-1 border-b border-white/10 bg-white/[0.03] p-1.5">
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTab(t.id)}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold transition ${
                active
                  ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.id === "chat" && unreadChatCount > 0 && !active && (
                <span className="absolute top-1 right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {unreadChatCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      <div className="flex-1 overflow-y-auto p-3.5">{children}</div>
    </aside>
  );
}
