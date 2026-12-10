import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/googleAuth";
import {
  loadUserProfileFromSheet,
  upsertUserProfileToSheet,
} from "@/lib/googleSheets";
import { getUserProfile, upsertUserProfile } from "@/lib/store";
import { DEFAULT_AVATAR_CONFIG, type AvatarConfig } from "@/types/lounge";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }
  let profile = getUserProfile(user.email);
  if (!profile) {
    const sheetProfile = await loadUserProfileFromSheet(user.email);
    if (sheetProfile && sheetProfile.avatar) {
      profile = upsertUserProfile(sheetProfile);
    }
  }
  return NextResponse.json({ profile });
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      displayName?: string;
      bio?: string;
      lastPosition?: [number, number, number];
      avatar?: AvatarConfig;
    };

    const existing = getUserProfile(user.email);
    const updated = upsertUserProfile({
      email: user.email,
      displayName: (
        body.displayName ||
        existing?.displayName ||
        user.displayName
      ).slice(0, 48),
      bio: (body.bio ?? existing?.bio ?? "").slice(0, 140),
      avatarUrl: existing?.avatarUrl || user.avatarUrl,
      lastPosition: body.lastPosition || existing?.lastPosition || [0, 0, 4.4],
      avatar: body.avatar || existing?.avatar || { ...DEFAULT_AVATAR_CONFIG },
      updatedAt: new Date().toISOString(),
    });

    // Also persist to Google Sheets UserProfiles tab in background if configured
    upsertUserProfileToSheet(updated).catch(() => {});

    return NextResponse.json({ profile: updated });
  } catch {
    return NextResponse.json(
      { error: "Không thể lưu hồ sơ" },
      { status: 500 }
    );
  }
}
