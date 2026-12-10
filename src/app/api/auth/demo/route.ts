import { NextRequest, NextResponse } from "next/server";
import { isAdminEmail, setSessionCookie } from "@/lib/googleAuth";
import { loadUserProfileFromSheet } from "@/lib/googleSheets";
import { getUserProfile, upsertUserProfile } from "@/lib/store";
import { DEFAULT_AVATAR_CONFIG, type AuthUser } from "@/types/lounge";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; displayName?: string };
    const rawEmail = (body.email || "").trim().toLowerCase();
    if (!rawEmail || !rawEmail.includes("@")) {
      return NextResponse.json(
        { error: "Vui lòng nhập địa chỉ Gmail hợp lệ." },
        { status: 400 }
      );
    }

    let existing = getUserProfile(rawEmail);
    if (!existing) {
      const sheetProfile = await loadUserProfileFromSheet(rawEmail);
      if (sheetProfile && sheetProfile.avatar) {
        existing = upsertUserProfile(sheetProfile);
      }
    }

    const displayName =
      existing?.displayName ||
      body.displayName?.trim() ||
      rawEmail.split("@")[0];

    const user: AuthUser = {
      email: rawEmail,
      displayName,
      loginMethod: "Demo Gmail",
      isAdmin: isAdminEmail(rawEmail),
    };

    const profile =
      existing ||
      upsertUserProfile({
        email: rawEmail,
        displayName,
        bio: "Bello! Đang tận hưởng không gian 3D Scenic Lounge Pro 🍌✨",
        lastPosition: [0, 0, 4.4],
        avatar: { ...DEFAULT_AVATAR_CONFIG },
        updatedAt: new Date().toISOString(),
      });

    await setSessionCookie(user);
    return NextResponse.json({ user, profile });
  } catch {
    return NextResponse.json(
      { error: "Lỗi đăng nhập Gmail." },
      { status: 500 }
    );
  }
}
