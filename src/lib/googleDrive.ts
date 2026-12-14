import fs from "node:fs";
import path from "node:path";
import type { MusicTrack, SceneItem, SceneMode } from "@/types/lounge";
import { getGoogleServiceAccountToken } from "@/lib/googleAuth";
import {
  addUploadedScene,
  addUploadedTrack,
  getDeletedDemoSceneIds,
  getUploadedScenes,
  getUploadedTracks,
  removeLocalScene,
} from "@/lib/store";

export const DEFAULT_DRIVE_FOLDER_ID =
  process.env.GOOGLE_DRIVE_FOLDER_ID || "1NP5Csh5z1jTIheNFhNU3IH9plYYsb2tJ";

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".svg"]);
const AUDIO_EXTS = new Set([".mp3", ".wav", ".m4a", ".ogg", ".aac", ".flac"]);

export function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, "");
}

export function isDefaultAnh1(fileName: string): boolean {
  return stripExtension(fileName).trim().toLowerCase() === "anh1";
}

export function detectSceneMode(
  fileName: string,
  width?: number,
  height?: number
): SceneMode {
  const base = stripExtension(fileName).trim().toLowerCase();
  if (base === "anh1" || base === "anh2" || base === "anh6") {
    return "curved";
  }
  if (/equi/i.test(fileName)) {
    return "sphere360";
  }
  if (width && height && height > 0) {
    const ratio = width / height;
    if (ratio >= 1.9 && ratio <= 2.1) {
      return "sphere360";
    }
    if (ratio >= 3.2 && ratio <= 5.0) {
      return "cylinder360";
    }
  }
  if (/^anh[345]\b/i.test(base) || /360|pano/i.test(fileName)) {
    return "cylinder360";
  }
  return "curved";
}

export function extractTrackOrderNumber(fileName: string): number | null {
  const match = fileName.trim().match(/^(\d+)/);
  if (!match) return null;
  const num = parseInt(match[1], 10);
  return Number.isFinite(num) ? num : null;
}

export function sortScenesWithDefaultFirst(scenes: SceneItem[]): SceneItem[] {
  return [...scenes].sort((a, b) => {
    if (a.isDefault && !b.isDefault) return -1;
    if (!a.isDefault && b.isDefault) return 1;
    return a.name.localeCompare(b.name, "vi", { numeric: true, sensitivity: "base" });
  });
}

export function sortTracksNumerically(tracks: MusicTrack[]): MusicTrack[] {
  return [...tracks].sort((a, b) => {
    if (a.orderNumber !== null && b.orderNumber !== null) {
      if (a.orderNumber !== b.orderNumber) return a.orderNumber - b.orderNumber;
      return a.fileName.localeCompare(b.fileName, "vi", { numeric: true });
    }
    if (a.orderNumber !== null) return -1;
    if (b.orderNumber !== null) return 1;
    return a.fileName.localeCompare(b.fileName, "vi", { numeric: true });
  });
}

interface DriveFileEntry {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  thumbnailLink?: string;
  imageMediaMetadata?: {
    width?: number;
    height?: number;
  };
}

export interface DriveScanResult {
  mode: "google-drive" | "demo-local";
  folderId: string;
  scannedAt: string;
  scenes: SceneItem[];
  tracks: MusicTrack[];
  message?: string;
}

/**
 * Static Edge-CDN manifest for pre-optimized 3-tier scenes (works reliably on Vercel
 * serverless functions where public/ is served from Edge CDN rather than Lambda disk).
 */
const BUNDLED_CDN_SCENES: SceneItem[] = [
  {
    id: "demo-scene-Anh1",
    name: "Anh1",
    fileName: "Anh1.JPG",
    url: "/demo/Anh1.JPG",
    previewUrl: "/demo/fast/Anh1.JPG",
    thumbnailUrl: "/demo/thumbs/Anh1.JPG",
    mode: "curved",
    isDefault: true,
    width: 2560,
    height: 1180,
    updatedAt: "2026-12-14T00:00:00.000Z",
    source: "demo",
  },
  {
    id: "demo-scene-Anh3",
    name: "Anh3",
    fileName: "Anh3.jpg",
    url: "/demo/Anh3.jpg",
    previewUrl: "/demo/fast/Anh3.jpg",
    thumbnailUrl: "/demo/thumbs/Anh3.jpg",
    mode: "cylinder360",
    isDefault: false,
    width: 4096,
    height: 1149,
    updatedAt: "2026-12-14T00:00:00.000Z",
    source: "demo",
  },
  {
    id: "demo-scene-Anh4",
    name: "Anh4",
    fileName: "Anh4.jpg",
    url: "/demo/Anh4.jpg",
    previewUrl: "/demo/fast/Anh4.jpg",
    thumbnailUrl: "/demo/thumbs/Anh4.jpg",
    mode: "cylinder360",
    isDefault: false,
    width: 4096,
    height: 934,
    updatedAt: "2026-12-14T00:00:00.000Z",
    source: "demo",
  },
  {
    id: "demo-scene-Anh5",
    name: "Anh5",
    fileName: "Anh5.jpg",
    url: "/demo/Anh5.jpg",
    previewUrl: "/demo/fast/Anh5.jpg",
    thumbnailUrl: "/demo/thumbs/Anh5.jpg",
    mode: "cylinder360",
    isDefault: false,
    width: 4096,
    height: 949,
    updatedAt: "2026-12-14T00:00:00.000Z",
    source: "demo",
  },
  {
    id: "demo-scene-Anh6",
    name: "Anh6",
    fileName: "Anh6.jpg",
    url: "/demo/Anh6.jpg",
    previewUrl: "/demo/fast/Anh6.jpg",
    thumbnailUrl: "/demo/thumbs/Anh6.jpg",
    mode: "curved",
    isDefault: false,
    width: 4096,
    height: 705,
    updatedAt: "2026-12-14T00:00:00.000Z",
    source: "demo",
  },
];

function scanLocalDemoDirectory(): { scenes: SceneItem[]; tracks: MusicTrack[] } {
  const demoDir = path.join(process.cwd(), "public", "demo");
  const deletedIds = new Set(getDeletedDemoSceneIds());
  const scenes: SceneItem[] = [];
  const tracks: MusicTrack[] = [];

  if (fs.existsSync(demoDir)) {
    const files = fs.readdirSync(demoDir);
    for (const fileName of files) {
      const ext = path.extname(fileName).toLowerCase();
      const fullPath = path.join(demoDir, fileName);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;

      if (IMAGE_EXTS.has(ext)) {
        const id = `demo-scene-${stripExtension(fileName)}`;
        const isDefault = isDefaultAnh1(fileName);
        if (!isDefault && deletedIds.has(id)) continue;

        const mode = detectSceneMode(fileName);
        const fastExists = fs.existsSync(path.join(demoDir, "fast", fileName));
        const thumbExists = fs.existsSync(path.join(demoDir, "thumbs", fileName));
        scenes.push({
          id,
          name: stripExtension(fileName).replace(/_/g, " "),
          fileName,
          url: `/demo/${encodeURIComponent(fileName)}`,
          previewUrl: fastExists
            ? `/demo/fast/${encodeURIComponent(fileName)}`
            : `/demo/${encodeURIComponent(fileName)}`,
          thumbnailUrl: thumbExists
            ? `/demo/thumbs/${encodeURIComponent(fileName)}`
            : `/demo/${encodeURIComponent(fileName)}`,
          mode,
          isDefault,
          width: mode === "sphere360" ? 2048 : 1920,
          height: mode === "sphere360" ? 1024 : 1080,
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
          source: "demo",
        });
      } else if (AUDIO_EXTS.has(ext)) {
        const id = `demo-track-${stripExtension(fileName)}`;
        tracks.push({
          id,
          title: stripExtension(fileName),
          fileName,
          orderNumber: extractTrackOrderNumber(fileName),
          streamUrl: `/demo/${encodeURIComponent(fileName)}`,
          mimeType: ext === ".wav" ? "audio/wav" : "audio/mpeg",
          sizeBytes: stat.size,
          source: "demo",
        });
      }
    }
  }

  // Fallback to static Edge-CDN manifest when public/ isn't mounted in Serverless Lambda
  const effectiveScenes =
    scenes.length > 0
      ? scenes
      : BUNDLED_CDN_SCENES.filter((s) => s.isDefault || !deletedIds.has(s.id));

  // Merge local uploads stored in public/uploads
  const uploadedScenes = getUploadedScenes();
  const uploadedTracks = getUploadedTracks();

  return {
    scenes: sortScenesWithDefaultFirst([...effectiveScenes, ...uploadedScenes]),
    tracks: sortTracksNumerically([...tracks, ...uploadedTracks]),
  };
}

export async function scanDriveFolder(): Promise<DriveScanResult> {
  const folderId = DEFAULT_DRIVE_FOLDER_ID;
  const token = await getGoogleServiceAccountToken();

  if (!token) {
    const local = scanLocalDemoDirectory();
    return {
      mode: "demo-local",
      folderId,
      scannedAt: new Date().toISOString(),
      scenes: local.scenes,
      tracks: local.tracks,
      message:
        "Đang chạy Chế độ Demo cục bộ (chưa cấu hình Google Service Account). Đã nạp ảnh Anh1, ảnh 360° & nhạc 01→10.",
    };
  }

  try {
    const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
    const fields = encodeURIComponent(
      "files(id,name,mimeType,size,modifiedTime,thumbnailLink,imageMediaMetadata)"
    );
    const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Google Drive API error ${res.status}: ${await res.text()}`);
    }

    const data = (await res.json()) as { files?: DriveFileEntry[] };
    const files = data.files ?? [];

    const scenes: SceneItem[] = [];
    const tracks: MusicTrack[] = [];

    // Index pre-optimized 8K static assets in public/demo/ for instant Edge CDN serving
    const local = scanLocalDemoDirectory();
    const localSceneByBase = new Map(
      local.scenes.map((s) => [stripExtension(s.fileName).toLowerCase(), s])
    );

    for (const file of files) {
      const ext = path.extname(file.name).toLowerCase();
      const isImage =
        file.mimeType.startsWith("image/") || IMAGE_EXTS.has(ext);
      const isAudio =
        file.mimeType.startsWith("audio/") || AUDIO_EXTS.has(ext);

      if (isImage) {
        const width = file.imageMediaMetadata?.width;
        const height = file.imageMediaMetadata?.height;
        const isDefault = isDefaultAnh1(file.name);
        const baseKey = stripExtension(file.name).toLowerCase();
        const static8k = localSceneByBase.get(baseKey);

        scenes.push({
          id: file.id,
          name: stripExtension(file.name),
          fileName: file.name,
          // Serve pre-optimized 4K Edge CDN static image + 50KB fast preview + 5KB UI thumb when available,
          // otherwise stream live from Google Drive proxy with 3-tier WebP (?thumb=1 / ?fast=1 / full)!
          url: static8k ? static8k.url : `/api/drive/image/${file.id}`,
          previewUrl: static8k
            ? static8k.previewUrl
            : `/api/drive/image/${file.id}?fast=1`,
          thumbnailUrl: static8k
            ? static8k.thumbnailUrl
            : `/api/drive/image/${file.id}?thumb=1`,
          mode: detectSceneMode(file.name, width, height),
          isDefault,
          width,
          height,
          sizeBytes: file.size ? Number(file.size) : undefined,
          updatedAt: file.modifiedTime || new Date().toISOString(),
          source: "drive",
        });
      } else if (isAudio) {
        tracks.push({
          id: file.id,
          title: stripExtension(file.name),
          fileName: file.name,
          orderNumber: extractTrackOrderNumber(file.name),
          streamUrl: `/api/drive/audio/${file.id}`,
          mimeType: file.mimeType || "audio/mpeg",
          sizeBytes: file.size ? Number(file.size) : undefined,
          source: "drive",
        });
      }
    }

    // Merge any remaining bundled local scenes not yet in Drive
    const driveBaseNames = new Set(
      scenes.map((s) => stripExtension(s.fileName).toLowerCase())
    );
    const mergedScenes = [
      ...scenes,
      ...local.scenes.filter(
        (s) => !driveBaseNames.has(stripExtension(s.fileName).toLowerCase())
      ),
    ];

    return {
      mode: "google-drive",
      folderId,
      scannedAt: new Date().toISOString(),
      scenes: sortScenesWithDefaultFirst(
        mergedScenes.length > 0 ? mergedScenes : local.scenes
      ),
      tracks: sortTracksNumerically(
        tracks.length > 0 ? tracks : local.tracks
      ),
    };
  } catch (err) {
    console.error("Google Drive scan failed, falling back to demo:", err);
    const local = scanLocalDemoDirectory();
    return {
      mode: "demo-local",
      folderId,
      scannedAt: new Date().toISOString(),
      scenes: local.scenes,
      tracks: local.tracks,
      message: "Không thể kết nối Google Drive, tự động chuyển sang chế độ Demo cục bộ.",
    };
  }
}

export async function uploadMediaFile(opts: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  kind: "image" | "audio";
}): Promise<{ scene?: SceneItem; track?: MusicTrack; mode: "google-drive" | "demo-local" }> {
  const token = await getGoogleServiceAccountToken();
  const folderId = DEFAULT_DRIVE_FOLDER_ID;

  if (token) {
    const boundary = "-------3dScenicLoungeBoundary" + Date.now();
    const metadata = JSON.stringify({
      name: opts.fileName,
      parents: [folderId],
    });
    const preamble = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${opts.mimeType}\r\n\r\n`
    );
    const epilogue = Buffer.from(`\r\n--${boundary}--`);
    const body = Buffer.concat([preamble, opts.buffer, epilogue]);

    const uploadRes = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,imageMediaMetadata",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    );

    if (uploadRes.ok) {
      const file = (await uploadRes.json()) as DriveFileEntry;
      if (opts.kind === "image") {
        return {
          mode: "google-drive",
          scene: {
            id: file.id,
            name: stripExtension(file.name),
            fileName: file.name,
            url: `/api/drive/image/${file.id}`,
            thumbnailUrl: `/api/drive/image/${file.id}?thumb=1`,
            mode: detectSceneMode(
              file.name,
              file.imageMediaMetadata?.width,
              file.imageMediaMetadata?.height
            ),
            isDefault: isDefaultAnh1(file.name),
            sizeBytes: file.size ? Number(file.size) : opts.buffer.length,
            updatedAt: file.modifiedTime || new Date().toISOString(),
            source: "drive",
          },
        };
      }
      return {
        mode: "google-drive",
        track: {
          id: file.id,
          title: stripExtension(file.name),
          fileName: file.name,
          orderNumber: extractTrackOrderNumber(file.name),
          streamUrl: `/api/drive/audio/${file.id}`,
          mimeType: file.mimeType || opts.mimeType,
          sizeBytes: file.size ? Number(file.size) : opts.buffer.length,
          source: "drive",
        },
      };
    }
  }

  // Demo Local Upload fallback -> save to public/uploads
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });
  const safeName = `${Date.now()}-${opts.fileName.replace(/[^a-zA-Z0-9._ -]/g, "_")}`;
  fs.writeFileSync(path.join(uploadsDir, safeName), opts.buffer);
  const publicUrl = `/uploads/${encodeURIComponent(safeName)}`;

  if (opts.kind === "image") {
    const scene: SceneItem = {
      id: `upload-scene-${Date.now()}`,
      name: stripExtension(opts.fileName),
      fileName: opts.fileName,
      url: publicUrl,
      thumbnailUrl: publicUrl,
      mode: detectSceneMode(opts.fileName),
      isDefault: isDefaultAnh1(opts.fileName),
      sizeBytes: opts.buffer.length,
      updatedAt: new Date().toISOString(),
      source: "upload",
    };
    addUploadedScene(scene);
    return { mode: "demo-local", scene };
  }

  const track: MusicTrack = {
    id: `upload-track-${Date.now()}`,
    title: stripExtension(opts.fileName),
    fileName: opts.fileName,
    orderNumber: extractTrackOrderNumber(opts.fileName),
    streamUrl: publicUrl,
    mimeType: opts.mimeType,
    sizeBytes: opts.buffer.length,
    source: "upload",
  };
  addUploadedTrack(track);
  return { mode: "demo-local", track };
}

export async function deleteSceneById(
  sceneId: string,
  fileName: string
): Promise<{ ok: boolean; error?: string }> {
  if (isDefaultAnh1(fileName)) {
    return {
      ok: false,
      error: "Không thể xóa ảnh mặc định Anh1 (được bảo vệ tự động).",
    };
  }

  if (sceneId.startsWith("demo-") || sceneId.startsWith("upload-")) {
    removeLocalScene(sceneId);
    return { ok: true };
  }

  const token = await getGoogleServiceAccountToken();
  if (!token) {
    removeLocalScene(sceneId);
    return { ok: true };
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(sceneId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    return { ok: false, error: "Không thể xóa tệp trên Google Drive." };
  }
  return { ok: true };
}
