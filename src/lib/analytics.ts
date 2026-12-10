import type { LoginLog } from "@/types/lounge";

const VN_TZ = "Asia/Ho_Chi_Minh";

export function formatVietnamDateTime(date: Date = new Date()): {
  full: string;
  date: string;
  time: string;
} {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: VN_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const day = get("day");
  const month = get("month");
  const year = get("year");
  const hour = get("hour");
  const minute = get("minute");
  const second = get("second");

  const dateStr = `${day}/${month}/${year}`;
  const timeStr = `${hour}:${minute}:${second}`;
  return {
    full: `${dateStr} ${timeStr}`,
    date: dateStr,
    time: timeStr,
  };
}

export function formatDurationText(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(secs / 3600);
  const minutes = Math.floor((secs % 3600) / 60);
  const remSeconds = secs % 60;

  if (hours > 0) {
    return `${hours} giờ ${minutes} phút ${remSeconds} giây`;
  }
  if (minutes > 0) {
    return `${minutes} phút ${remSeconds} giây`;
  }
  return `${remSeconds} giây`;
}

export function generateLogId(now: Date = new Date()): string {
  const { date } = formatVietnamDateTime(now);
  const [dd, mm, yyyy] = date.split("/");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `LOG-${yyyy}${mm}${dd}-${rand}`;
}

export function exportLogsToCSV(logs: LoginLog[]): string {
  const headers = [
    "LogID",
    "LoginTime",
    "Date",
    "Time",
    "Email",
    "DisplayName",
    "LoginMethod",
    "ActiveScene",
    "LastActiveTime",
    "DurationSeconds",
    "DurationText",
  ];

  const escapeCell = (val: unknown) => {
    const s = String(val ?? "");
    if (/[",\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = logs.map((log) =>
    [
      log.LogID,
      log.LoginTime,
      log.Date,
      log.Time,
      log.Email,
      log.DisplayName,
      log.LoginMethod,
      log.ActiveScene,
      log.LastActiveTime,
      log.DurationSeconds,
      log.DurationText,
    ]
      .map(escapeCell)
      .join(",")
  );

  // Add UTF-8 BOM for Excel Vietnamese compatibility
  return "\uFEFF" + [headers.join(","), ...rows].join("\n");
}

/**
 * Client-side Session Tracker using periodic Heartbeat + navigator.sendBeacon
 * to record accurate online duration down to the second, even on abrupt tab close.
 */
export class SessionAnalyticsTracker {
  private logId: string | null = null;
  private startedAtMs: number = Date.now();
  private activeScene: string = "Anh1";
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private started = false;
  private ended = false;
  private onLogIdChange?: (logId: string, startedAtMs: number) => void;

  private email: string;
  private displayName: string;
  private loginMethod: "Google OAuth" | "Email" | "Demo Gmail";

  constructor(opts: {
    email: string;
    displayName: string;
    loginMethod: "Google OAuth" | "Email" | "Demo Gmail";
    activeScene: string;
    onLogIdChange?: (logId: string, startedAtMs: number) => void;
  }) {
    this.email = opts.email;
    this.displayName = opts.displayName;
    this.loginMethod = opts.loginMethod;
    this.activeScene = opts.activeScene;
    this.onLogIdChange = opts.onLogIdChange;
  }

  public async start() {
    if (this.started) return;
    this.started = true;
    this.ended = false;
    this.startedAtMs = Date.now();

    try {
      const res = await fetch("/api/analytics/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          email: this.email,
          displayName: this.displayName,
          loginMethod: this.loginMethod,
          activeScene: this.activeScene,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        this.logId = data.log?.LogID ?? null;
        if (this.logId && this.onLogIdChange) {
          this.onLogIdChange(this.logId, this.startedAtMs);
        }
      }
    } catch {
      // Ignore network hiccup
    }

    // Heartbeat every 10s
    this.heartbeatTimer = setInterval(() => {
      this.sendHeartbeat();
    }, 10000);

    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", this.handleUnload);
      window.addEventListener("beforeunload", this.handleUnload);
      document.addEventListener("visibilitychange", this.handleVisibility);
    }
  }

  public updateActiveScene(sceneName: string) {
    this.activeScene = sceneName;
    this.sendHeartbeat();
  }

  public updateDisplayName(displayName: string) {
    this.displayName = displayName;
  }

  public getElapsedSeconds(): number {
    return Math.max(0, Math.floor((Date.now() - this.startedAtMs) / 1000));
  }

  public getLogId(): string | null {
    return this.logId;
  }

  private async sendHeartbeat() {
    if (!this.logId || this.ended) return;
    try {
      await fetch("/api/analytics/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "heartbeat",
          logId: this.logId,
          activeScene: this.activeScene,
          displayName: this.displayName,
          durationSeconds: this.getElapsedSeconds(),
        }),
      });
    } catch {
      // Ignore transient errors
    }
  }

  private handleVisibility = () => {
    if (document.visibilityState === "hidden") {
      this.sendBeaconUpdate("heartbeat");
    }
  };

  private handleUnload = () => {
    this.sendBeaconUpdate("end");
  };

  private sendBeaconUpdate(action: "heartbeat" | "end") {
    if (!this.logId) return;
    const payload = JSON.stringify({
      action,
      logId: this.logId,
      activeScene: this.activeScene,
      displayName: this.displayName,
      durationSeconds: this.getElapsedSeconds(),
    });
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      const blob = new Blob([payload], { type: "application/json" });
      navigator.sendBeacon("/api/analytics/session", blob);
    }
  }

  public stop() {
    if (this.ended) return;
    this.sendBeaconUpdate("end");
    this.ended = true;
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (typeof window !== "undefined") {
      window.removeEventListener("pagehide", this.handleUnload);
      window.removeEventListener("beforeunload", this.handleUnload);
      document.removeEventListener("visibilitychange", this.handleVisibility);
    }
  }
}
