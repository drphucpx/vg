import { NextResponse } from "next/server";
import { scanDriveFolder } from "@/lib/googleDrive";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await scanDriveFolder();
  return NextResponse.json(result);
}
