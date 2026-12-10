import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/googleAuth";
import { getLoginLogs } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json(
      { error: "Chỉ Gmail quản trị mới có quyền xem nhật ký LoginLogs." },
      { status: 403 }
    );
  }

  const logs = getLoginLogs();

  // Compute aggregated analytics for Admin Dashboard charts
  const userTotalsMap = new Map<
    string,
    { email: string; displayName: string; totalSeconds: number; sessions: number }
  >();
  const sceneCountsMap = new Map<string, number>();

  let totalSecondsAll = 0;
  for (const log of logs) {
    totalSecondsAll += log.DurationSeconds || 0;
    const prev = userTotalsMap.get(log.Email) || {
      email: log.Email,
      displayName: log.DisplayName,
      totalSeconds: 0,
      sessions: 0,
    };
    prev.totalSeconds += log.DurationSeconds || 0;
    prev.sessions += 1;
    prev.displayName = log.DisplayName || prev.displayName;
    userTotalsMap.set(log.Email, prev);

    const sceneKey = log.ActiveScene || "Anh1";
    sceneCountsMap.set(sceneKey, (sceneCountsMap.get(sceneKey) || 0) + 1);
  }

  const userStats = Array.from(userTotalsMap.values()).sort(
    (a, b) => b.totalSeconds - a.totalSeconds
  );
  const sceneStats = Array.from(sceneCountsMap.entries())
    .map(([scene, count]) => ({ scene, count }))
    .sort((a, b) => b.count - a.count);

  return NextResponse.json({
    logs,
    summary: {
      totalSessions: logs.length,
      uniqueUsers: userStats.length,
      totalSecondsAll,
      topScene: sceneStats[0]?.scene || "Anh1",
    },
    userStats,
    sceneStats,
  });
}
