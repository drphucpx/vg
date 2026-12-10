import { NextResponse } from "next/server";
import {
  getSessionUser,
  isGoogleOAuthConfigured,
  isGoogleServiceAccountConfigured,
} from "@/lib/googleAuth";
import { loadUserProfileFromSheet } from "@/lib/googleSheets";
import { getUserProfile, upsertUserProfile } from "@/lib/store";
import { DEFAULT_AVATAR_CONFIG } from "@/types/lounge";

export async function GET() {
  const user = await getSessionUser();
  let profile = null;

  if (user) {
    profile = getUserProfile(user.email);
    if (!profile) {
      const sheetProfile = await loadUserProfileFromSheet(user.email);
      if (sheetProfile && sheetProfile.avatar) {
        profile = upsertUserProfile({
          ...sheetProfile,
          avatarUrl: user.avatarUrl,
        });
      }
    }
    if (!profile) {
      profile = upsertUserProfile({
        email: user.email,
        displayName: user.displayName,
        bio: "Bello! Đang ngắm cảnh tại 3D Scenic Lounge Pro 🍌✨",
        avatarUrl: user.avatarUrl,
        lastPosition: [0, 0, 4.4],
        avatar: { ...DEFAULT_AVATAR_CONFIG },
        updatedAt: new Date().toISOString(),
      });
    }
  }

  return NextResponse.json({
    user,
    profile,
    capabilities: {
      googleOAuth: isGoogleOAuthConfigured(),
      googleWorkspace: isGoogleServiceAccountConfigured(),
      firebaseRealtime: Boolean(process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL),
    },
  });
}
