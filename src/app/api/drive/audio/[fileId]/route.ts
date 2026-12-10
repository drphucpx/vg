import { NextRequest, NextResponse } from "next/server";
import { getGoogleServiceAccountToken } from "@/lib/googleAuth";

export const dynamic = "force-dynamic";

/**
 * Direct HTTP Range (206 Partial Content) streaming proxy for Google Drive audio.
 * Removes Apps Script's 18MB size ceiling and supports instant seeking!
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  const { fileId } = await context.params;
  const token = await getGoogleServiceAccountToken();

  if (!token) {
    return NextResponse.json(
      { error: "Google Drive Service Account chưa được cấu hình." },
      { status: 503 }
    );
  }

  const range = req.headers.get("range");
  const upstreamHeaders: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (range) {
    upstreamHeaders.Range = range;
  }

  try {
    const upstream = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}?alt=media&supportsAllDrives=true`,
      { headers: upstreamHeaders }
    );

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: "Không phát được tệp âm thanh từ Drive." },
        { status: upstream.status }
      );
    }

    const resHeaders = new Headers();
    resHeaders.set(
      "Content-Type",
      upstream.headers.get("content-type") || "audio/mpeg"
    );
    resHeaders.set("Accept-Ranges", "bytes");
    resHeaders.set("Cache-Control", "public, max-age=3600");

    const contentLength = upstream.headers.get("content-length");
    if (contentLength) resHeaders.set("Content-Length", contentLength);

    const contentRange = upstream.headers.get("content-range");
    if (contentRange) resHeaders.set("Content-Range", contentRange);

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi streaming âm thanh từ Google Drive." },
      { status: 500 }
    );
  }
}
