import { NextRequest, NextResponse } from "next/server";
import { isAdminEmail, setSessionCookie } from "@/lib/googleAuth";
import {
  loadUserProfileFromSheet,
  upsertUserProfileToSheet,
} from "@/lib/googleSheets";
import { getUserProfile, upsertUserProfile } from "@/lib/store";
import { DEFAULT_AVATAR_CONFIG, type AuthUser } from "@/types/lounge";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; displayName?: string };
    const rawEmail = (body.email || "").trim().toLowerCase();
    if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json(
        { error: "Vui lòng nhập địa chỉ email hợp lệ (vd: tenban@gmail.com)." },
        { status: 400 }
      );
    }

    // 1. Try local cache first, then load persistent profile from Google Sheets UserProfiles
    let existing = getUserProfile(rawEmail);
    const sheetProfile = await loadUserProfileFromSheet(rawEmail);
    if (sheetProfile && sheetProfile.avatar) {
      const localTime = Date.parse(existing?.updatedAt || "0");
      const sheetTime = Date.parse(sheetProfile.updatedAt || "0");
      if (!existing || sheetTime >= localTime) {
        existing = upsertUserProfile(sheetProfile);
      }
    }

    const customName = body.displayName?.trim();
    const displayName =
      customName ||
      existing?.displayName ||
      rawEmail.split("@")[0];

    const user: AuthUser = {
      email: rawEmail,
      displayName,
      loginMethod: "Email",
      isAdmin: isAdminEmail(rawEmail),
    };

    let profile = existing;
    if (!profile) {
      profile = upsertUserProfile({
        email: rawEmail,
        displayName,
        bio: "Bello! Đang ngắm cảnh tại 3D Scenic Lounge Pro 🍌✨",
        lastPosition: [0, 0, 4.4],
        avatar: { ...DEFAULT_AVATAR_CONFIG },
        updatedAt: new Date().toISOString(),
      });
      upsertUserProfileToSheet(profile).catch(() => {});
    } else if (customName && customName !== profile.displayName) {
      profile = upsertUserProfile({
        ...profile,
        displayName: customName,
      });
      upsertUserProfileToSheet(profile).catch(() => {});
    }

    await setSessionCookie(user);
    return NextResponse.json({ user, profile });
  } catch {
    return NextResponse.json(
      { error: "Lỗi đăng nhập bằng email." },
      { status: 500 }
    );
  }
}
