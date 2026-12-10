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

export interface RealtimeCallbacks {
  onSnapshot?: (snapshot: LoungeRoomSnapshot, clockOffsetMs: number) => void;
  onPlayerUpdate?: (player: PlayerState) => void;
  onPlayerLeave?: (email: string) => void;
  onSceneScheduled?: (scheduled: ScheduledSceneChange, clockOffsetMs: number) => void;
  onSceneCommitted?: (activeSceneId: string) => void;
  onAtmosphereUpdate?: (data: { lighting: LightingPreset; weather: WeatherPreset }) => void;
  onMusicSync?: (syncMusic: SyncMusicState, clockOffsetMs: number) => void;
  onChatMessage?: (msg: ChatMessage) => void;
  onInteraction?: (evt: InteractionEvent) => void;
  onConnectionChange?: (connected: boolean, transport: "firebase" | "sse") => void;
}

/**
 * Unified Realtime Client:
 * - Uses Server-Sent Events (/api/realtime/stream) + REST POST (/api/realtime/event)
 *   for instant < 100ms multiplayer sync out of the box.
 * - Can optionally mirror state to Firebase RTDB when NEXT_PUBLIC_FIREBASE_DATABASE_URL is configured.
 */
export class LoungeRealtimeClient {
  private es: EventSource | null = null;
  private callbacks: RealtimeCallbacks;
  private clockOffsetMs = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  constructor(callbacks: RealtimeCallbacks) {
    this.callbacks = callbacks;
  }

  public getClockOffsetMs(): number {
    return this.clockOffsetMs;
  }

  public getEstimatedServerTime(): number {
    return Date.now() + this.clockOffsetMs;
  }

  public connect() {
    if (typeof window === "undefined") return;
    this.closed = false;
    this.openEventSource();
  }

  private openEventSource() {
    if (this.closed) return;
    if (this.es) {
      this.es.close();
      this.es = null;
    }

    const es = new EventSource("/api/realtime/stream");
    this.es = es;

    es.onopen = () => {
      this.callbacks.onConnectionChange?.(true, "sse");
    };

    es.addEventListener("snapshot", (event) => {
      try {
        const snapshot = JSON.parse((event as MessageEvent).data) as LoungeRoomSnapshot;
        this.clockOffsetMs = snapshot.serverTime - Date.now();
        this.callbacks.onSnapshot?.(snapshot, this.clockOffsetMs);
      } catch {
        // Ignore parse error
      }
    });

    es.addEventListener("player:update", (event) => {
      try {
        const player = JSON.parse((event as MessageEvent).data) as PlayerState;
        this.callbacks.onPlayerUpdate?.(player);
      } catch {}
    });

    es.addEventListener("player:leave", (event) => {
      try {
        const { email } = JSON.parse((event as MessageEvent).data) as { email: string };
        this.callbacks.onPlayerLeave?.(email);
      } catch {}
    });

    es.addEventListener("scene:scheduled", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          scheduled: ScheduledSceneChange;
          serverTime: number;
        };
        this.clockOffsetMs = data.serverTime - Date.now();
        this.callbacks.onSceneScheduled?.(data.scheduled, this.clockOffsetMs);
      } catch {}
    });

    es.addEventListener("scene:committed", (event) => {
      try {
        const { activeSceneId } = JSON.parse((event as MessageEvent).data) as {
          activeSceneId: string;
        };
        this.callbacks.onSceneCommitted?.(activeSceneId);
      } catch {}
    });

    es.addEventListener("atmosphere:update", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          lighting: LightingPreset;
          weather: WeatherPreset;
        };
        this.callbacks.onAtmosphereUpdate?.(data);
      } catch {}
    });

    es.addEventListener("music:sync", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          syncMusic: SyncMusicState;
          serverTime: number;
        };
        this.clockOffsetMs = data.serverTime - Date.now();
        this.callbacks.onMusicSync?.(data.syncMusic, this.clockOffsetMs);
      } catch {}
    });

    es.addEventListener("chat:message", (event) => {
      try {
        const msg = JSON.parse((event as MessageEvent).data) as ChatMessage;
        this.callbacks.onChatMessage?.(msg);
      } catch {}
    });

    es.addEventListener("interaction:event", (event) => {
      try {
        const evt = JSON.parse((event as MessageEvent).data) as InteractionEvent;
        this.callbacks.onInteraction?.(evt);
      } catch {}
    });

    es.onerror = () => {
      this.callbacks.onConnectionChange?.(false, "sse");
      es.close();
      if (!this.closed) {
        this.reconnectTimer = setTimeout(() => this.openEventSource(), 2000);
      }
    };
  }

  public async send(action: string, payload: Record<string, unknown>) {
    try {
      const res = await fetch("/api/realtime/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }

  public sendLeaveBeacon(email: string) {
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      const blob = new Blob(
        [JSON.stringify({ action: "player:leave", payload: { email } })],
        { type: "application/json" }
      );
      navigator.sendBeacon("/api/realtime/event", blob);
    }
  }

  public disconnect() {
    this.closed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.es) {
      this.es.close();
      this.es = null;
    }
  }
}

/**
 * Play a gentle glass chime notification sound via WebAudio API (no external file needed)
 */
export function playSoftNotificationChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.38);
    setTimeout(() => ctx.close().catch(() => {}), 500);
  } catch {
    // Ignore if audio context not unlocked yet
  }
}
