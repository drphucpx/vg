import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/googleAuth";
import { scanDriveFolder } from "@/lib/googleDrive";
import { syncAllToGoogleSheets } from "@/lib/googleSheets";
import { getAllUserProfiles, getLoginLogs } from "@/lib/store";

export async function POST() {
  const user = await getSessionUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json(
      { error: "Chỉ quản trị viên mới có quyền đồng bộ Google Sheets." },
      { status: 403 }
    );
  }

  const scan = await scanDriveFolder();
  const profiles = getAllUserProfiles();
  const loginLogs = getLoginLogs();

  const result = await syncAllToGoogleSheets({
    scenes: scan.scenes,
    profiles,
    loginLogs,
  });

  return NextResponse.json(result);
}
