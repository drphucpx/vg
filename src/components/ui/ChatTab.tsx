"use client";

import React, { useEffect, useRef, useState } from "react";
import { Send, MessageSquare, Mail } from "lucide-react";
import type { ChatMessage, PlayerState } from "@/types/lounge";

interface ChatTabProps {
  messages: ChatMessage[];
  players: PlayerState[];
  localEmail: string;
  activeDmEmail: string | null;
  onSelectDmEmail: (email: string | null) => void;
  onSendMessage: (text: string, channel: "room" | "dm", toEmail?: string) => void;
}

export function ChatTab({
  messages,
  players,
  localEmail,
  activeDmEmail,
  onSelectDmEmail,
  onSendMessage,
}: ChatTabProps) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const otherPlayers = players.filter(
    (p) => p.email.toLowerCase() !== localEmail.toLowerCase()
  );

  const visibleMessages = messages.filter((m) => {
    if (!activeDmEmail) {
      return m.channel === "room";
    }
    const peer = activeDmEmail.toLowerCase();
    const me = localEmail.toLowerCase();
    return (
      m.channel === "dm" &&
      ((m.fromEmail.toLowerCase() === me && m.toEmail?.toLowerCase() === peer) ||
        (m.fromEmail.toLowerCase() === peer && m.toEmail?.toLowerCase() === me))
    );
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [visibleMessages.length, activeDmEmail]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    if (activeDmEmail) {
      onSendMessage(trimmed, "dm", activeDmEmail);
    } else {
      onSendMessage(trimmed, "room");
    }
    setInput("");
  };

  return (
    <div className="flex h-[420px] flex-col">
      {/* Channel Selector */}
      <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSelectDmEmail(null)}
          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
            !activeDmEmail
              ? "bg-sky-500 text-white"
              : "bg-white/5 text-slate-300 hover:bg-white/10"
          }`}
        >
          <MessageSquare className="h-3 w-3" />
          <span>Phòng chung</span>
        </button>

        {otherPlayers.map((p) => {
          const selected =
            activeDmEmail?.toLowerCase() === p.email.toLowerCase();
          return (
            <button
              key={p.email}
              type="button"
              onClick={() => onSelectDmEmail(p.email)}
              className={`inline-flex max-w-[140px] items-center gap-1 truncate rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition ${
                selected
                  ? "bg-fuchsia-500 text-white"
                  : "bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              <Mail className="h-3 w-3 shrink-0" />
              <span className="truncate">{p.displayName}</span>
            </button>
          );
        })}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-2 overflow-y-auto rounded-2xl border border-white/10 bg-slate-950/60 p-3">
        {visibleMessages.length === 0 && (
          <div className="py-12 text-center text-xs text-slate-400">
            {activeDmEmail
              ? `Bắt đầu nhắn tin riêng với ${activeDmEmail}`
              : "Chưa có tin nhắn. Hãy gửi lời chào để hiện bong bóng thoại 3D!"}
          </div>
        )}
        {visibleMessages.map((msg) => {
          const isMine =
            msg.fromEmail.toLowerCase() === localEmail.toLowerCase();
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
            >
              <span className="mb-0.5 text-[10px] text-slate-400">
                {isMine ? "Bạn" : msg.fromName} •{" "}
                {new Date(msg.timestamp).toLocaleTimeString("vi-VN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <div
                className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-xs ${
                  isMine
                    ? "bg-sky-500 text-white"
                    : "border border-white/10 bg-white/10 text-slate-100"
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="mt-2.5 flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            activeDmEmail
              ? `Nhắn riêng tới ${activeDmEmail}...`
              : "Nhập tin nhắn phòng chung..."
          }
          className="flex-1 rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
        />
        <button
          type="submit"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500 text-white transition hover:bg-sky-400"
          aria-label="Gửi tin nhắn"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
