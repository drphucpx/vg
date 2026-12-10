import { NextRequest, NextResponse } from "next/server";
import {
  formatDurationText,
  formatVietnamDateTime,
  generateLogId,
} from "@/lib/analytics";
import { appendLoginLogToSheet } from "@/lib/googleSheets";
import { createLoginLog, getLoginLogs, updateLoginLog } from "@/lib/store";
import type { LoginLog } from "@/types/lounge";

export async function POST(req: NextRequest) {
  try {
    const rawText = await req.text();
    if (!rawText) {
      return NextResponse.json({ error: "Empty payload" }, { status: 400 });
    }
    const body = JSON.parse(rawText) as {
      action?: "start" | "heartbeat" | "end";
      logId?: string;
      email?: string;
      displayName?: string;
      loginMethod?: "Google OAuth" | "Email" | "Demo Gmail";
      activeScene?: string;
      durationSeconds?: number;
    };

    const now = new Date();
    const vnNow = formatVietnamDateTime(now);

    if (body.action === "start") {
      const email = (body.email || "").trim().toLowerCase();
      if (!email) {
        return NextResponse.json({ error: "Missing email" }, { status: 400 });
      }
      const log: LoginLog = {
        LogID: generateLogId(now),
        LoginTime: vnNow.full,
        Date: vnNow.date,
        Time: vnNow.time,
        Email: email,
        DisplayName: body.displayName || email.split("@")[0],
        LoginMethod: body.loginMethod || "Demo Gmail",
        ActiveScene: body.activeScene || "Anh1",
        LastActiveTime: vnNow.full,
        DurationSeconds: 0,
        DurationText: formatDurationText(0),
        startedAtMs: now.getTime(),
      };
      createLoginLog(log);
      // Fire-and-forget append to Google Sheets if configured
      appendLoginLogToSheet(log).catch(() => {});
      return NextResponse.json({ ok: true, log });
    }

    if (body.action === "heartbeat" || body.action === "end") {
      if (!body.logId) {
        return NextResponse.json({ error: "Missing logId" }, { status: 400 });
      }
      const existing = getLoginLogs().find((l) => l.LogID === body.logId);
      const computedSec =
        typeof body.durationSeconds === "number"
          ? Math.max(0, Math.floor(body.durationSeconds))
          : existing?.startedAtMs
            ? Math.max(0, Math.floor((now.getTime() - existing.startedAtMs) / 1000))
            : 0;

      const updated = updateLoginLog(body.logId, {
        ActiveScene: body.activeScene || existing?.ActiveScene || "Anh1",
        DisplayName: body.displayName || existing?.DisplayName,
        LastActiveTime: vnNow.full,
        DurationSeconds: computedSec,
        DurationText: formatDurationText(computedSec),
      });

      return NextResponse.json({ ok: true, log: updated });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Invalid analytics payload" }, { status: 400 });
  }
}
