"use client";

import React, { useRef, useState } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Repeat1,
  Shuffle,
  Volume2,
  Radio,
  Upload,
  Music2,
} from "lucide-react";
import type { MusicTrack, PlayMode, SyncMusicState } from "@/types/lounge";
import type { AudioPlayerSnapshot } from "@/lib/audioPlayer";

interface MusicTabProps {
  tracks: MusicTrack[];
  playerState: AudioPlayerSnapshot;
  syncMusic: SyncMusicState;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (vol: number) => void;
  onPlayModeChange: (mode: PlayMode) => void;
  onSelectTrack: (track: MusicTrack) => void;
  onToggleSyncParty: (enabled: boolean) => void;
  onUploadAudio: (file: File) => Promise<void>;
}

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export function MusicTab({
  tracks,
  playerState,
  syncMusic,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onPlayModeChange,
  onSelectTrack,
  onToggleSyncParty,
  onUploadAudio,
}: MusicTabProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const cycleMode = () => {
    const order: PlayMode[] = ["sequential", "repeat_one", "shuffle"];
    const next = order[(order.indexOf(playerState.playMode) + 1) % order.length];
    onPlayModeChange(next);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await onUploadAudio(file);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Now Playing Card */}
      <div className="rounded-2xl border border-white/15 bg-gradient-to-br from-indigo-950/80 via-slate-900/90 to-slate-950/90 p-3.5 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-fuchsia-500 text-white shadow-lg">
            <Music2
              className={`h-5 w-5 ${playerState.isPlaying ? "animate-pulse" : ""}`}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-bold text-white">
              {playerState.currentTrack?.title || "Chưa có bài nhạc"}
            </div>
            <div className="mt-0.5 text-[10px] text-sky-300">
              {playerState.isPlaying
                ? "Đang phát tự động tuần tự 01 → cuối"
                : playerState.autoplayBlocked
                  ? "Nhấp vào màn hình hoặc bấm Phát để mở âm thanh"
                  : "Đang tạm dừng"}
            </div>
          </div>
        </div>

        {/* Seek Bar */}
        <div className="mt-3">
          <input
            type="range"
            min={0}
            max={Math.max(1, playerState.duration || 1)}
            step={0.1}
            value={Math.min(playerState.currentTime, playerState.duration || 1)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer accent-sky-400"
          />
          <div className="mt-1 flex justify-between text-[10px] text-slate-400">
            <span>{fmtSec(playerState.currentTime)}</span>
            <span>{fmtSec(playerState.duration)}</span>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="mt-2.5 flex items-center justify-between">
          <button
            type="button"
            onClick={cycleMode}
            title={
              playerState.playMode === "sequential"
                ? "Phát tuần tự (01 → N)"
                : playerState.playMode === "repeat_one"
                  ? "Lặp 1 bài"
                  : "Phát xáo trộn"
            }
            className="rounded-xl p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            {playerState.playMode === "repeat_one" ? (
              <Repeat1 className="h-4 w-4 text-sky-300" />
            ) : playerState.playMode === "shuffle" ? (
              <Shuffle className="h-4 w-4 text-fuchsia-300" />
            ) : (
              <Repeat className="h-4 w-4 text-emerald-300" />
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrev}
              className="rounded-xl p-2 text-white transition hover:bg-white/10"
              aria-label="Bài trước"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-sky-400 to-indigo-500 text-white shadow-lg shadow-sky-500/30 transition hover:scale-105"
              aria-label={playerState.isPlaying ? "Tạm dừng" : "Phát nhạc"}
            >
              {playerState.isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 translate-x-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              className="rounded-xl p-2 text-white transition hover:bg-white/10"
              aria-label="Bài tiếp theo"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={playerState.volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="h-1 w-14 cursor-pointer accent-sky-400"
              aria-label="Âm lượng"
            />
          </div>
        </div>
      </div>

      {/* Sync Party Mode Toggle */}
      <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <Radio
            className={`h-4 w-4 ${
              syncMusic.enabled ? "animate-pulse text-emerald-400" : "text-slate-400"
            }`}
          />
          <div>
            <div className="text-xs font-semibold text-white">
              Nghe nhạc đồng bộ cả phòng
            </div>
            <div className="text-[10px] text-slate-400">
              {syncMusic.enabled
                ? "Đang đồng bộ đúng bài & đúng giây"
                : "Bật Sync Party Mode để nghe chung"}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onToggleSyncParty(!syncMusic.enabled)}
          className={`relative h-6 w-11 rounded-full transition ${
            syncMusic.enabled ? "bg-emerald-500" : "bg-slate-700"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              syncMusic.enabled ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {/* Upload audio to Drive folder */}
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-300">
          Danh sách phát (Sắp xếp số từ 01 ↑)
        </span>
        <input
          ref={fileRef}
          type="file"
          accept=".mp3,.wav,.m4a,.ogg,.aac,.flac,audio/*"
          className="hidden"
          onChange={handleUpload}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/20 px-2.5 py-1 text-[10px] font-semibold text-sky-100 transition hover:bg-sky-500/30 disabled:opacity-50"
        >
          <Upload className="h-3 w-3" />
          <span>{uploading ? "Đang tải..." : "Tải nhạc lên Drive"}</span>
        </button>
      </div>

      {/* Playlist sorted numerically 01 -> 02 -> 03 -> 10 */}
      <div className="space-y-1.5">
        {tracks.map((track, idx) => {
          const isCurrent = playerState.currentTrack?.id === track.id;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => onSelectTrack(track)}
              className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                isCurrent
                  ? "border-sky-400/50 bg-sky-500/20 text-white"
                  : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold leading-none ${
                  isCurrent
                    ? "bg-sky-500 text-white"
                    : "bg-slate-800/90 text-slate-300"
                }`}
              >
                {track.orderNumber !== null
                  ? String(track.orderNumber).padStart(2, "0")
                  : idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-medium">{track.title}</div>
                <div className="truncate text-[10px] text-slate-400">
                  {track.fileName}
                </div>
              </div>
              {isCurrent && playerState.isPlaying && (
                <span className="flex items-end gap-0.5">
                  <span className="h-2.5 w-0.5 animate-bounce bg-sky-400" />
                  <span className="h-3.5 w-0.5 animate-pulse bg-fuchsia-400" />
                  <span className="h-2 w-0.5 animate-bounce bg-emerald-400" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
