import { NextRequest, NextResponse } from "next/server";
import {
  exchangeGoogleCodeForUser,
  setSessionCookie,
} from "@/lib/googleAuth";
import {
  loadUserProfileFromSheet,
  upsertUserProfileToSheet,
} from "@/lib/googleSheets";
import { getUserProfile, upsertUserProfile } from "@/lib/store";
import { DEFAULT_AVATAR_CONFIG } from "@/types/lounge";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(
      new URL("/?authError=missing_code", req.nextUrl.origin)
    );
  }

  try {
    const user = await exchangeGoogleCodeForUser(code, req.nextUrl.origin);
    let existing = getUserProfile(user.email);
    if (!existing) {
      const sheetProfile = await loadUserProfileFromSheet(user.email);
      if (sheetProfile && sheetProfile.avatar) {
        existing = upsertUserProfile({
          ...sheetProfile,
          avatarUrl: user.avatarUrl,
        });
      }
    }
    if (!existing) {
      const created = upsertUserProfile({
        email: user.email,
        displayName: user.displayName,
        bio: "Bello! Đang ngắm cảnh tại 3D Scenic Lounge Pro 🍌✨",
        avatarUrl: user.avatarUrl,
        lastPosition: [0, 0, 4.4],
        avatar: { ...DEFAULT_AVATAR_CONFIG },
        updatedAt: new Date().toISOString(),
      });
      upsertUserProfileToSheet(created).catch(() => {});
    }
    await setSessionCookie(user);
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(
      new URL("/?authError=oauth_failed", req.nextUrl.origin)
    );
  }
}
