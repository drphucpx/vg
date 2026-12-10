import { NextRequest, NextResponse } from "next/server";
import { uploadMediaFile } from "@/lib/googleDrive";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const kind = formData.get("kind") === "audio" ? "audio" : "image";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Vui lòng chọn tệp hợp lệ để tải lên." },
        { status: 400 }
      );
    }

    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const result = await uploadMediaFile({
      fileName: file.name,
      mimeType:
        file.type || (kind === "audio" ? "audio/mpeg" : "image/jpeg"),
      buffer,
      kind,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("Upload media error:", err);
    return NextResponse.json(
      { error: "Tải tệp lên thất bại." },
      { status: 500 }
    );
  }
}
