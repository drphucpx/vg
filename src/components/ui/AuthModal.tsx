"use client";

import React, { useState } from "react";
import { Sparkles, Mail, User, ArrowRight, Globe, CheckCircle2 } from "lucide-react";
import type { AuthUser, UserProfile } from "@/types/lounge";

interface AuthModalProps {
  googleOAuthEnabled: boolean;
  onAuthenticated: (user: AuthUser, profile: UserProfile) => void;
}

export function AuthModal({
  googleOAuthEnabled,
  onAuthenticated,
}: AuthModalProps) {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      setError("Vui lòng nhập đúng định dạng email (ví dụ: tenban@gmail.com).");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmed,
          displayName: displayName.trim() || undefined,
        }),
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
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-slate-900/92 shadow-2xl shadow-sky-500/15">
        {/* Header Banner */}
        <div className="relative bg-gradient-to-br from-indigo-600/35 via-sky-500/20 to-fuchsia-600/25 px-6 pt-7 pb-6">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-300/30 bg-sky-400/15 px-3 py-1 text-xs font-medium text-sky-200">
            <Sparkles className="h-3.5 w-3.5" />
            <span>3D Scenic Lounge Pro</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Đăng nhập bằng Email của bạn
          </h1>
          <p className="mt-1.5 text-sm text-slate-300">
            Mỗi địa chỉ email sở hữu một nhân vật Minion 3D riêng — tự động lưu ngoại hình và tự động đăng nhập ở những lần vào sau.
          </p>
        </div>

        <div className="space-y-5 p-6">
          {/* Real Google OAuth 2.0 Button (shown prominently when GOOGLE_CLIENT_ID is set) */}
          {googleOAuthEnabled && (
            <>
              <a
                href="/api/auth/google?switch=1"
                className="flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-slate-100"
              >
                <Globe className="h-4 w-4 text-sky-600" />
                <span>Tiếp tục với tài khoản Google (Gmail)</span>
              </a>

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-white/10" />
                <span className="mx-3 shrink text-[11px] text-slate-400">
                  hoặc nhập trực tiếp email
                </span>
                <div className="flex-grow border-t border-white/10" />
              </div>
            </>
          )}

          {/* Direct Email Sign-In Form */}
          <form onSubmit={handleEmailLogin} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Địa chỉ Email / Gmail của bạn <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sky-400" />
                <input
                  type="email"
                  required
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tenban@gmail.com"
                  className="w-full rounded-2xl border border-white/15 bg-slate-950/80 py-3 pr-4 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Tên hiển thị trong phòng 3D{" "}
                <span className="text-slate-500">(không bắt buộc)</span>
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Để trống để khôi phục tên cũ hoặc lấy theo mail"
                  className="w-full rounded-2xl border border-white/15 bg-slate-950/80 py-3 pr-4 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/20 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-400/30 bg-rose-500/20 px-3.5 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/25 transition hover:brightness-110 disabled:opacity-50"
            >
              <span>
                {loading
                  ? "Đang tải hồ sơ Minion của bạn..."
                  : "Vào phòng ngắm cảnh 3D"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Persistence reassurance */}
          <div className="flex items-start gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-3.5 py-2.5 text-[11px] text-emerald-100/90">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Ngoại hình Minion 3D, phụ kiện và tên của bạn được đồng bộ tự động vào Google Sheets theo đúng email — đổi máy vẫn giữ nguyên nhân vật!
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
