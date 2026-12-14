"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Sparkles,
  Music,
  Camera,
  ShieldCheck,
  Volume2,
  Clock,
  Star,
} from "lucide-react";
import type {
  AuthUser,
  AvatarAnimState,
  AvatarConfig,
  CameraPreset,
  ChatMessage,
  InteractionEvent,
  InteractionType,
  LightingPreset,
  LOUNGE_SEATS,
  MusicTrack,
  PlayMode,
  PlayerState,
  SceneItem,
  ScheduledSceneChange,
  SyncMusicState,
  UserProfile,
  WeatherPreset,
} from "@/types/lounge";
import { DEFAULT_AVATAR_CONFIG } from "@/types/lounge";
import { LoungeAudioEngine, type AudioPlayerSnapshot } from "@/lib/audioPlayer";
import { LoungeRealtimeClient, playSoftNotificationChime } from "@/lib/realtime";
import { SessionAnalyticsTracker, formatDurationText } from "@/lib/analytics";
import type { ScenicLoungeCanvasHandle } from "@/components/scene3d/ScenicLoungeCanvas";
import { AuthModal } from "@/components/ui/AuthModal";
import { OnlineUsersWidget } from "@/components/ui/OnlineUsersWidget";
import { QuickInteractionCard } from "@/components/ui/QuickInteractionCard";
import { CountdownOverlay } from "@/components/ui/CountdownOverlay";
import { VirtualJoystick } from "@/components/ui/VirtualJoystick";
import { ControlPanel, type ControlTabKey } from "@/components/ui/ControlPanel";
import { SceneTab } from "@/components/ui/SceneTab";
import { MusicTab } from "@/components/ui/MusicTab";
import { ChatTab } from "@/components/ui/ChatTab";
import { AvatarStudioTab } from "@/components/ui/AvatarStudioTab";
import { AtmosphereTab } from "@/components/ui/AtmosphereTab";
import { AdminDashboardModal } from "@/components/ui/AdminDashboardModal";

const ScenicLoungeCanvas = dynamic(
  () =>
    import("@/components/scene3d/ScenicLoungeCanvas").then(
      (mod) => mod.ScenicLoungeCanvas
    ),
  { ssr: false }
);

export function ScenicLoungeApp() {
  // Auth & Profile
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<"idle" | "saving" | "saved">("saved");
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Scenes & Music from Google Drive / Demo Fallback
  const [scenes, setScenes] = useState<SceneItem[]>([]);
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [driveMode, setDriveMode] = useState<"google-drive" | "demo-local">(
    "demo-local"
  );
  const [scanningDrive, setScanningDrive] = useState(false);
  const [activeSceneId, setActiveSceneId] = useState<string>("");
  const [scheduledScene, setScheduledScene] =
    useState<ScheduledSceneChange | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);

  // Atmosphere & Camera
  const [lighting, setLighting] = useState<LightingPreset>("sunset");
  const [weather, setWeather] = useState<WeatherPreset>("fireflies");
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("overview");
  const [showJoystick, setShowJoystick] = useState(false);

  // UI state — IMPORTANT: Control Panel auto-collapsed by default when entering room!
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ControlTabKey>("scenes");
  const [adminOpen, setAdminOpen] = useState(false);
  const [photoModeActive, setPhotoModeActive] = useState(false);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Multiplayer Players, Chat, Interactions
  const [playersMap, setPlayersMap] = useState<Record<string, PlayerState>>({});
  const [moveMarker, setMoveMarker] = useState<[number, number, number] | null>(
    null
  );
  const [selectedTarget, setSelectedTarget] = useState<PlayerState | null>(null);
  const [interactions, setInteractions] = useState<InteractionEvent[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeDmEmail, setActiveDmEmail] = useState<string | null>(null);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  // Audio Engine & Sync Party Mode
  const audioEngineRef = useRef<LoungeAudioEngine | null>(null);
  const [audioSnap, setAudioSnap] = useState<AudioPlayerSnapshot>({
    currentTrackIndex: 0,
    currentTrack: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 0.55,
    playMode: "sequential",
    autoplayBlocked: false,
  });
  const [syncMusic, setSyncMusic] = useState<SyncMusicState>({
    enabled: false,
    trackId: null,
    isPlaying: true,
    positionSec: 0,
    updatedAtServerMs: Date.now(),
  });

  // Session online timer
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const trackerRef = useRef<SessionAnalyticsTracker | null>(null);
  const realtimeRef = useRef<LoungeRealtimeClient | null>(null);
  const canvasRef = useRef<ScenicLoungeCanvasHandle | null>(null);
  const joystickVectorRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const localPlayerRef = useRef<PlayerState | null>(null);
  const panelOpenRef = useRef(panelOpen);
  const activeTabRef = useRef(activeTab);

  useEffect(() => {
    panelOpenRef.current = panelOpen;
    activeTabRef.current = activeTab;
  }, [panelOpen, activeTab]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Auto-detect touch screen for mobile joystick default
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setShowJoystick(true);
    }
  }, []);

  // Initialize Audio Engine once
  useEffect(() => {
    const engine = new LoungeAudioEngine();
    audioEngineRef.current = engine;
    const unsub = engine.subscribe((snap) => setAudioSnap(snap));
    return () => {
      unsub();
      engine.dispose();
    };
  }, []);

  // Helper: Remember Gmail + merge per-Gmail local backup with server profile
  const applyAuthenticatedProfile = useCallback(
    (loggedUser: AuthUser, serverProfile: UserProfile, showAutoToast = false) => {
      const emailKey = loggedUser.email.toLowerCase();
      let finalProfile = serverProfile;

      if (typeof window !== "undefined") {
        localStorage.setItem("scenic_lounge_last_gmail", emailKey);
        sessionStorage.removeItem("scenic_lounge_manual_switch");

        try {
          const rawBackup = localStorage.getItem(
            `scenic_lounge_profile:${emailKey}`
          );
          if (rawBackup) {
            const localBackup = JSON.parse(rawBackup) as UserProfile;
            const localTime = Date.parse(localBackup.updatedAt || "0");
            const serverTime = Date.parse(serverProfile.updatedAt || "0");
            if (localBackup.avatar && localTime > serverTime) {
              finalProfile = {
                ...serverProfile,
                ...localBackup,
                email: emailKey,
              };
              // Sync newer local Minion config back to server & Google Sheets
              fetch("/api/profile", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  displayName: finalProfile.displayName,
                  bio: finalProfile.bio,
                  lastPosition: finalProfile.lastPosition,
                  avatar: finalProfile.avatar,
                }),
              }).catch(() => {});
            }
          }
          localStorage.setItem(
            `scenic_lounge_profile:${emailKey}`,
            JSON.stringify(finalProfile)
          );
        } catch {
          // Ignore storage quota errors
        }
      }

      setUser(loggedUser);
      setProfile(finalProfile);
      setPanelOpen(false);
      setAutoSaveState("saved");

      if (showAutoToast) {
        showToast(
          `Tự động đăng nhập ${emailKey} • Đã khôi phục cấu hình Minion 🍌`
        );
      }
    },
    [showToast]
  );

  // Automatic Gmail Sign-in on load (Cookie -> Google OAuth -> Remembered Gmail)
  useEffect(() => {
    let cancelled = false;

    async function bootstrapAuth() {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        const data = await res.json();
        if (cancelled) return;

        const oauthAvailable = Boolean(data.capabilities?.googleOAuth);
        setGoogleOAuthEnabled(oauthAvailable);

        if (data.user && data.profile) {
          applyAuthenticatedProfile(data.user, data.profile, true);
          return;
        }

        const isManualSwitch =
          typeof window !== "undefined" &&
          sessionStorage.getItem("scenic_lounge_manual_switch") === "1";
        const hasAuthError =
          typeof window !== "undefined" &&
          window.location.search.includes("authError=");

        if (!isManualSwitch && !hasAuthError) {
          // Only auto-login if this browser already remembered the user's own email
          const rememberedGmail =
            typeof window !== "undefined"
              ? localStorage.getItem("scenic_lounge_last_gmail")
              : null;

          if (
            rememberedGmail &&
            rememberedGmail.includes("@") &&
            rememberedGmail !== "admin@scenic-lounge.demo"
          ) {
            const autoRes = await fetch("/api/auth/demo", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: rememberedGmail }),
            });
            if (autoRes.ok && !cancelled) {
              const autoData = await autoRes.json();
              if (autoData.user && autoData.profile) {
                applyAuthenticatedProfile(autoData.user, autoData.profile, true);
                return;
              }
            }
          }
        }
      } catch {
        // Fall back to AuthModal if network fails
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    }

    bootstrapAuth();
    return () => {
      cancelled = true;
    };
  }, [applyAuthenticatedProfile]);

  // Scan Google Drive (or Demo Fallback) for Scenes & Music
  const scanDrive = useCallback(
    async (autoStartMusic = false) => {
      setScanningDrive(true);
      try {
        const res = await fetch("/api/drive/scan", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const loadedScenes: SceneItem[] = data.scenes || [];
        const loadedTracks: MusicTrack[] = data.tracks || [];
        setScenes(loadedScenes);
        setTracks(loadedTracks);
        setDriveMode(data.mode || "demo-local");

        // Ensure default Anh1 is active if nothing selected yet
        setActiveSceneId((prev) => {
          if (prev && loadedScenes.some((s) => s.id === prev)) return prev;
          const anh1 = loadedScenes.find((s) => s.isDefault) || loadedScenes[0];
          return anh1?.id || "";
        });

        audioEngineRef.current?.setTracks(loadedTracks, autoStartMusic);
      } finally {
        setScanningDrive(false);
      }
    },
    []
  );

  // Initial Drive scan on mount (music auto-starts once logged in)
  useEffect(() => {
    scanDrive(false);
  }, [scanDrive]);

  // Auto-start music from track 01 as soon as user enters the room!
  useEffect(() => {
    if (user && tracks.length > 0 && audioEngineRef.current) {
      audioEngineRef.current.setTracks(tracks, true);
    }
  }, [user, tracks]);

  // Derived active & preloading scene objects
  const activeScene = useMemo(() => {
    return (
      scenes.find((s) => s.id === activeSceneId) ||
      scenes.find((s) => s.isDefault) ||
      scenes[0] ||
      null
    );
  }, [scenes, activeSceneId]);

  const preloadScene = useMemo(() => {
    if (!scheduledScene) return null;
    return scenes.find((s) => s.id === scheduledScene.sceneId) || null;
  }, [scenes, scheduledScene]);

  const playersList = useMemo(() => Object.values(playersMap), [playersMap]);

  // Connect Realtime Sync & Session Analytics when authenticated
  useEffect(() => {
    if (!user || !profile) return;

    // 1. Start Session Analytics Tracker (LoginLogs GMT+7 + Heartbeat + sendBeacon)
    const tracker = new SessionAnalyticsTracker({
      email: user.email,
      displayName: profile.displayName,
      loginMethod: user.loginMethod,
      activeScene: activeScene?.name || "Anh1",
    });
    trackerRef.current = tracker;
    tracker.start();

    const durationInterval = setInterval(() => {
      setSessionSeconds(tracker.getElapsedSeconds());
    }, 1000);

    // 2. Connect Realtime Client (SSE <50ms)
    const myInitialPlayer: PlayerState = {
      id: user.email.toLowerCase(),
      email: user.email.toLowerCase(),
      displayName: profile.displayName,
      bio: profile.bio,
      position: profile.lastPosition || [0, 0, 4.4],
      targetPosition: profile.lastPosition || [0, 0, 4.4],
      rotationY: Math.PI,
      animState: "idle",
      activityText: "Đang đứng ngắm cảnh",
      seatId: null,
      avatar: profile.avatar || DEFAULT_AVATAR_CONFIG,
      isBot: false,
      lastSeen: Date.now(),
    };
    localPlayerRef.current = myInitialPlayer;

    const rt = new LoungeRealtimeClient({
      onSnapshot: (snap, offset) => {
        setClockOffsetMs(offset);
        if (snap.activeSceneId) setActiveSceneId(snap.activeSceneId);
        setScheduledScene(snap.scheduledScene);
        setLighting(snap.lighting);
        setWeather(snap.weather);
        setSyncMusic(snap.syncMusic);
        setMessages(snap.recentMessages || []);
        setPlayersMap({
          ...snap.players,
          [myInitialPlayer.email]: myInitialPlayer,
        });
        // Join room immediately
        rt.send("player:join", myInitialPlayer as unknown as Record<string, unknown>);
      },
      onPlayerUpdate: (player) => {
        setPlayersMap((prev) => ({
          ...prev,
          [player.email.toLowerCase()]: player,
        }));
      },
      onPlayerLeave: (email) => {
        setPlayersMap((prev) => {
          const next = { ...prev };
          delete next[email.toLowerCase()];
          return next;
        });
      },
      onSceneScheduled: (scheduled, offset) => {
        setClockOffsetMs(offset);
        setScheduledScene(scheduled);
      },
      onSceneCommitted: (sceneId) => {
        setActiveSceneId(sceneId);
        setScheduledScene(null);
      },
      onAtmosphereUpdate: ({ lighting: l, weather: w }) => {
        setLighting(l);
        setWeather(w);
      },
      onMusicSync: (sm, offset) => {
        setClockOffsetMs(offset);
        setSyncMusic(sm);
        if (sm.enabled && sm.trackId && audioEngineRef.current) {
          const elapsed = sm.isPlaying
            ? Math.max(0, (Date.now() + offset - sm.updatedAtServerMs) / 1000)
            : 0;
          audioEngineRef.current.syncToPartyPosition(
            sm.trackId,
            sm.positionSec + elapsed,
            sm.isPlaying
          );
        }
      },
      onChatMessage: (msg) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev.slice(-120), msg];
        });
        if (msg.fromEmail.toLowerCase() !== user.email.toLowerCase()) {
          playSoftNotificationChime();
          if (!panelOpenRef.current || activeTabRef.current !== "chat") {
            setUnreadChatCount((c) => c + 1);
          }
          if (
            msg.channel === "dm" &&
            msg.toEmail?.toLowerCase() === user.email.toLowerCase()
          ) {
            showToast(`Tin nhắn riêng từ ${msg.fromName}: "${msg.text}"`);
          }
        }
      },
      onInteraction: (evt) => {
        setInteractions((prev) => [...prev, evt]);
        setTimeout(() => {
          setInteractions((prev) => prev.filter((e) => e.id !== evt.id));
        }, 2800);

        if (evt.toEmail.toLowerCase() === user.email.toLowerCase()) {
          playSoftNotificationChime();
          const labelMap: Record<InteractionType, string> = {
            wave: "vừa vẫy tay chào bạn 👋",
            heart: "vừa bắn tim 3D tới bạn ❤️",
            coffee: "vừa mời bạn một ly cà phê ☕",
            highfive: "vừa đập tay High-five với bạn 🙌",
            walk_next: "vừa đi tới đứng cạnh bạn ✨",
          };
          showToast(`${evt.fromName} ${labelMap[evt.type]}`);
        }
      },
    });

    realtimeRef.current = rt;
    rt.connect();

    // Heartbeat presence every 15s
    const presenceTimer = setInterval(() => {
      if (localPlayerRef.current) {
        rt.send(
          "player:update",
          localPlayerRef.current as unknown as Record<string, unknown>
        );
      }
    }, 15000);

    const onUnload = () => {
      rt.sendLeaveBeacon(user.email);
    };
    window.addEventListener("pagehide", onUnload);

    return () => {
      clearInterval(durationInterval);
      clearInterval(presenceTimer);
      window.removeEventListener("pagehide", onUnload);
      rt.sendLeaveBeacon(user.email);
      rt.disconnect();
      tracker.stop();
    };
  }, [user?.email]);

  // Notify analytics tracker when active scene changes
  useEffect(() => {
    if (activeScene && trackerRef.current) {
      trackerRef.current.updateActiveScene(activeScene.name);
    }
  }, [activeScene?.id]);

  // Synchronized local fallback timer in case SSE commit packet is slightly delayed
  useEffect(() => {
    if (!scheduledScene) return;
    const waitMs = Math.max(
      0,
      scheduledScene.targetTimestamp - (Date.now() + clockOffsetMs)
    );
    const timer = setTimeout(() => {
      setActiveSceneId(scheduledScene.sceneId);
      setScheduledScene(null);
    }, waitMs + 30);
    return () => clearTimeout(timer);
  }, [scheduledScene, clockOffsetMs]);

  // Sync local player updates helper
  const updateLocalPlayer = useCallback(
    (patch: Partial<PlayerState>) => {
      if (!user || !localPlayerRef.current) return;
      const updated: PlayerState = {
        ...localPlayerRef.current,
        ...patch,
        lastSeen: Date.now(),
      };
      localPlayerRef.current = updated;
      setPlayersMap((prev) => ({
        ...prev,
        [updated.email]: updated,
      }));
      realtimeRef.current?.send(
        "player:update",
        updated as unknown as Record<string, unknown>
      );
    },
    [user]
  );

  // Debounced Auto-Save of Minion config + position bound directly to current Gmail
  const scheduleAutoSaveProfile = useCallback((nextProfile: UserProfile) => {
    const emailKey = nextProfile.email.toLowerCase();
    const stamped: UserProfile = {
      ...nextProfile,
      email: emailKey,
      updatedAt: new Date().toISOString(),
    };

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(
          `scenic_lounge_profile:${emailKey}`,
          JSON.stringify(stamped)
        );
      } catch {
        // Ignore storage errors
      }
    }

    setAutoSaveState("saving");
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            displayName: stamped.displayName,
            bio: stamped.bio,
            lastPosition: stamped.lastPosition,
            avatar: stamped.avatar,
          }),
        });
        if (res.ok) {
          setAutoSaveState("saved");
        }
      } catch {
        setAutoSaveState("idle");
      }
    }, 600);
  }, []);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  // Floor Point-and-Click movement (also auto-saves lastPosition to Gmail)
  const handleFloorClick = useCallback(
    (point: [number, number, number]) => {
      if (!localPlayerRef.current) return;
      setMoveMarker(point);
      setTimeout(() => setMoveMarker(null), 1600);
      const dx = point[0] - localPlayerRef.current.position[0];
      const dz = point[2] - localPlayerRef.current.position[2];
      const rotY = Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, dz) : Math.PI;
      updateLocalPlayer({
        position: point,
        targetPosition: point,
        rotationY: rotY,
        animState: "idle",
        seatId: null,
        activityText: "Đang dạo quanh sảnh",
      });
      setProfile((prev) => {
        if (!prev) return prev;
        const next = { ...prev, lastPosition: point };
        scheduleAutoSaveProfile(next);
        return next;
      });
    },
    [updateLocalPlayer, scheduleAutoSaveProfile]
  );

  // Continuous WASD / Joystick movement
  const handleContinuousMove = useCallback(
    (nextPos: [number, number, number], rotationY: number) => {
      updateLocalPlayer({
        position: nextPos,
        targetPosition: nextPos,
        rotationY,
        animState: "idle",
        seatId: null,
        activityText: "Đang di chuyển",
      });
    },
    [updateLocalPlayer]
  );

  // Click a lounge chair to sit!
  const handleSeatClick = useCallback(
    (seat: (typeof LOUNGE_SEATS)[number]) => {
      updateLocalPlayer({
        position: [...seat.position],
        targetPosition: [...seat.position],
        rotationY: seat.rotationY,
        animState: "sit",
        seatId: seat.id,
        activityText: `Đang ngồi ${seat.label}`,
      });
      showToast(`Bạn đã ngồi xuống ${seat.label}`);
    },
    [updateLocalPlayer, showToast]
  );

  // Synchronized Scene Switch (triggers 3-2-1 countdown for everyone!)
  const scheduleSceneSwitch = useCallback(
    (scene: SceneItem) => {
      if (!user || !profile) return;
      realtimeRef.current?.send("scene:schedule", {
        sceneId: scene.id,
        sceneName: scene.name,
        triggeredByEmail: user.email,
        triggeredByName: profile.displayName,
      });
    },
    [user, profile]
  );

  const handlePrevNextScene = useCallback(
    (dir: -1 | 1) => {
      if (scenes.length <= 1) return;
      const idx = scenes.findIndex((s) => s.id === activeScene?.id);
      const safeIdx = idx >= 0 ? idx : 0;
      const next = scenes[(safeIdx + dir + scenes.length) % scenes.length];
      if (next) scheduleSceneSwitch(next);
    },
    [scenes, activeScene?.id, scheduleSceneSwitch]
  );

  // Upload Scene or Audio to Google Drive / Local fallback
  const handleUploadMedia = useCallback(
    async (file: File, kind: "image" | "audio") => {
      const form = new FormData();
      form.append("file", file);
      form.append("kind", kind);
      const res = await fetch("/api/drive/upload", { method: "POST", body: form });
      if (res.ok) {
        showToast(
          kind === "image"
            ? `Đã tải ảnh "${file.name}" lên thành công!`
            : `Đã thêm bài nhạc "${file.name}" vào thư mục!`
        );
        await scanDrive(false);
      } else {
        showToast("Tải tệp lên thất bại.");
      }
    },
    [scanDrive, showToast]
  );

  const handleDeleteScene = useCallback(
    async (scene: SceneItem) => {
      const res = await fetch("/api/drive/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sceneId: scene.id, fileName: scene.fileName }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Không thể xóa cảnh này.");
      } else {
        showToast(`Đã gỡ cảnh "${scene.name}".`);
        await scanDrive(false);
      }
    },
    [scanDrive, showToast]
  );

  // Music Controls + Sync Party Broadcast
  const broadcastSyncMusicIfEnabled = useCallback(
    (override?: Partial<SyncMusicState>) => {
      const enabled = override?.enabled ?? syncMusic.enabled;
      if (!enabled && override?.enabled === undefined) return;
      const snap = audioEngineRef.current?.getSnapshot();
      realtimeRef.current?.send("music:sync", {
        enabled,
        trackId: override?.trackId ?? snap?.currentTrack?.id ?? null,
        isPlaying: override?.isPlaying ?? snap?.isPlaying ?? true,
        positionSec: override?.positionSec ?? snap?.currentTime ?? 0,
        updatedByName: profile?.displayName || "Thành viên",
      });
    },
    [syncMusic.enabled, profile?.displayName]
  );

  // 3D Direct Interaction between 2 avatars
  const handleInteract = useCallback(
    (type: InteractionType, target: PlayerState) => {
      if (!user || !profile || !localPlayerRef.current) return;

      if (type === "walk_next") {
        const dest: [number, number, number] = [
          Number((target.position[0] + 0.95).toFixed(2)),
          0,
          Number((target.position[2] + 0.25).toFixed(2)),
        ];
        updateLocalPlayer({
          position: dest,
          targetPosition: dest,
          rotationY: Math.atan2(
            target.position[0] - dest[0],
            target.position[2] - dest[2]
          ),
          animState: "idle",
          seatId: null,
          activityText: `Đang đứng cạnh ${target.displayName}`,
        });
      } else if (type === "wave") {
        updateLocalPlayer({
          animState: "wave",
          activityText: `Đang vẫy tay chào ${target.displayName}`,
        });
        setTimeout(() => updateLocalPlayer({ animState: "idle" }), 2600);
      } else if (type === "highfive") {
        updateLocalPlayer({
          animState: "dance",
          activityText: `Vừa High-five với ${target.displayName}`,
        });
        setTimeout(() => updateLocalPlayer({ animState: "idle" }), 2200);
      }

      realtimeRef.current?.send("interaction:trigger", {
        type,
        fromEmail: user.email,
        fromName: profile.displayName,
        toEmail: target.email,
        toName: target.displayName,
        fromPos: localPlayerRef.current.position,
        toPos: target.position,
      });

      const toastMap: Record<InteractionType, string> = {
        wave: `Đã vẫy tay chào ${target.displayName} 👋`,
        heart: `Đã bắn tim 3D bay tới ${target.displayName} ❤️`,
        coffee: `Đã mời cà phê ${target.displayName} ☕`,
        highfive: `Đã đập tay High-five với ${target.displayName} 🙌`,
        walk_next: `Đang đi tới đứng cạnh ${target.displayName} ✨`,
      };
      showToast(toastMap[type]);
    },
    [user, profile, updateLocalPlayer, showToast]
  );

  // Send Chat (Room or DM)
  const handleSendMessage = useCallback(
    (text: string, channel: "room" | "dm", toEmail?: string) => {
      if (!user || !profile) return;
      realtimeRef.current?.send("chat:send", {
        channel,
        fromEmail: user.email,
        fromName: profile.displayName,
        toEmail,
        text,
      });
    },
    [user, profile]
  );

  // Avatar Studio Live Preview & Automatic Save to Gmail
  const handleAvatarChange = useCallback(
    (nextAvatar: AvatarConfig) => {
      setProfile((prev) => {
        if (!prev) return prev;
        const next: UserProfile = {
          ...prev,
          avatar: nextAvatar,
          lastPosition: localPlayerRef.current?.position || prev.lastPosition,
        };
        scheduleAutoSaveProfile(next);
        return next;
      });
      updateLocalPlayer({ avatar: nextAvatar });
    },
    [updateLocalPlayer, scheduleAutoSaveProfile]
  );

  const handleMetaChange = useCallback(
    (displayName: string, bio: string) => {
      setProfile((prev) => {
        if (!prev) return prev;
        const next: UserProfile = {
          ...prev,
          displayName,
          bio,
          lastPosition: localPlayerRef.current?.position || prev.lastPosition,
        };
        scheduleAutoSaveProfile(next);
        return next;
      });
      trackerRef.current?.updateDisplayName(displayName);
      updateLocalPlayer({ displayName, bio });
    },
    [updateLocalPlayer, scheduleAutoSaveProfile]
  );

  const handleSaveProfile = useCallback(async () => {
    if (!profile) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    const lastPosition = localPlayerRef.current?.position || profile.lastPosition;
    const stamped: UserProfile = {
      ...profile,
      lastPosition,
      updatedAt: new Date().toISOString(),
    };
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(
          `scenic_lounge_profile:${profile.email.toLowerCase()}`,
          JSON.stringify(stamped)
        );
      } catch {}
    }
    setAutoSaveState("saving");
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: stamped.displayName,
        bio: stamped.bio,
        lastPosition: stamped.lastPosition,
        avatar: stamped.avatar,
      }),
    });
    if (res.ok) {
      setAutoSaveState("saved");
      showToast(`Đã lưu ngoại hình Minion 3D vào ${profile.email}!`);
    }
  }, [profile, showToast]);

  // Photo Mode: Hide all UI for 1s, capture high-res WebGL PNG with timestamp & download!
  const handlePhotoMode = useCallback(() => {
    setPhotoModeActive(true);
    setTimeout(() => {
      setShutterFlash(true);
      canvasRef.current?.capturePhoto(activeScene?.name || "Anh1");
      setTimeout(() => setShutterFlash(false), 180);
    }, 350);
    setTimeout(() => {
      setPhotoModeActive(false);
      showToast("Đã chụp & tải ảnh kỷ niệm 3D kèm dấu thời gian 📸");
    }, 1000);
  }, [activeScene?.name, showToast]);

  // Switch Gmail Account / Logout (pauses auto-login so user can pick another Gmail)
  const handleLogout = useCallback(async () => {
    trackerRef.current?.stop();
    if (user) {
      realtimeRef.current?.sendLeaveBeacon(user.email);
    }
    if (typeof window !== "undefined") {
      sessionStorage.setItem("scenic_lounge_manual_switch", "1");
    }
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setProfile(null);
    setPanelOpen(false);
  }, [user]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-slate-950">
      {/* FULLSCREEN 3D SCENE */}
      <ScenicLoungeCanvas
        ref={canvasRef}
        activeScene={activeScene}
        preloadScene={preloadScene}
        allScenes={scenes}
        lighting={lighting}
        weather={weather}
        cameraPreset={cameraPreset}
        players={playersList}
        localEmail={user?.email ?? null}
        moveMarker={moveMarker}
        interactions={interactions}
        audioEngine={audioEngineRef.current}
        joystickVector={joystickVectorRef}
        hideHtmlOverlays={photoModeActive || adminOpen || !user}
        onFloorClick={handleFloorClick}
        onSeatClick={handleSeatClick}
        onSelectPlayer={(p) => {
          if (user && p.email.toLowerCase() !== user.email.toLowerCase()) {
            setSelectedTarget(p);
          }
        }}
        onContinuousMove={handleContinuousMove}
      />

      {/* Photo Mode Shutter Flash */}
      {shutterFlash && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-white/85 transition-opacity" />
      )}

      {/* Auth Gate Modal */}
      {authChecked && !user && (
        <AuthModal
          googleOAuthEnabled={googleOAuthEnabled}
          onAuthenticated={(loggedUser, loadedProfile) => {
            applyAuthenticatedProfile(loggedUser, loadedProfile, false);
          }}
        />
      )}

      {/* ALL HUD OVERLAYS (Hidden cleanly during 1s Photo Mode) */}
      {user && profile && !photoModeActive && (
        <>
          {/* Top-Left: Always-visible Collapsible "Đang ngắm cảnh" Online Widget */}
          <OnlineUsersWidget
            players={playersList}
            localEmail={user.email}
            connected={true}
            onSelectPlayer={(p) => setSelectedTarget(p)}
          />

          {/* Top-Center: Synchronized Scene Countdown 3-2-1 */}
          <CountdownOverlay
            scheduled={scheduledScene}
            clockOffsetMs={clockOffsetMs}
          />

          {/* Top-Right: Minimalist Glassmorphism Action Pills (Auto-collapsed panel!) */}
          <div className="pointer-events-auto fixed top-4 right-4 z-30 flex flex-wrap items-center justify-end gap-2">
            {/* Autoplay unlock pill if browser blocked initial autoplay */}
            {audioSnap.autoplayBlocked && (
              <button
                type="button"
                onClick={() => audioEngineRef.current?.play()}
                className="inline-flex animate-pulse items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/25 px-3.5 py-2 text-xs font-semibold text-amber-100 shadow-lg backdrop-blur-xl transition hover:bg-amber-500/35"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Bật nhạc nền 01</span>
              </button>
            )}

            {/* Photo Mode */}
            <button
              type="button"
              onClick={handlePhotoMode}
              title="Chụp ảnh kỷ niệm 3D (ẩn UI 1 giây)"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/70 px-3.5 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-xl transition hover:border-sky-400/50 hover:bg-slate-900/90"
            >
              <Camera className="h-3.5 w-3.5 text-sky-300" />
              <span className="hidden sm:inline">Chụp ảnh</span>
            </button>

            {/* Quick Music Pill */}
            <button
              type="button"
              onClick={() => {
                setActiveTab("music");
                setPanelOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/70 px-3.5 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-xl transition hover:border-fuchsia-400/50 hover:bg-slate-900/90"
            >
              <Music
                className={`h-3.5 w-3.5 text-fuchsia-300 ${
                  audioSnap.isPlaying ? "animate-pulse" : ""
                }`}
              />
              <span>Nhạc</span>
            </button>

            {/* Admin Dashboard Pill (Only for Admin Gmails) */}
            {user.isAdmin && (
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-600/30 px-3.5 py-2 text-xs font-semibold text-indigo-100 shadow-xl backdrop-blur-xl transition hover:bg-indigo-600/45"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin</span>
              </button>
            )}

            {/* Main Toggle Control Panel Pill */}
            <button
              type="button"
              data-testid="toggle-control-panel"
              onClick={() => setPanelOpen((v) => !v)}
              className={`relative inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold shadow-xl backdrop-blur-xl transition ${
                panelOpen
                  ? "border-sky-400/60 bg-sky-500/30 text-white"
                  : "border-white/20 bg-gradient-to-r from-sky-500/80 to-indigo-500/80 text-white hover:brightness-110"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Điều khiển</span>
              {unreadChatCount > 0 && !panelOpen && (
                <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] text-white">
                  {unreadChatCount}
                </span>
              )}
            </button>
          </div>

          {/* Bottom-Right Compact Scene & Live Session Status Pill (when panel is collapsed) */}
          {!panelOpen && (
            <div className="pointer-events-none fixed right-4 bottom-4 z-20 flex flex-col items-end gap-1.5">
              {activeScene && (
                <div className="flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/65 px-3.5 py-1.5 text-[11px] text-slate-200 shadow-lg backdrop-blur-xl">
                  {activeScene.isDefault && (
                    <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                  )}
                  <span className="font-semibold text-white">
                    {activeScene.name}
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="text-sky-300">
                    {activeScene.mode === "cylinder360" ||
                    activeScene.mode === "sphere360"
                      ? "Toàn cảnh Xoay 360°"
                      : "Màn vòng cung Panoramic"}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-slate-950/55 px-3 py-1 text-[10px] text-slate-300 backdrop-blur-lg">
                <Clock className="h-3 w-3 text-emerald-400" />
                <span>Online: {formatDurationText(sessionSeconds)}</span>
                <span className="text-slate-500">•</span>
                <span className="text-slate-400">
                  Nhấp sàn / WASD để đi • Nhấp ghế để ngồi
                </span>
              </div>
            </div>
          )}

          {/* Collapsible Right Glassmorphism Control Panel (Default Collapsed!) */}
          <ControlPanel
            open={panelOpen}
            activeTab={activeTab}
            unreadChatCount={unreadChatCount}
            userEmail={user.email}
            onSelectTab={(tab) => {
              setActiveTab(tab);
              if (tab === "chat") setUnreadChatCount(0);
            }}
            onClose={() => setPanelOpen(false)}
            onLogout={handleLogout}
          >
            {activeTab === "scenes" && (
              <SceneTab
                scenes={scenes}
                activeSceneId={activeScene?.id || ""}
                driveMode={driveMode}
                scanning={scanningDrive}
                onSelectScene={scheduleSceneSwitch}
                onPrevScene={() => handlePrevNextScene(-1)}
                onNextScene={() => handlePrevNextScene(1)}
                onRescan={() => scanDrive(false)}
                onUploadScene={(f) => handleUploadMedia(f, "image")}
                onDeleteScene={handleDeleteScene}
              />
            )}

            {activeTab === "music" && (
              <MusicTab
                tracks={tracks}
                playerState={audioSnap}
                syncMusic={syncMusic}
                onTogglePlay={() => {
                  audioEngineRef.current?.togglePlay();
                  setTimeout(() => broadcastSyncMusicIfEnabled(), 60);
                }}
                onPrev={() => {
                  const t = audioEngineRef.current?.prevTrack();
                  if (t) {
                    broadcastSyncMusicIfEnabled({
                      trackId: t.id,
                      positionSec: 0,
                      isPlaying: true,
                    });
                  }
                }}
                onNext={() => {
                  const t = audioEngineRef.current?.nextTrack();
                  if (t) {
                    broadcastSyncMusicIfEnabled({
                      trackId: t.id,
                      positionSec: 0,
                      isPlaying: true,
                    });
                  }
                }}
                onSeek={(sec) => {
                  audioEngineRef.current?.seek(sec);
                  broadcastSyncMusicIfEnabled({ positionSec: sec });
                }}
                onVolumeChange={(v) => audioEngineRef.current?.setVolume(v)}
                onPlayModeChange={(m: PlayMode) =>
                  audioEngineRef.current?.setPlayMode(m)
                }
                onSelectTrack={(track) => {
                  audioEngineRef.current?.selectTrackById(track.id, 0, true);
                  broadcastSyncMusicIfEnabled({
                    trackId: track.id,
                    positionSec: 0,
                    isPlaying: true,
                  });
                }}
                onToggleSyncParty={(enabled) => {
                  setSyncMusic((prev) => ({ ...prev, enabled }));
                  broadcastSyncMusicIfEnabled({ enabled });
                  showToast(
                    enabled
                      ? "Đã bật Sync Party Mode — Đồng bộ nhạc cả phòng 🎵"
                      : "Đã tắt Sync Party Mode — Nghe nhạc cá nhân"
                  );
                }}
                onUploadAudio={(f) => handleUploadMedia(f, "audio")}
              />
            )}

            {activeTab === "chat" && (
              <ChatTab
                messages={messages}
                players={playersList}
                localEmail={user.email}
                activeDmEmail={activeDmEmail}
                onSelectDmEmail={setActiveDmEmail}
                onSendMessage={handleSendMessage}
              />
            )}

            {activeTab === "avatar" && (
              <AvatarStudioTab
                displayName={profile.displayName}
                bio={profile.bio}
                email={user.email}
                avatar={profile.avatar}
                animState={
                  localPlayerRef.current?.animState || "idle"
                }
                autoSaveState={autoSaveState}
                onChangeMeta={handleMetaChange}
                onChangeAvatar={handleAvatarChange}
                onTriggerEmote={(anim: AvatarAnimState) => {
                  const labels: Record<AvatarAnimState, string> = {
                    idle: "Đang đứng ngắm cảnh",
                    walk: "Đang đi dạo",
                    sit: "Đang ngồi thư giãn",
                    wave: "Đang vẫy tay chào",
                    dance: "Đang nhảy mừng vui vẻ",
                  };
                  updateLocalPlayer({
                    animState: anim,
                    activityText: labels[anim],
                  });
                }}
                onSaveProfile={handleSaveProfile}
              />
            )}

            {activeTab === "atmosphere" && (
              <AtmosphereTab
                lighting={lighting}
                weather={weather}
                cameraPreset={cameraPreset}
                showJoystick={showJoystick}
                onChangeLighting={(preset) => {
                  setLighting(preset);
                  realtimeRef.current?.send("atmosphere:update", {
                    lighting: preset,
                  });
                }}
                onChangeWeather={(preset) => {
                  setWeather(preset);
                  realtimeRef.current?.send("atmosphere:update", {
                    weather: preset,
                  });
                }}
                onChangeCamera={setCameraPreset}
                onToggleJoystick={setShowJoystick}
              />
            )}
          </ControlPanel>

          {/* Direct 2-Player Interaction Card */}
          <QuickInteractionCard
            target={selectedTarget}
            onClose={() => setSelectedTarget(null)}
            onInteract={handleInteract}
            onOpenDM={(target) => {
              setActiveDmEmail(target.email);
              setActiveTab("chat");
              setPanelOpen(true);
              setUnreadChatCount(0);
            }}
          />

          {/* Mobile / Optional Virtual Joystick */}
          {showJoystick && <VirtualJoystick vectorRef={joystickVectorRef} />}

          {/* Toast Feedback Banner */}
          {toast && (
            <div className="pointer-events-none fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full border border-sky-400/35 bg-slate-950/90 px-4 py-2 text-xs font-medium text-sky-100 shadow-2xl backdrop-blur-xl">
              {toast}
            </div>
          )}

          {/* Admin Dashboard Modal (LoginLogs + Charts + CSV / Google Sheets Sync) */}
          {user.isAdmin && (
            <AdminDashboardModal
              open={adminOpen}
              onClose={() => setAdminOpen(false)}
            />
          )}
        </>
      )}
    </main>
  );
}
