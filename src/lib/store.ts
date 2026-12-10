import fs from "node:fs";
import path from "node:path";
import type { LoginLog, MusicTrack, SceneItem, UserProfile } from "@/types/lounge";
import { DEFAULT_AVATAR_CONFIG } from "@/types/lounge";
import { formatDurationText, formatVietnamDateTime } from "@/lib/analytics";

interface PersistentStoreData {
  profiles: Record<string, UserProfile>;
  loginLogs: LoginLog[];
  uploadedScenes: SceneItem[];
  uploadedTracks: MusicTrack[];
  deletedDemoSceneIds: string[];
}

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

function createInitialSeedData(): PersistentStoreData {
  const now = Date.now();
  const makeLog = (
    offsetMinutesAgo: number,
    durationSec: number,
    email: string,
    displayName: string,
    activeScene: string,
    method: "Google OAuth" | "Demo Gmail" = "Demo Gmail",
    idx = 1
  ): LoginLog => {
    const start = new Date(now - offsetMinutesAgo * 60 * 1000);
    const end = new Date(start.getTime() + durationSec * 1000);
    const startFmt = formatVietnamDateTime(start);
    const endFmt = formatVietnamDateTime(end);
    const [dd, mm, yyyy] = startFmt.date.split("/");
    return {
      LogID: `LOG-${yyyy}${mm}${dd}-SEED${idx}`,
      LoginTime: startFmt.full,
      Date: startFmt.date,
      Time: startFmt.time,
      Email: email,
      DisplayName: displayName,
      LoginMethod: method,
      ActiveScene: activeScene,
      LastActiveTime: endFmt.full,
      DurationSeconds: durationSec,
      DurationText: formatDurationText(durationSec),
      startedAtMs: start.getTime(),
    };
  };

  return {
    profiles: {
      "admin@scenic-lounge.demo": {
        email: "admin@scenic-lounge.demo",
        displayName: "King Bob (Admin)",
        bio: "Bello! Chào mừng bạn đến với 3D Scenic Lounge Pro 🍌✨",
        lastPosition: [0, 0, 4.4],
        avatar: {
          ...DEFAULT_AVATAR_CONFIG,
          skinColor: "#fde047",
          hairStyle: "short",
          outfit: "casual",
          shirtColor: "#2563eb",
          pantsColor: "#1e3a8a",
          accessories: ["crown"],
        },
        updatedAt: new Date(now).toISOString(),
      },
      "linh.tran@gmail.com": {
        email: "linh.tran@gmail.com",
        displayName: "Trần Bảo Linh",
        bio: "Minion yêu hoàng hôn và nhạc lo-fi ngắm cảnh 🌅",
        lastPosition: [-3.2, 0, 2.5],
        avatar: {
          skinColor: "#fef08a",
          hairStyle: "long",
          hairColor: "#3b2314",
          outfit: "dress",
          shirtColor: "#f472b6",
          pantsColor: "#9d174d",
          accessories: ["angel_wings"],
        },
        updatedAt: new Date(now).toISOString(),
      },
      "hoang.nam@gmail.com": {
        email: "hoang.nam@gmail.com",
        displayName: "Nguyễn Hoàng Nam",
        bio: "Minion 1 mắt thích nghe nhạc chill cuối ngày ☕",
        lastPosition: [3.4, 0, 2.8],
        avatar: {
          skinColor: "#facc15",
          hairStyle: "spiky",
          hairColor: "#111827",
          outfit: "hoodie",
          shirtColor: "#10b981",
          pantsColor: "#1e3a8a",
          accessories: ["headphones", "backpack"],
        },
        updatedAt: new Date(now).toISOString(),
      },
      "mai.phuong@gmail.com": {
        email: "mai.phuong@gmail.com",
        displayName: "Lê Mai Phương",
        bio: "Minion săn cực quang 360° & hoa anh đào 🌸",
        lastPosition: [-1.4, 0, 4.1],
        avatar: {
          skinColor: "#fde047",
          hairStyle: "ponytail",
          hairColor: "#1f2937",
          outfit: "kimono",
          shirtColor: "#c084fc",
          pantsColor: "#4c1d95",
          accessories: ["cap"],
        },
        updatedAt: new Date(now).toISOString(),
      },
    },
    loginLogs: [
      makeLog(185, 1420, "linh.tran@gmail.com", "Trần Bảo Linh", "Anh1", "Google OAuth", 1),
      makeLog(140, 895, "hoang.nam@gmail.com", "Nguyễn Hoàng Nam", "Anh2_Aurora_360_Pano", "Google OAuth", 2),
      makeLog(95, 1840, "mai.phuong@gmail.com", "Lê Mai Phương", "Anh3_Kyoto_Sakura", "Google OAuth", 3),
      makeLog(60, 750, "admin@scenic-lounge.demo", "Quản trị viên Lounge", "Anh1", "Demo Gmail", 4),
      makeLog(35, 610, "linh.tran@gmail.com", "Trần Bảo Linh", "Anh2_Aurora_360_Pano", "Google OAuth", 5),
    ],
    uploadedScenes: [],
    uploadedTracks: [],
    deletedDemoSceneIds: [],
  };
}

const globalForStore = globalThis as unknown as {
  __scenicLoungeStore?: PersistentStoreData;
};

function loadStore(): PersistentStoreData {
  if (globalForStore.__scenicLoungeStore) {
    return globalForStore.__scenicLoungeStore;
  }

  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw) as PersistentStoreData;
      globalForStore.__scenicLoungeStore = {
        ...createInitialSeedData(),
        ...parsed,
      };
      return globalForStore.__scenicLoungeStore;
    }
  } catch {
    // Fallback to seed data if corrupt
  }

  const seeded = createInitialSeedData();
  globalForStore.__scenicLoungeStore = seeded;
  persistStore(seeded);
  return seeded;
}

function persistStore(data: PersistentStoreData) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // In read-only serverless environments (like Vercel), keep in-memory gracefully
  }
}

export function getUserProfile(email: string): UserProfile | null {
  const store = loadStore();
  return store.profiles[email.toLowerCase()] ?? null;
}

export function getAllUserProfiles(): UserProfile[] {
  const store = loadStore();
  return Object.values(store.profiles);
}

export function upsertUserProfile(profile: UserProfile): UserProfile {
  const store = loadStore();
  const key = profile.email.toLowerCase();
  const updated: UserProfile = {
    ...profile,
    email: key,
    updatedAt: new Date().toISOString(),
  };
  store.profiles[key] = updated;
  persistStore(store);
  return updated;
}

export function getLoginLogs(): LoginLog[] {
  const store = loadStore();
  return [...store.loginLogs].sort(
    (a, b) => (b.startedAtMs ?? 0) - (a.startedAtMs ?? 0)
  );
}

export function createLoginLog(log: LoginLog): LoginLog {
  const store = loadStore();
  store.loginLogs.unshift(log);
  if (store.loginLogs.length > 500) {
    store.loginLogs = store.loginLogs.slice(0, 500);
  }
  persistStore(store);
  return log;
}

export function updateLoginLog(
  logId: string,
  patch: Partial<LoginLog>
): LoginLog | null {
  const store = loadStore();
  const idx = store.loginLogs.findIndex((l) => l.LogID === logId);
  if (idx === -1) return null;
  const current = store.loginLogs[idx];
  const updated: LoginLog = { ...current, ...patch };
  store.loginLogs[idx] = updated;
  persistStore(store);
  return updated;
}

export function getUploadedScenes(): SceneItem[] {
  return loadStore().uploadedScenes;
}

export function addUploadedScene(scene: SceneItem) {
  const store = loadStore();
  store.uploadedScenes.push(scene);
  persistStore(store);
}

export function removeLocalScene(sceneId: string) {
  const store = loadStore();
  store.uploadedScenes = store.uploadedScenes.filter((s) => s.id !== sceneId);
  if (!store.deletedDemoSceneIds.includes(sceneId)) {
    store.deletedDemoSceneIds.push(sceneId);
  }
  persistStore(store);
}

export function getDeletedDemoSceneIds(): string[] {
  return loadStore().deletedDemoSceneIds;
}

export function getUploadedTracks(): MusicTrack[] {
  return loadStore().uploadedTracks;
}

export function addUploadedTrack(track: MusicTrack) {
  const store = loadStore();
  store.uploadedTracks.push(track);
  persistStore(store);
}
