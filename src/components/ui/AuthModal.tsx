"use client";

import React, { useState } from "react";
import { Sparkles, Mail, ShieldCheck, ArrowRight, Globe } from "lucide-react";
import type { AuthUser, UserProfile } from "@/types/lounge";

interface AuthModalProps {
  googleOAuthEnabled: boolean;
  onAuthenticated: (user: AuthUser, profile: UserProfile) => void;
}

const DEMO_ACCOUNTS = [
  {
    email: "admin@scenic-lounge.demo",
    name: "King Bob (Admin)",
    badge: "Admin + LoginLogs",
  },
  {
    email: "minh.anh@gmail.com",
    name: "Nguyễn Minh Anh",
    badge: "Thành viên",
  },
  {
    email: "tuan.kiet@gmail.com",
    name: "Phạm Tuấn Kiệt",
    badge: "Thành viên",
  },
];

export function AuthModal({
  googleOAuthEnabled,
  onAuthenticated,
}: AuthModalProps) {
  const [email, setEmail] = useState("admin@scenic-lounge.demo");
  const [displayName, setDisplayName] = useState("Quản trị viên Lounge");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDemoLogin = async (targetEmail = email, targetName = displayName) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, displayName: targetName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại.");
      } else {
        onAuthenticated(data.user, data.profile);
      }
    } catch {
      setError("Không thể kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xl">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-slate-900/90 shadow-2xl shadow-sky-500/10">
        {/* Header Banner */}
        <div className="relative bg-gradient-to-br from-indigo-600/35 via-sky-500/20 to-fuchsia-600/25 px-6 pt-7 pb-6">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-300/30 bg-sky-400/15 px-3 py-1 text-xs font-medium text-sky-200">
            <Sparkles className="h-3.5 w-3.5" />
            <span>3D Scenic Lounge Pro</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Không gian ngắm cảnh 3D trực tuyến
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Đăng nhập bằng Gmail riêng để lưu nhân vật 3D cá nhân hóa, nghe nhạc chung và tương tác thời gian thực.
          </p>
        </div>

        <div className="space-y-5 p-6">
          {/* Real Google OAuth 2.0 Button */}
          {googleOAuthEnabled ? (
            <a
              href="/api/auth/google?switch=1"
              className="flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-slate-100"
            >
              <Globe className="h-4 w-4 text-sky-600" />
              <span>Đăng nhập / Chọn tài khoản Google (Gmail)</span>
            </a>
          ) : (
            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100">
              <div className="font-semibold text-emerald-50">
                Tự động ghi nhớ Gmail & Tự động lưu Minion 3D
              </div>
              <p className="mt-0.5 text-emerald-200/80">
                Chọn hoặc nhập Gmail của bạn bên dưới — lần sau mở trang sẽ tự động đăng nhập lại đúng Gmail này và khôi phục nguyên vẹn cấu hình Minion đã tùy chỉnh.
              </p>
            </div>
          )}

          {/* Quick Demo Accounts */}
          <div>
            <div className="mb-2 text-xs font-medium tracking-wide text-slate-400 uppercase">
              Chọn nhanh tài khoản trải nghiệm
            </div>
            <div className="grid gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin(acc.email, acc.name)}
                  className="group flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-left transition hover:border-sky-400/40 hover:bg-sky-500/15"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-white">
                        {acc.name}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/25 px-2 py-0.5 text-[10px] font-medium text-indigo-200">
                        {acc.email.includes("admin") && (
                          <ShieldCheck className="h-3 w-3" />
                        )}
                        {acc.badge}
                      </span>
                    </div>
                    <div className="truncate text-xs text-slate-400">
                      {acc.email}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-sky-300" />
                </button>
              ))}
            </div>
          </div>

          {/* Custom Gmail Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleDemoLogin();
            }}
            className="space-y-3 border-t border-white/10 pt-4"
          >
            <div className="text-xs font-medium text-slate-400">
              Hoặc nhập địa chỉ Gmail của bạn:
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tenban@gmail.com"
                  className="w-full rounded-xl border border-white/15 bg-slate-950/70 py-2.5 pr-3 pl-9 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Tên hiển thị"
                className="w-full rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/20 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/25 transition hover:brightness-110 disabled:opacity-50"
            >
              <span>{loading ? "Đang vào phòng 3D..." : "Vào phòng ngắm cảnh 3D"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
