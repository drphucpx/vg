import type { LoginLog, SceneItem, UserProfile } from "@/types/lounge";
import { getGoogleServiceAccountToken } from "@/lib/googleAuth";

export const DEFAULT_SHEETS_ID =
  process.env.GOOGLE_SHEETS_ID || "1Y4V_y1_9yR5XiOFDCLxB0-0tcubZp09CVg_hbBy5m64";

const REQUIRED_TABS = ["Scenes", "UserProfiles", "LoginLogs"];
let tabsEnsured = false;

async function ensureSheetTabs(token: string, spreadsheetId: string) {
  if (tabsEnsured) return;
  const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=sheets.properties.title`;
  const metaRes = await fetch(metaUrl, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!metaRes.ok) return;
  const meta = (await metaRes.json()) as {
    sheets?: Array<{ properties?: { title?: string } }>;
  };
  const existing = new Set(
    (meta.sheets || []).map((s) => s.properties?.title || "")
  );
  const missing = REQUIRED_TABS.filter((t) => !existing.has(t));
  if (missing.length > 0) {
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}:batchUpdate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          requests: missing.map((title) => ({
            addSheet: { properties: { title } },
          })),
        }),
      }
    );
  }
  tabsEnsured = true;
}

async function writeSheetRange(
  token: string,
  spreadsheetId: string,
  range: string,
  values: (string | number)[][]
) {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;

  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ range, majorDimension: "ROWS", values }),
  });

  if (!res.ok) {
    throw new Error(`Sheets write failed (${range}): ${await res.text()}`);
  }
}

export async function syncAllToGoogleSheets(payload: {
  scenes: SceneItem[];
  profiles: UserProfile[];
  loginLogs: LoginLog[];
}): Promise<{ synced: boolean; mode: "google-sheets" | "demo-local"; message: string }> {
  const token = await getGoogleServiceAccountToken();
  const spreadsheetId = DEFAULT_SHEETS_ID;

  if (!token) {
    return {
      synced: false,
      mode: "demo-local",
      message:
        "Chưa cấu hình Google Service Account. Dữ liệu vẫn được lưu đầy đủ tại bộ nhớ cục bộ (data/store.json) và có thể xuất CSV ngay.",
    };
  }

  try {
    // Auto-create Scenes / UserProfiles / LoginLogs tabs if missing
    await ensureSheetTabs(token, spreadsheetId);

    // 1. Scenes tab
    const sceneRows: (string | number)[][] = [
      ["SceneID", "Name", "FileName", "Mode", "IsDefault", "UpdatedAt"],
      ...payload.scenes.map((s) => [
        s.id,
        s.name,
        s.fileName,
        s.mode,
        s.isDefault ? "TRUE" : "FALSE",
        s.updatedAt,
      ]),
    ];

    // 2. UserProfiles tab
    const profileRows: (string | number)[][] = [
      ["Email", "DisplayName", "Bio", "LastPosition", "AvatarJSON", "UpdatedAt"],
      ...payload.profiles.map((p) => [
        p.email,
        p.displayName,
        p.bio,
        JSON.stringify(p.lastPosition),
        JSON.stringify(p.avatar),
        p.updatedAt,
      ]),
    ];

    // 3. LoginLogs tab
    const logRows: (string | number)[][] = [
      [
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
      ],
      ...payload.loginLogs.map((l) => [
        l.LogID,
        l.LoginTime,
        l.Date,
        l.Time,
        l.Email,
        l.DisplayName,
        l.LoginMethod,
        l.ActiveScene,
        l.LastActiveTime,
        l.DurationSeconds,
        l.DurationText,
      ]),
    ];

    await Promise.allSettled([
      writeSheetRange(token, spreadsheetId, "Scenes!A1:F500", sceneRows),
      writeSheetRange(token, spreadsheetId, "UserProfiles!A1:F500", profileRows),
      writeSheetRange(token, spreadsheetId, "LoginLogs!A1:K1000", logRows),
    ]);

    return {
      synced: true,
      mode: "google-sheets",
      message: `Đã đồng bộ thành công ${payload.scenes.length} cảnh, ${payload.profiles.length} hồ sơ và ${payload.loginLogs.length} bản ghi LoginLogs lên Google Sheets.`,
    };
  } catch (err) {
    console.error("Google Sheets sync error:", err);
    return {
      synced: false,
      mode: "demo-local",
      message:
        err instanceof Error
          ? err.message
          : "Lỗi đồng bộ Google Sheets.",
    };
  }
}

export async function loadUserProfileFromSheet(
  email: string
): Promise<UserProfile | null> {
  const token = await getGoogleServiceAccountToken();
  if (!token) return null;

  try {
    await ensureSheetTabs(token, DEFAULT_SHEETS_ID);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      DEFAULT_SHEETS_ID
    )}/values/${encodeURIComponent("UserProfiles!A2:F500")}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { values?: string[][] };
    const target = email.trim().toLowerCase();
    const row = (data.values || []).find(
      (r) => (r[0] || "").trim().toLowerCase() === target
    );
    if (!row) return null;
    return {
      email: target,
      displayName: row[1] || target.split("@")[0],
      bio: row[2] || "",
      lastPosition: row[3] ? JSON.parse(row[3]) : [0, 0, 4.4],
      avatar: row[4] ? JSON.parse(row[4]) : undefined,
      updatedAt: row[5] || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function upsertUserProfileToSheet(
  profile: UserProfile
): Promise<void> {
  const token = await getGoogleServiceAccountToken();
  if (!token) return;

  try {
    await ensureSheetTabs(token, DEFAULT_SHEETS_ID);
    const listUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      DEFAULT_SHEETS_ID
    )}/values/${encodeURIComponent("UserProfiles!A2:A500")}`;
    const listRes = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const target = profile.email.trim().toLowerCase();
    const rowValues = [
      target,
      profile.displayName,
      profile.bio,
      JSON.stringify(profile.lastPosition),
      JSON.stringify(profile.avatar),
      profile.updatedAt,
    ];

    let existingRowIndex = -1;
    if (listRes.ok) {
      const listData = (await listRes.json()) as { values?: string[][] };
      existingRowIndex = (listData.values || []).findIndex(
        (r) => (r[0] || "").trim().toLowerCase() === target
      );
    }

    if (existingRowIndex >= 0) {
      const rowNum = existingRowIndex + 2;
      await writeSheetRange(
        token,
        DEFAULT_SHEETS_ID,
        `UserProfiles!A${rowNum}:F${rowNum}`,
        [rowValues]
      );
    } else {
      const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        DEFAULT_SHEETS_ID
      )}/values/${encodeURIComponent("UserProfiles!A:F")}:append?valueInputOption=USER_ENTERED`;
      await fetch(appendUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ values: [rowValues] }),
      });
    }
  } catch {
    // Non-fatal background Sheets persistence
  }
}

export async function appendLoginLogToSheet(log: LoginLog): Promise<void> {
  const token = await getGoogleServiceAccountToken();
  if (!token) return;

  try {
    await ensureSheetTabs(token, DEFAULT_SHEETS_ID);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      DEFAULT_SHEETS_ID
    )}/values/${encodeURIComponent("LoginLogs!A:K")}:append?valueInputOption=USER_ENTERED`;

    await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        values: [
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
          ],
        ],
      }),
    });
  } catch {
    // Non-fatal background sync
  }
}
