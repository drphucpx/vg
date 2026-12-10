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
  maintenanceLoopStarted: boolean;
}

const globalHub = globalThis as unknown as {
  __scenicLoungeRealtimeHub?: RealtimeHubState;
};

function getHub(): RealtimeHubState {
  if (!globalHub.__scenicLoungeRealtimeHub) {
    globalHub.__scenicLoungeRealtimeHub = {
      activeSceneId: "",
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
      players: {},
      recentMessages: [],
      listeners: new Set(),
      maintenanceLoopStarted: false,
    };
  }

  const hub = globalHub.__scenicLoungeRealtimeHub;
  if (!hub.maintenanceLoopStarted) {
    hub.maintenanceLoopStarted = true;
    startMaintenanceLoop(hub);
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

function startMaintenanceLoop(hub: RealtimeHubState) {
  setInterval(() => {
    const now = Date.now();
    // Prune stale disconnected players (> 45s without heartbeat)
    for (const [key, player] of Object.entries(hub.players)) {
      if (now - player.lastSeen > 45_000) {
        delete hub.players[key];
        broadcast(hub, "player:leave", { email: key });
      }
    }

    // Commit scheduled synchronized scene switch when timestamp arrives
    if (hub.scheduledScene && now >= hub.scheduledScene.targetTimestamp) {
      hub.activeSceneId = hub.scheduledScene.sceneId;
      hub.scheduledScene = null;
      broadcast(hub, "scene:committed", { activeSceneId: hub.activeSceneId });
    }
  }, 3000);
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

export function handleRealtimeAction(
  action: string,
  payload: Record<string, unknown>
) {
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
      if (email && hub.players[email]) {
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
          fromPlayer?.position || [0, 0, 4.4],
        toPos: (payload.toPos as [number, number, number]) ||
          toPlayer?.position || [0, 0, 2],
        timestamp: now,
      };
      broadcast(hub, "interaction:event", evt);
      return { ok: true, event: evt };
    }

    default:
      return { ok: false, error: "Unknown action" };
  }
}
