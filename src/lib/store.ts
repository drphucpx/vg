import fs from "node:fs";
import path from "node:path";
import type { LoginLog, MusicTrack, SceneItem, UserProfile } from "@/types/lounge";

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
  return {
    profiles: {},
    loginLogs: [],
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
