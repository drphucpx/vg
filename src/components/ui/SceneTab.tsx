"use client";

import React, { useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Upload,
  Star,
  Globe,
  Monitor,
  Trash2,
  ShieldAlert,
} from "lucide-react";
import type { SceneItem } from "@/types/lounge";

interface SceneTabProps {
  scenes: SceneItem[];
  activeSceneId: string;
  driveMode: "google-drive" | "demo-local";
  scanning: boolean;
  onSelectScene: (scene: SceneItem) => void;
  onPrevScene: () => void;
  onNextScene: () => void;
  onRescan: () => void;
  onUploadScene: (file: File) => Promise<void>;
  onDeleteScene: (scene: SceneItem) => Promise<void>;
}

export function SceneTab({
  scenes,
  activeSceneId,
  driveMode,
  scanning,
  onSelectScene,
  onPrevScene,
  onNextScene,
  onRescan,
  onUploadScene,
  onDeleteScene,
}: SceneTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await onUploadScene(file);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Sync Switch Bar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPrevScene}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-white transition hover:bg-sky-500/20 hover:border-sky-400/40"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Cảnh trước</span>
        </button>
        <button
          type="button"
          onClick={onNextScene}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-white transition hover:bg-sky-500/20 hover:border-sky-400/40"
        >
          <span>Cảnh sau</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Drive Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={scanning}
          onClick={onRescan}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/80 py-2 text-[11px] font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
          <span>{scanning ? "Đang quét Drive..." : "Quét thư mục Drive"}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/20 px-3 py-2 text-[11px] font-semibold text-sky-100 transition hover:bg-sky-500/30 disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>{uploading ? "Đang tải..." : "Tải ảnh"}</span>
        </button>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-slate-300">
        Nguồn:{" "}
        <span className="font-semibold text-sky-300">
          {driveMode === "google-drive"
            ? "Google Drive (3D_Scenic_Lounge_Images)"
            : "Demo Fallback cục bộ (Anh1 + 360°)"}
        </span>
        <div className="mt-0.5 text-[10px] text-slate-400">
          Chuyển cảnh đồng bộ cả phòng với đếm ngược 3–2–1 & tải trước texture.
        </div>
      </div>

      {/* Scene List */}
      <div className="space-y-2">
        {scenes.map((scene) => {
          const isActive = scene.id === activeSceneId;
          return (
            <div
              key={scene.id}
              onClick={() => onSelectScene(scene)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && onSelectScene(scene)}
              className={`group flex cursor-pointer items-center gap-2.5 rounded-2xl border p-2 transition ${
                isActive
                  ? "border-sky-400/60 bg-sky-500/20 shadow-lg shadow-sky-500/10"
                  : "border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10"
              }`}
            >
              <img
                src={scene.thumbnailUrl || scene.url}
                alt={scene.name}
                loading="lazy"
                decoding="async"
                className="h-12 w-18 shrink-0 rounded-xl border border-white/15 object-cover bg-slate-900"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-semibold text-white">
                    {scene.name}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  {scene.isDefault && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200">
                      <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
                      Mặc định
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-medium ${
                      scene.mode === "sphere360" || scene.mode === "cylinder360"
                        ? "bg-fuchsia-500/25 text-fuchsia-200"
                        : "bg-sky-500/20 text-sky-200"
                    }`}
                  >
                    {scene.mode === "sphere360" || scene.mode === "cylinder360" ? (
                      <>
                        <Globe className="h-2.5 w-2.5" />
                        Xoay 360°
                      </>
                    ) : (
                      <>
                        <Monitor className="h-2.5 w-2.5" />
                        Vòng cung
                      </>
                    )}
                  </span>
                </div>
              </div>

              {scene.isDefault ? (
                <div
                  title="Ảnh mặc định Anh1 được bảo vệ khỏi xóa nhầm"
                  className="rounded-lg p-1.5 text-amber-300/60"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                </div>
              ) : (
                <button
                  type="button"
                  title="Xóa cảnh này"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteScene(scene);
                  }}
                  className="rounded-lg p-1.5 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-rose-500/20 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
