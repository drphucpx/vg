import { NextRequest, NextResponse } from "next/server";
import { getGoogleOAuthUrl, isGoogleOAuthConfigured } from "@/lib/googleAuth";

export async function GET(req: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/?authError=oauth_not_configured", req.nextUrl.origin)
    );
  }
  const forceSelect = req.nextUrl.searchParams.get("switch") === "1";
  const url = getGoogleOAuthUrl(req.nextUrl.origin, forceSelect);
  return NextResponse.redirect(url);
}
