"use client";

import React, { useState } from "react";
import { Save, Check, Sparkles } from "lucide-react";
import type {
  AccessoryType,
  AvatarAnimState,
  AvatarConfig,
  HairStyle,
  OutfitStyle,
} from "@/types/lounge";

interface AvatarStudioTabProps {
  displayName: string;
  bio: string;
  email: string;
  avatar: AvatarConfig;
  animState: AvatarAnimState;
  autoSaveState: "idle" | "saving" | "saved";
  onChangeMeta: (displayName: string, bio: string) => void;
  onChangeAvatar: (next: AvatarConfig) => void;
  onTriggerEmote: (anim: AvatarAnimState) => void;
  onSaveProfile: () => Promise<void>;
}

const SKIN_TONES = [
  "#fde047", // Vàng Minion cổ điển
  "#facc15", // Vàng chuối đậm
  "#fef08a", // Vàng kem pastel
  "#a855f7", // Minion tím (Evil Minion)
  "#6ee7b7", // Minion bạc hà
  "#f9a8d4", // Minion hồng kẹo
];

const HAIR_STYLES: Array<{ id: HairStyle; label: string }> = [
  { id: "short", label: "Tóc ngắn" },
  { id: "long", label: "Tóc dài" },
  { id: "bob", label: "Tóc Bob" },
  { id: "ponytail", label: "Đuôi ngựa" },
  { id: "spiky", label: "Vuốt nhọn" },
  { id: "curly", label: "Xoăn bồng" },
  { id: "bun", label: "Búi cao" },
  { id: "mohawk", label: "Mohawk" },
];

const OUTFITS: Array<{ id: OutfitStyle; label: string }> = [
  { id: "casual", label: "Yếm Minion" },
  { id: "jacket", label: "Áo khoác" },
  { id: "suit", label: "Vest lịch lãm" },
  { id: "hoodie", label: "Hoodie" },
  { id: "dress", label: "Váy đáng yêu" },
  { id: "kimono", label: "Kimono" },
];

const ACCESSORIES: Array<{ id: AccessoryType; label: string }> = [
  { id: "sunglasses", label: "🕶️ Kính râm" },
  { id: "cap", label: "🧢 Mũ lưỡi trai" },
  { id: "headphones", label: "🎧 Tai nghe" },
  { id: "crown", label: "👑 Vương miện" },
  { id: "backpack", label: "🎒 Ba lô" },
  { id: "angel_wings", label: "🪽 Cánh thiên thần" },
];

export function AvatarStudioTab({
  displayName,
  bio,
  email,
  avatar,
  animState,
  autoSaveState,
  onChangeMeta,
  onChangeAvatar,
  onTriggerEmote,
  onSaveProfile,
}: AvatarStudioTabProps) {
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  const toggleAccessory = (acc: AccessoryType) => {
    const exists = avatar.accessories.includes(acc);
    const next = exists
      ? avatar.accessories.filter((a) => a !== acc)
      : [...avatar.accessories, acc];
    onChangeAvatar({ ...avatar, accessories: next });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveProfile();
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Gmail Profile Identity + Live Auto-Save Status */}
      <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[10px] font-semibold text-sky-300">
            Gmail: {email}
          </span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold ${
              autoSaveState === "saving"
                ? "bg-amber-500/20 text-amber-200"
                : "bg-emerald-500/20 text-emerald-200"
            }`}
          >
            {autoSaveState === "saving"
              ? "Đang tự động lưu..."
              : "✓ Tự động lưu vào mail"}
          </span>
        </div>
        <input
          type="text"
          value={displayName}
          onChange={(e) => onChangeMeta(e.target.value, bio)}
          placeholder="Tên hiển thị"
          className="w-full rounded-xl border border-white/15 bg-slate-950/80 px-3 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
        />
        <input
          type="text"
          value={bio}
          onChange={(e) => onChangeMeta(displayName, e.target.value)}
          placeholder="Dòng giới thiệu (Bio)"
          className="w-full rounded-xl border border-white/15 bg-slate-950/80 px-3 py-1.5 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
        />
      </div>

      {/* Emote Animation Triggers */}
      <div>
        <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
          Hoạt ảnh nhân vật 3D
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: "idle", label: "Đứng thở" },
              { id: "sit", label: "Ngồi" },
              { id: "wave", label: "Vẫy tay" },
              { id: "dance", label: "Nhảy mừng" },
            ] as const
          ).map((em) => (
            <button
              key={em.id}
              type="button"
              onClick={() => onTriggerEmote(em.id)}
              className={`rounded-xl border py-1.5 text-[11px] font-medium transition ${
                animState === em.id
                  ? "border-sky-400 bg-sky-500/25 text-white"
                  : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {em.label}
            </button>
          ))}
        </div>
      </div>

      {/* Skin Tone */}
      <div>
        <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
          Màu thân Minion
        </div>
        <div className="flex items-center gap-2">
          {SKIN_TONES.map((tone) => (
            <button
              key={tone}
              type="button"
              onClick={() => onChangeAvatar({ ...avatar, skinColor: tone })}
              className={`h-7 w-7 rounded-full border-2 transition ${
                avatar.skinColor === tone
                  ? "scale-110 border-sky-400"
                  : "border-white/20"
              }`}
              style={{ backgroundColor: tone }}
            />
          ))}
        </div>
      </div>

      {/* 8 Hair Styles + Color */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-300">
            Kiểu tóc (8 kiểu) & Màu tóc
          </span>
          <input
            type="color"
            value={avatar.hairColor}
            onChange={(e) =>
              onChangeAvatar({ ...avatar, hairColor: e.target.value })
            }
            className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent"
          />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {HAIR_STYLES.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => onChangeAvatar({ ...avatar, hairStyle: h.id })}
              className={`rounded-xl border px-1.5 py-1.5 text-[10px] font-medium transition ${
                avatar.hairStyle === h.id
                  ? "border-sky-400 bg-sky-500/25 text-white"
                  : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>
      </div>

      {/* 6 Outfits + Shirt & Pants Color */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold text-slate-300">
            Trang phục & Màu áo/quần
          </span>
          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1 text-[10px] text-slate-400">
              Áo
              <input
                type="color"
                value={avatar.shirtColor}
                onChange={(e) =>
                  onChangeAvatar({ ...avatar, shirtColor: e.target.value })
                }
                className="h-6 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
              />
            </label>
            <label className="flex items-center gap-1 text-[10px] text-slate-400">
              Quần
              <input
                type="color"
                value={avatar.pantsColor}
                onChange={(e) =>
                  onChangeAvatar({ ...avatar, pantsColor: e.target.value })
                }
                className="h-6 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
              />
            </label>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {OUTFITS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => onChangeAvatar({ ...avatar, outfit: o.id })}
              className={`rounded-xl border px-2 py-1.5 text-[11px] font-medium transition ${
                avatar.outfit === o.id
                  ? "border-indigo-400 bg-indigo-500/25 text-white"
                  : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {/* Multi-select 3D Accessories */}
      <div>
        <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-slate-300">
          <Sparkles className="h-3 w-3 text-amber-300" />
          <span>Phụ kiện 3D (chọn nhiều)</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {ACCESSORIES.map((acc) => {
            const active = avatar.accessories.includes(acc.id);
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => toggleAccessory(acc.id)}
                className={`rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-medium transition ${
                  active
                    ? "border-amber-400/60 bg-amber-500/20 text-amber-100"
                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {acc.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Save Profile Button */}
      <button
        type="button"
        disabled={saving}
        onClick={handleSave}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 py-2.5 text-xs font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
      >
        {savedOk ? (
          <>
            <Check className="h-4 w-4" />
            <span>Đã lưu hồ sơ vào Gmail!</span>
          </>
        ) : (
          <>
            <Save className="h-4 w-4" />
            <span>{saving ? "Đang lưu..." : "Lưu ngoại hình 3D vào Gmail"}</span>
          </>
        )}
      </button>
    </div>
  );
}
