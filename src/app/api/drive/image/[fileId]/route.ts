import { NextRequest, NextResponse } from "next/server";
import { getGoogleServiceAccountToken } from "@/lib/googleAuth";

export const dynamic = "force-dynamic";

/**
 * Proxies & optimizes Google Drive images (serves WebP 2K/4K fast thumbnails when available,
 * or full binary stream with aggressive browser caching so WebGL loads < 1s).
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  const { fileId } = await context.params;
  const isThumb = req.nextUrl.searchParams.get("thumb") === "1";
  const token = await getGoogleServiceAccountToken();

  if (!token) {
    return NextResponse.json(
      { error: "Google Drive Service Account chưa được cấu hình." },
      { status: 503 }
    );
  }

  try {
    // First check metadata for high-res Google CDN WebP thumbnail (handles >5MB images smoothly at 2K WebP!)
    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}?fields=thumbnailLink,mimeType,size&supportsAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (metaRes.ok) {
      const meta = (await metaRes.json()) as {
        thumbnailLink?: string;
        mimeType?: string;
        size?: string;
      };
      const fileSize = Number(meta.size || 0);
      // Use Google's edge 4K WebP resizing for thumbnails or large (>5MB) panoramas
      if (meta.thumbnailLink && (isThumb || fileSize > 5 * 1024 * 1024)) {
        const targetDim = isThumb ? "w640-rw" : "w4096-rw";
        const optimizedUrl = meta.thumbnailLink.replace(/=s\d+.*$/, `=${targetDim}`);
        const optRes = await fetch(optimizedUrl);
        if (optRes.ok) {
          const buf = await optRes.arrayBuffer();
          return new NextResponse(buf, {
            status: 200,
            headers: {
              "Content-Type": optRes.headers.get("content-type") || "image/webp",
              "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
            },
          });
        }
      }
    }

    // Fallback: direct media stream from Google Drive API
    const mediaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}?alt=media&supportsAllDrives=true`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (!mediaRes.ok) {
      return NextResponse.json({ error: "Không tải được ảnh Drive" }, { status: mediaRes.status });
    }

    const buf = await mediaRes.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": mediaRes.headers.get("content-type") || "image/jpeg",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Lỗi proxy ảnh Drive" }, { status: 500 });
  }
}
