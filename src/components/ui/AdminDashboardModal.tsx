"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  ShieldCheck,
  Download,
  RefreshCw,
  Clock,
  Users,
  BarChart3,
  Image as ImageIcon,
  Table2,
} from "lucide-react";
import type { LoginLog } from "@/types/lounge";
import { exportLogsToCSV, formatDurationText } from "@/lib/analytics";

interface AdminDashboardModalProps {
  open: boolean;
  onClose: () => void;
}

interface AdminLogsPayload {
  logs: LoginLog[];
  summary: {
    totalSessions: number;
    uniqueUsers: number;
    totalSecondsAll: number;
    topScene: string;
  };
  userStats: Array<{
    email: string;
    displayName: string;
    totalSeconds: number;
    sessions: number;
  }>;
  sceneStats: Array<{
    scene: string;
    count: number;
  }>;
}

export function AdminDashboardModal({
  open,
  onClose,
}: AdminDashboardModalProps) {
  const [data, setData] = useState<AdminLogsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncingSheets, setSyncingSheets] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [emailFilter, setEmailFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/analytics/logs", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as AdminLogsPayload;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchLogs();
    }
  }, [open]);

  const filteredLogs = useMemo(() => {
    if (!data) return [];
    return data.logs.filter((log) => {
      const matchEmail =
        !emailFilter ||
        log.Email.toLowerCase().includes(emailFilter.toLowerCase()) ||
        log.DisplayName.toLowerCase().includes(emailFilter.toLowerCase());
      const matchDate = !dateFilter || log.Date.includes(dateFilter);
      return matchEmail && matchDate;
    });
  }, [data, emailFilter, dateFilter]);

  const handleExportCSV = () => {
    const csv = exportLogsToCSV(filteredLogs);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `LoginLogs-ScenicLounge-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSyncSheets = async () => {
    setSyncingSheets(true);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/sheets/sync", { method: "POST" });
      const json = (await res.json()) as { message?: string; error?: string };
      setSyncMessage(json.message || json.error || "Đã xử lý đồng bộ.");
    } finally {
      setSyncingSheets(false);
    }
  };

  if (!open) return null;

  const maxUserSec = Math.max(
    1,
    ...(data?.userStats.map((u) => u.totalSeconds) ?? [1])
  );
  const maxSceneCount = Math.max(
    1,
    ...(data?.sceneStats.map((s) => s.count) ?? [1])
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-xl sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-900/95 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-500/25 text-indigo-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Quản trị & Thống kê Truy cập (LoginLogs)
              </h2>
              <p className="text-xs text-slate-400">
                Theo dõi múi giờ Asia/Ho_Chi_Minh, chốt thời lượng từng giây qua Heartbeat + sendBeacon
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchLogs}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Xuất CSV</span>
            </button>
            <button
              type="button"
              onClick={handleSyncSheets}
              disabled={syncingSheets}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-3.5 py-2 text-xs font-semibold text-white shadow transition hover:brightness-110 disabled:opacity-50"
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>
                {syncingSheets ? "Đang đồng bộ..." : "Đồng bộ Google Sheets"}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng quản trị"
              title="Đóng bảng quản trị"
              className="rounded-xl p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {syncMessage && (
            <div className="rounded-2xl border border-sky-400/30 bg-sky-500/15 px-4 py-2.5 text-xs text-sky-100">
              {syncMessage}
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <BarChart3 className="h-4 w-4 text-sky-400" />
                <span>Tổng phiên đăng nhập</span>
              </div>
              <div className="mt-1.5 text-2xl font-bold text-white">
                {data?.summary.totalSessions ?? 0}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Users className="h-4 w-4 text-emerald-400" />
                <span>Thành viên Gmail</span>
              </div>
              <div className="mt-1.5 text-2xl font-bold text-white">
                {data?.summary.uniqueUsers ?? 0}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Clock className="h-4 w-4 text-amber-400" />
                <span>Tổng thời gian Online</span>
              </div>
              <div className="mt-1.5 text-lg font-bold text-white">
                {formatDurationText(data?.summary.totalSecondsAll ?? 0)}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <ImageIcon className="h-4 w-4 text-fuchsia-400" />
                <span>Cảnh xem nhiều nhất</span>
              </div>
              <div className="mt-1.5 truncate text-lg font-bold text-white">
                {data?.summary.topScene ?? "Anh1"}
              </div>
            </div>
          </div>

          {/* Analytics Charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Online duration by member */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <h3 className="mb-3 text-xs font-bold tracking-wide text-slate-200 uppercase">
                Tổng thời gian Online theo thành viên
              </h3>
              <div className="space-y-2.5">
                {(data?.userStats ?? []).slice(0, 6).map((u) => (
                  <div key={u.email}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-white">
                        {u.displayName}{" "}
                        <span className="text-[10px] text-slate-400">
                          ({u.email})
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold text-sky-300">
                        {formatDurationText(u.totalSeconds)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-500"
                        style={{
                          width: `${Math.max(4, (u.totalSeconds / maxUserSec) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Most viewed scenes */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <h3 className="mb-3 text-xs font-bold tracking-wide text-slate-200 uppercase">
                Khung cảnh được xem nhiều nhất
              </h3>
              <div className="space-y-2.5">
                {(data?.sceneStats ?? []).slice(0, 6).map((s) => (
                  <div key={s.scene}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="truncate font-medium text-white">
                        {s.scene}
                      </span>
                      <span className="shrink-0 font-semibold text-fuchsia-300">
                        {s.count} phiên
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-pink-500"
                        style={{
                          width: `${Math.max(6, (s.count / maxSceneCount) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              value={emailFilter}
              onChange={(e) => setEmailFilter(e.target.value)}
              placeholder="Lọc theo Gmail hoặc tên hiển thị..."
              className="w-64 rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <input
              type="text"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              placeholder="Lọc theo ngày (dd/MM/yyyy)..."
              className="w-52 rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <span className="text-xs text-slate-400">
              Hiển thị {filteredLogs.length} bản ghi
            </span>
          </div>

          {/* LoginLogs Full Table */}
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/70">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-white/5 text-[11px] text-slate-300 uppercase">
                <tr>
                  <th className="px-3 py-2.5">LogID</th>
                  <th className="px-3 py-2.5">LoginTime (GMT+7)</th>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="px-3 py-2.5">DisplayName</th>
                  <th className="px-3 py-2.5">Method</th>
                  <th className="px-3 py-2.5">ActiveScene</th>
                  <th className="px-3 py-2.5">LastActiveTime</th>
                  <th className="px-3 py-2.5">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {filteredLogs.map((log) => (
                  <tr key={log.LogID} className="hover:bg-white/5">
                    <td className="px-3 py-2 font-mono text-[11px] text-sky-300">
                      {log.LogID}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {log.LoginTime}
                    </td>
                    <td className="px-3 py-2">{log.Email}</td>
                    <td className="px-3 py-2 font-medium text-white">
                      {log.DisplayName}
                    </td>
                    <td className="px-3 py-2">
                      <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] text-indigo-200">
                        {log.LoginMethod}
                      </span>
                    </td>
                    <td className="px-3 py-2">{log.ActiveScene}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-400">
                      {log.LastActiveTime}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 font-semibold text-emerald-300">
                      {log.DurationText} ({log.DurationSeconds}s)
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
