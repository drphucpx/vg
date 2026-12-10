import { NextRequest, NextResponse } from "next/server";
import { deleteSceneById } from "@/lib/googleDrive";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { sceneId?: string; fileName?: string };
    if (!body.sceneId || !body.fileName) {
      return NextResponse.json({ error: "Thiếu thông tin cảnh." }, { status: 400 });
    }
    const result = await deleteSceneById(body.sceneId, body.fileName);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 403 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Không thể xóa cảnh." }, { status: 500 });
  }
}
