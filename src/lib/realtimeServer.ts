import type {
  ChatMessage,
  InteractionEvent,
  LightingPreset,
  LoungeRoomSnapshot,
  PlayerState,
  ScheduledSceneChange,
  SyncMusicState,
  WeatherPreset,
} from "@/types/lounge";
import { LOUNGE_SEATS } from "@/types/lounge";

type SseListener = (eventName: string, data: unknown) => void;

interface RealtimeHubState {
  activeSceneId: string;
  scheduledScene: ScheduledSceneChange | null;
  lighting: LightingPreset;
  weather: WeatherPreset;
  syncMusic: SyncMusicState;
  players: Record<string, PlayerState>;
  recentMessages: ChatMessage[];
  listeners: Set<SseListener>;
  botLoopStarted: boolean;
}

function createDemoBots(): Record<string, PlayerState> {
  const now = Date.now();
  return {
    "linh.tran@gmail.com": {
      id: "linh.tran@gmail.com",
      email: "linh.tran@gmail.com",
      displayName: "Trần Bảo Linh",
      bio: "Yêu hoàng hôn và nhạc lo-fi ngắm cảnh 🌅",
      position: [-4.2, 0.36, 1.4],
      targetPosition: [-4.2, 0.36, 1.4],
      rotationY: Math.PI,
      animState: "sit",
      activityText: "Đang ngồi ngắm cảnh",
      seatId: "seat-left-1",
      isBot: true,
      lastSeen: now,
      avatar: {
        skinColor: "#fef08a",
        hairStyle: "long",
        hairColor: "#3b2314",
        outfit: "dress",
        shirtColor: "#f472b6",
        pantsColor: "#9d174d",
        accessories: ["angel_wings"],
      },
    },
    "hoang.nam@gmail.com": {
      id: "hoang.nam@gmail.com",
      email: "hoang.nam@gmail.com",
      displayName: "Nguyễn Hoàng Nam",
      bio: "Minion 1 mắt thích nghe nhạc chill cuối ngày ☕",
      position: [2.8, 0, 2.9],
      targetPosition: [2.8, 0, 2.9],
      rotationY: Math.PI * 0.9,
      animState: "idle",
      activityText: "Đang đứng ngắm cảnh",
      seatId: null,
      isBot: true,
      lastSeen: now,
      avatar: {
        skinColor: "#facc15",
        hairStyle: "spiky",
        hairColor: "#111827",
        outfit: "hoodie",
        shirtColor: "#10b981",
        pantsColor: "#1e3a8a",
        accessories: ["headphones", "backpack"],
      },
    },
    "mai.phuong@gmail.com": {
      id: "mai.phuong@gmail.com",
      email: "mai.phuong@gmail.com",
      displayName: "Lê Mai Phương",
      bio: "Minion săn cực quang 360° & hoa anh đào 🌸",
      position: [-1.8, 0, 3.6],
      targetPosition: [-1.8, 0, 3.6],
      rotationY: Math.PI * 1.1,
      animState: "idle",
      activityText: "Đang dạo quanh sảnh",
      seatId: null,
      isBot: true,
      lastSeen: now,
      avatar: {
        skinColor: "#fde047",
        hairStyle: "ponytail",
        hairColor: "#1f2937",
        outfit: "kimono",
        shirtColor: "#c084fc",
        pantsColor: "#4c1d95",
        accessories: ["cap"],
      },
    },
  };
}

const globalHub = globalThis as unknown as {
  __scenicLoungeRealtimeHub?: RealtimeHubState;
};

function getHub(): RealtimeHubState {
  if (!globalHub.__scenicLoungeRealtimeHub) {
    const bots = createDemoBots();
    globalHub.__scenicLoungeRealtimeHub = {
      activeSceneId: "demo-scene-Anh1",
      scheduledScene: null,
      lighting: "sunset",
      weather: "fireflies",
      syncMusic: {
        enabled: false,
        trackId: null,
        isPlaying: true,
        positionSec: 0,
        updatedAtServerMs: Date.now(),
      },
      players: bots,
      recentMessages: [
        {
          id: "welcome-msg-1",
          channel: "room",
          fromEmail: "linh.tran@gmail.com",
          fromName: "Trần Bảo Linh",
          text: "Chào mừng bạn đến với 3D Scenic Lounge Pro! Khung cảnh Anh1 hôm nay chill quá ✨",
          timestamp: Date.now() - 120_000,
        },
      ],
      listeners: new Set(),
      botLoopStarted: false,
    };
  }

  const hub = globalHub.__scenicLoungeRealtimeHub;
  if (!hub.botLoopStarted) {
    hub.botLoopStarted = true;
    startBotSimulation(hub);
  }
  return hub;
}

function broadcast(hub: RealtimeHubState, eventName: string, data: unknown) {
  for (const listener of hub.listeners) {
    try {
      listener(eventName, data);
    } catch {
      // Ignore closed streams
    }
  }
}

const BOT_CHAT_LINES = [
  "Khung cảnh 3D hôm nay tuyệt đẹp quá!",
  "Nhạc chill nhẹ nhàng nghe thư giãn thật sự 🎵",
  "Có ai muốn thử chế độ vòm cầu 360° cực quang không?",
  "Đom đóm bay quanh sàn kính đẹp lung linh ✨",
  "Mọi người thử thả tim 3D hoặc mời cà phê nhau nhé ☕",
];

function startBotSimulation(hub: RealtimeHubState) {
  setInterval(() => {
    const now = Date.now();
    // Prune stale human players (> 45s without heartbeat)
    for (const [key, player] of Object.entries(hub.players)) {
      if (!player.isBot && now - player.lastSeen > 45_000) {
        delete hub.players[key];
        broadcast(hub, "player:leave", { email: key });
      }
    }

    // Check if scheduled scene change has arrived
    if (hub.scheduledScene && now >= hub.scheduledScene.targetTimestamp) {
      hub.activeSceneId = hub.scheduledScene.sceneId;
      hub.scheduledScene = null;
      broadcast(hub, "scene:committed", { activeSceneId: hub.activeSceneId });
    }

    // Gently animate one demo bot every tick
    const botList = Object.values(hub.players).filter((p) => p.isBot);
    if (botList.length === 0 || hub.listeners.size === 0) return;

    const bot = botList[Math.floor(Math.random() * botList.length)];
    const roll = Math.random();

    if (roll < 0.45) {
      // Stroll to a new scenic point
      const nx = Number(((Math.random() - 0.5) * 8.4).toFixed(2));
      const nz = Number((1.6 + Math.random() * 3.4).toFixed(2));
      bot.targetPosition = [nx, 0, nz];
      bot.position = [nx, 0, nz];
      bot.rotationY = Math.PI + (Math.random() - 0.5) * 0.7;
      bot.animState = "walk";
      bot.seatId = null;
      bot.activityText = "Đang dạo quanh sảnh";
      bot.lastSeen = now;
      broadcast(hub, "player:update", bot);
    } else if (roll < 0.72) {
      // Sit on a free seat
      const occupied = new Set(
        Object.values(hub.players)
          .map((p) => p.seatId)
          .filter(Boolean)
      );
      const freeSeat = LOUNGE_SEATS.find((s) => !occupied.has(s.id));
      if (freeSeat) {
        bot.position = [...freeSeat.position];
        bot.targetPosition = [...freeSeat.position];
        bot.rotationY = freeSeat.rotationY;
        bot.animState = "sit";
        bot.seatId = freeSeat.id;
        bot.activityText = "Đang ngồi ngắm cảnh";
        bot.lastSeen = now;
        broadcast(hub, "player:update", bot);
      }
    } else if (roll < 0.88) {
      bot.animState = "wave";
      bot.activityText = "Đang vẫy tay chào";
      bot.lastSeen = now;
      broadcast(hub, "player:update", bot);
    } else {
      // Occasional friendly chat message
      const text = BOT_CHAT_LINES[Math.floor(Math.random() * BOT_CHAT_LINES.length)];
      const msg: ChatMessage = {
        id: `bot-msg-${now}`,
        channel: "room",
        fromEmail: bot.email,
        fromName: bot.displayName,
        text,
        timestamp: now,
      };
      bot.speechBubble = { text, timestamp: now };
      hub.recentMessages.push(msg);
      if (hub.recentMessages.length > 60) {
        hub.recentMessages = hub.recentMessages.slice(-60);
      }
      broadcast(hub, "chat:message", msg);
      broadcast(hub, "player:update", bot);
    }
  }, 6500);
}

export function subscribeRealtime(listener: SseListener): () => void {
  const hub = getHub();
  hub.listeners.add(listener);
  return () => {
    hub.listeners.delete(listener);
  };
}

export function getRoomSnapshot(): LoungeRoomSnapshot {
  const hub = getHub();
  const now = Date.now();
  if (hub.scheduledScene && now >= hub.scheduledScene.targetTimestamp) {
    hub.activeSceneId = hub.scheduledScene.sceneId;
    hub.scheduledScene = null;
  }
  return {
    activeSceneId: hub.activeSceneId,
    scheduledScene: hub.scheduledScene,
    lighting: hub.lighting,
    weather: hub.weather,
    syncMusic: hub.syncMusic,
    players: hub.players,
    recentMessages: hub.recentMessages,
    serverTime: now,
  };
}

export function handleRealtimeAction(action: string, payload: Record<string, unknown>) {
  const hub = getHub();
  const now = Date.now();

  switch (action) {
    case "player:join":
    case "player:update": {
      const p = payload as unknown as PlayerState;
      if (!p?.email) return { ok: false };
      const key = p.email.toLowerCase();
      const existing = hub.players[key];
      const merged: PlayerState = {
        ...existing,
        ...p,
        id: key,
        email: key,
        isBot: false,
        lastSeen: now,
      };
      hub.players[key] = merged;
      broadcast(hub, "player:update", merged);
      return { ok: true, player: merged };
    }

    case "player:leave": {
      const email = String(payload.email || "").toLowerCase();
      if (email && hub.players[email] && !hub.players[email].isBot) {
        delete hub.players[email];
        broadcast(hub, "player:leave", { email });
      }
      return { ok: true };
    }

    case "scene:schedule": {
      const sceneId = String(payload.sceneId || "");
      const sceneName = String(payload.sceneName || "");
      const triggeredByEmail = String(payload.triggeredByEmail || "");
      const triggeredByName = String(payload.triggeredByName || "Khách");
      const delayMs = 3000;
      const scheduled: ScheduledSceneChange = {
        sceneId,
        sceneName,
        triggeredByEmail,
        triggeredByName,
        serverTimeAtTrigger: now,
        targetTimestamp: now + delayMs,
      };
      hub.scheduledScene = scheduled;
      broadcast(hub, "scene:scheduled", { scheduled, serverTime: now });

      setTimeout(() => {
        if (hub.scheduledScene?.targetTimestamp === scheduled.targetTimestamp) {
          hub.activeSceneId = scheduled.sceneId;
          hub.scheduledScene = null;
          broadcast(hub, "scene:committed", { activeSceneId: hub.activeSceneId });
        }
      }, delayMs);

      return { ok: true, scheduled, serverTime: now };
    }

    case "atmosphere:update": {
      if (payload.lighting) {
        hub.lighting = payload.lighting as LightingPreset;
      }
      if (payload.weather) {
        hub.weather = payload.weather as WeatherPreset;
      }
      broadcast(hub, "atmosphere:update", {
        lighting: hub.lighting,
        weather: hub.weather,
      });
      return { ok: true };
    }

    case "music:sync": {
      const next: SyncMusicState = {
        enabled: Boolean(payload.enabled),
        trackId: (payload.trackId as string | null) ?? hub.syncMusic.trackId,
        isPlaying:
          typeof payload.isPlaying === "boolean"
            ? payload.isPlaying
            : hub.syncMusic.isPlaying,
        positionSec:
          typeof payload.positionSec === "number" ? payload.positionSec : 0,
        updatedAtServerMs: now,
        updatedByName: String(payload.updatedByName || ""),
      };
      hub.syncMusic = next;
      broadcast(hub, "music:sync", { syncMusic: next, serverTime: now });
      return { ok: true, syncMusic: next };
    }

    case "chat:send": {
      const msg: ChatMessage = {
        id: `msg-${now}-${Math.random().toString(36).slice(2, 6)}`,
        channel: payload.channel === "dm" ? "dm" : "room",
        fromEmail: String(payload.fromEmail || "").toLowerCase(),
        fromName: String(payload.fromName || "Khách"),
        toEmail: payload.toEmail
          ? String(payload.toEmail).toLowerCase()
          : undefined,
        text: String(payload.text || "").slice(0, 400),
        timestamp: now,
      };
      if (msg.channel === "room") {
        hub.recentMessages.push(msg);
        if (hub.recentMessages.length > 60) {
          hub.recentMessages = hub.recentMessages.slice(-60);
        }
      }
      if (hub.players[msg.fromEmail]) {
        hub.players[msg.fromEmail].speechBubble = {
          text: msg.text,
          timestamp: now,
        };
        broadcast(hub, "player:update", hub.players[msg.fromEmail]);
      }
      broadcast(hub, "chat:message", msg);

      // If DM sent to a demo bot, have bot reply warmly after 1.4s!
      if (msg.channel === "dm" && msg.toEmail && hub.players[msg.toEmail]?.isBot) {
        const bot = hub.players[msg.toEmail];
        setTimeout(() => {
          const reply: ChatMessage = {
            id: `bot-dm-${Date.now()}`,
            channel: "dm",
            fromEmail: bot.email,
            fromName: bot.displayName,
            toEmail: msg.fromEmail,
            text: `Chào ${msg.fromName}! Rất vui được cùng ngắm cảnh với bạn nhé ✨`,
            timestamp: Date.now(),
          };
          broadcast(hub, "chat:message", reply);
        }, 1400);
      }

      return { ok: true, message: msg };
    }

    case "interaction:trigger": {
      const fromEmail = String(payload.fromEmail || "").toLowerCase();
      const toEmail = String(payload.toEmail || "").toLowerCase();
      const fromPlayer = hub.players[fromEmail];
      const toPlayer = hub.players[toEmail];
      const evt: InteractionEvent = {
        id: `int-${now}-${Math.random().toString(36).slice(2, 6)}`,
        type: payload.type as InteractionEvent["type"],
        fromEmail,
        fromName: String(payload.fromName || fromPlayer?.displayName || "Khách"),
        toEmail,
        toName: String(payload.toName || toPlayer?.displayName || "Bạn"),
        fromPos: (payload.fromPos as [number, number, number]) ||
          fromPlayer?.position || [0, 0, 3],
        toPos: (payload.toPos as [number, number, number]) ||
          toPlayer?.position || [0, 0, 2],
        timestamp: now,
      };
      broadcast(hub, "interaction:event", evt);

      // If target is a bot, react back after 1.2s!
      if (toPlayer?.isBot && evt.type !== "walk_next") {
        setTimeout(() => {
          toPlayer.animState = evt.type === "highfive" ? "dance" : "wave";
          toPlayer.activityText = `Vừa phản hồi ${evt.fromName}`;
          broadcast(hub, "player:update", toPlayer);
          if (evt.type === "heart" || evt.type === "wave") {
            const replyEvt: InteractionEvent = {
              id: `int-reply-${Date.now()}`,
              type: evt.type,
              fromEmail: toPlayer.email,
              fromName: toPlayer.displayName,
              toEmail: fromEmail,
              toName: evt.fromName,
              fromPos: toPlayer.position,
              toPos: evt.fromPos,
              timestamp: Date.now(),
            };
            broadcast(hub, "interaction:event", replyEvt);
          }
        }, 1200);
      }
      return { ok: true, event: evt };
    }

    default:
      return { ok: false, error: "Unknown action" };
  }
}
