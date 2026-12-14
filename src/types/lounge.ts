export type SceneMode = "curved" | "cylinder360" | "sphere360";

export interface SceneItem {
  id: string;
  name: string;
  fileName: string;
  url: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  mode: SceneMode;
  isDefault: boolean;
  width?: number;
  height?: number;
  sizeBytes?: number;
  updatedAt: string;
  source: "drive" | "demo" | "upload";
}

export interface MusicTrack {
  id: string;
  title: string;
  fileName: string;
  orderNumber: number | null;
  streamUrl: string;
  mimeType: string;
  sizeBytes?: number;
  durationSec?: number;
  source: "drive" | "demo" | "upload";
}

export type HairStyle =
  | "short"
  | "long"
  | "bob"
  | "ponytail"
  | "spiky"
  | "curly"
  | "bun"
  | "mohawk";

export type OutfitStyle =
  | "casual"
  | "jacket"
  | "suit"
  | "hoodie"
  | "dress"
  | "kimono";

export type AccessoryType =
  | "sunglasses"
  | "cap"
  | "headphones"
  | "crown"
  | "backpack"
  | "angel_wings";

export type AvatarAnimState = "idle" | "walk" | "sit" | "wave" | "dance";

export interface AvatarConfig {
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  outfit: OutfitStyle;
  shirtColor: string;
  pantsColor: string;
  accessories: AccessoryType[];
}

export interface UserProfile {
  email: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
  lastPosition: [number, number, number];
  avatar: AvatarConfig;
  updatedAt: string;
}

export interface AuthUser {
  email: string;
  displayName: string;
  avatarUrl?: string;
  loginMethod: "Google OAuth" | "Email" | "Demo Gmail";
  isAdmin: boolean;
}

export interface PlayerState {
  id: string;
  email: string;
  displayName: string;
  bio: string;
  position: [number, number, number];
  targetPosition: [number, number, number];
  rotationY: number;
  animState: AvatarAnimState;
  activityText: string;
  seatId?: string | null;
  avatar: AvatarConfig;
  isBot?: boolean;
  lastSeen: number;
  speechBubble?: {
    text: string;
    timestamp: number;
  } | null;
}

export type LightingPreset = "dawn" | "day" | "sunset" | "night";
export type WeatherPreset = "fireflies" | "snow" | "rain" | "sakura" | "off";
export type CameraPreset = "overview" | "closeup" | "follow";

export type InteractionType =
  | "wave"
  | "heart"
  | "coffee"
  | "highfive"
  | "walk_next";

export interface InteractionEvent {
  id: string;
  type: InteractionType;
  fromEmail: string;
  fromName: string;
  toEmail: string;
  toName: string;
  fromPos: [number, number, number];
  toPos: [number, number, number];
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  channel: "room" | "dm";
  fromEmail: string;
  fromName: string;
  toEmail?: string;
  text: string;
  timestamp: number;
}

export interface ScheduledSceneChange {
  sceneId: string;
  sceneName: string;
  triggeredByEmail: string;
  triggeredByName: string;
  serverTimeAtTrigger: number;
  targetTimestamp: number;
}

export type PlayMode = "sequential" | "repeat_one" | "shuffle";

export interface SyncMusicState {
  enabled: boolean;
  trackId: string | null;
  isPlaying: boolean;
  positionSec: number;
  updatedAtServerMs: number;
  updatedByName?: string;
}

export interface LoginLog {
  LogID: string;
  LoginTime: string; // dd/MM/yyyy HH:mm:ss (Asia/Ho_Chi_Minh)
  Date: string; // dd/MM/yyyy
  Time: string; // HH:mm:ss
  Email: string;
  DisplayName: string;
  LoginMethod: "Google OAuth" | "Email" | "Demo Gmail";
  ActiveScene: string;
  LastActiveTime: string; // dd/MM/yyyy HH:mm:ss (Asia/Ho_Chi_Minh)
  DurationSeconds: number;
  DurationText: string; // e.g. "12 phút 30 giây"
  startedAtMs?: number;
}

export interface LoungeRoomSnapshot {
  activeSceneId: string;
  scheduledScene: ScheduledSceneChange | null;
  lighting: LightingPreset;
  weather: WeatherPreset;
  syncMusic: SyncMusicState;
  players: Record<string, PlayerState>;
  recentMessages: ChatMessage[];
  serverTime: number;
}

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  skinColor: "#fde047",
  hairStyle: "short",
  hairColor: "#111827",
  outfit: "casual",
  shirtColor: "#2563eb",
  pantsColor: "#1e3a8a",
  accessories: ["headphones"],
};

export const LOUNGE_SEATS: Array<{
  id: string;
  label: string;
  position: [number, number, number];
  rotationY: number;
}> = [
  { id: "seat-left-1", label: "Ghế ngắm cảnh Trái 1", position: [-4.2, 0.36, 1.4], rotationY: Math.PI },
  { id: "seat-left-2", label: "Ghế ngắm cảnh Trái 2", position: [-2.4, 0.36, 1.7], rotationY: Math.PI },
  { id: "seat-center", label: "Sofa Trung Tâm", position: [0, 0.36, 2.1], rotationY: Math.PI },
  { id: "seat-right-1", label: "Ghế ngắm cảnh Phải 1", position: [2.4, 0.36, 1.7], rotationY: Math.PI },
  { id: "seat-right-2", label: "Ghế ngắm cảnh Phải 2", position: [4.2, 0.36, 1.4], rotationY: Math.PI },
];
