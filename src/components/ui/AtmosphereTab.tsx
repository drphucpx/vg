"use client";

import React from "react";
import {
  Sunrise,
  Sun,
  Sunset,
  MoonStar,
  Sparkles,
  CloudSnow,
  CloudRain,
  Flower2,
  Ban,
  Camera,
} from "lucide-react";
import type {
  CameraPreset,
  LightingPreset,
  WeatherPreset,
} from "@/types/lounge";

interface AtmosphereTabProps {
  lighting: LightingPreset;
  weather: WeatherPreset;
  cameraPreset: CameraPreset;
  showJoystick: boolean;
  onChangeLighting: (preset: LightingPreset) => void;
  onChangeWeather: (preset: WeatherPreset) => void;
  onChangeCamera: (preset: CameraPreset) => void;
  onToggleJoystick: (show: boolean) => void;
}

export function AtmosphereTab({
  lighting,
  weather,
  cameraPreset,
  showJoystick,
  onChangeLighting,
  onChangeWeather,
  onChangeCamera,
  onToggleJoystick,
}: AtmosphereTabProps) {
  const lightingOptions: Array<{
    id: LightingPreset;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: "dawn", label: "Bình minh", icon: <Sunrise className="h-4 w-4 text-rose-300" /> },
    { id: "day", label: "Ban ngày", icon: <Sun className="h-4 w-4 text-sky-300" /> },
    { id: "sunset", label: "Hoàng hôn vàng", icon: <Sunset className="h-4 w-4 text-amber-300" /> },
    { id: "night", label: "Đêm đầy sao", icon: <MoonStar className="h-4 w-4 text-indigo-300" /> },
  ];

  const weatherOptions: Array<{
    id: WeatherPreset;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: "fireflies", label: "Đom đóm", icon: <Sparkles className="h-4 w-4 text-yellow-300" /> },
    { id: "snow", label: "Tuyết rơi", icon: <CloudSnow className="h-4 w-4 text-slate-200" /> },
    { id: "rain", label: "Mưa nhẹ", icon: <CloudRain className="h-4 w-4 text-sky-300" /> },
    { id: "sakura", label: "Hoa anh đào", icon: <Flower2 className="h-4 w-4 text-pink-300" /> },
    { id: "off", label: "Tắt hiệu ứng", icon: <Ban className="h-4 w-4 text-slate-400" /> },
  ];

  const cameraOptions: Array<{ id: CameraPreset; label: string }> = [
    { id: "overview", label: "Toàn cảnh" },
    { id: "closeup", label: "Góc gần màn cảnh" },
    { id: "follow", label: "Theo nhân vật" },
  ];

  return (
    <div className="space-y-4">
      {/* Lighting Mode */}
      <div>
        <div className="mb-2 text-[11px] font-semibold text-slate-300">
          Chế độ ánh sáng môi trường 3D
        </div>
        <div className="grid grid-cols-2 gap-2">
          {lightingOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeLighting(opt.id)}
              className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-medium transition ${
                lighting === opt.id
                  ? "border-amber-400/60 bg-amber-500/20 text-white shadow"
                  : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Weather 3D Particles */}
      <div>
        <div className="mb-2 text-[11px] font-semibold text-slate-300">
          Hiệu ứng hạt thời tiết 3D
        </div>
        <div className="grid grid-cols-2 gap-2">
          {weatherOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeWeather(opt.id)}
              className={`flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-medium transition ${
                weather === opt.id
                  ? "border-sky-400/60 bg-sky-500/20 text-white shadow"
                  : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Camera Presets */}
      <div>
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
          <Camera className="h-3.5 w-3.5 text-sky-300" />
          <span>Góc nhìn Camera</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {cameraOptions.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => onChangeCamera(cam.id)}
              className={`rounded-xl border px-2 py-2 text-[11px] font-medium transition ${
                cameraPreset === cam.id
                  ? "border-indigo-400 bg-indigo-500/25 text-white"
                  : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Joystick Toggle */}
      <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5">
        <div>
          <div className="text-xs font-semibold text-white">
            Joystick ảo di chuyển
          </div>
          <div className="text-[10px] text-slate-400">
            Hỗ trợ điện thoại & cảm ứng (hoặc dùng WASD / nhấp sàn)
          </div>
        </div>
        <button
          type="button"
          onClick={() => onToggleJoystick(!showJoystick)}
          className={`relative h-6 w-11 rounded-full transition ${
            showJoystick ? "bg-sky-500" : "bg-slate-700"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              showJoystick ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>
    </div>
  );
}
