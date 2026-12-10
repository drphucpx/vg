import { NextRequest, NextResponse } from "next/server";
import { handleRealtimeAction } from "@/lib/realtimeServer";

export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    if (!raw) return NextResponse.json({ ok: false }, { status: 400 });
    const body = JSON.parse(raw) as {
      action?: string;
      payload?: Record<string, unknown>;
    };
    if (!body.action) {
      return NextResponse.json({ error: "Missing action" }, { status: 400 });
    }
    const result = handleRealtimeAction(body.action, body.payload || {});
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Invalid realtime payload" }, { status: 400 });
  }
}
