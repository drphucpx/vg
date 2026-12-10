"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type {
  CameraPreset,
  InteractionEvent,
  LightingPreset,
  LOUNGE_SEATS,
  PlayerState,
  SceneItem,
  WeatherPreset,
} from "@/types/lounge";
import type { LoungeAudioEngine } from "@/lib/audioPlayer";
import { ScenicBackdrop } from "./ScenicBackdrop";
import { LoungeEnvironment } from "./LoungeEnvironment";
import { WeatherParticles } from "./WeatherParticles";
import { AudioVisualizer3D } from "./AudioVisualizer3D";
import { Avatar3D } from "./Avatar3D";
import { InteractionEffects3D } from "./InteractionEffects3D";

export interface ScenicLoungeCanvasHandle {
  capturePhoto: (sceneName: string) => void;
}

interface ScenicLoungeCanvasProps {
  activeScene: SceneItem | null;
  preloadScene: SceneItem | null;
  lighting: LightingPreset;
  weather: WeatherPreset;
  cameraPreset: CameraPreset;
  players: PlayerState[];
  localEmail: string | null;
  moveMarker: [number, number, number] | null;
  interactions: InteractionEvent[];
  audioEngine: LoungeAudioEngine | null;
  joystickVector: React.MutableRefObject<{ x: number; y: number }>;
  hideHtmlOverlays: boolean;
  onFloorClick: (point: [number, number, number]) => void;
  onSeatClick: (seat: (typeof LOUNGE_SEATS)[number]) => void;
  onSelectPlayer: (player: PlayerState) => void;
  onContinuousMove: (
    nextPos: [number, number, number],
    rotationY: number
  ) => void;
}

function CameraAndMovementRig({
  cameraPreset,
  localPlayer,
  joystickVector,
  onContinuousMove,
}: {
  cameraPreset: CameraPreset;
  localPlayer: PlayerState | undefined;
  joystickVector: React.MutableRefObject<{ x: number; y: number }>;
  onContinuousMove: (
    nextPos: [number, number, number],
    rotationY: number
  ) => void;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const keysPressed = useRef<Set<string>>(new Set());
  const lastSyncRef = useRef(0);
  const posRef = useRef<[number, number, number]>([0, 0, 3.6]);

  useEffect(() => {
    if (localPlayer) {
      posRef.current = [...localPlayer.targetPosition];
    }
  }, [localPlayer?.targetPosition[0], localPlayer?.targetPosition[2]]);

  // Switch camera smoothly when preset changes
  useEffect(() => {
    if (!controlsRef.current) return;
    if (cameraPreset === "overview") {
      camera.position.set(0, 4.4, 10.6);
      controlsRef.current.target.set(0, 2.3, -2.2);
    } else if (cameraPreset === "closeup") {
      camera.position.set(0, 2.6, 5.8);
      controlsRef.current.target.set(0, 2.5, -6.5);
    } else if (cameraPreset === "follow" && localPlayer) {
      const [px, py, pz] = localPlayer.position;
      camera.position.set(px, py + 2.8, pz + 4.4);
      controlsRef.current.target.set(px, py + 1.4, pz - 1.5);
    }
    controlsRef.current.update();
  }, [cameraPreset, camera]);

  // WASD & Arrow keys listener (ignoring input/textarea focus)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const key = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
        keysPressed.current.add(key);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useFrame((_, delta) => {
    if (!localPlayer) return;

    // Combine WASD + Virtual Joystick
    let moveX = joystickVector.current.x;
    let moveZ = joystickVector.current.y;

    const k = keysPressed.current;
    if (k.has("w") || k.has("arrowup")) moveZ -= 1;
    if (k.has("s") || k.has("arrowdown")) moveZ += 1;
    if (k.has("a") || k.has("arrowleft")) moveX -= 1;
    if (k.has("d") || k.has("arrowright")) moveX += 1;

    const mag = Math.hypot(moveX, moveZ);
    if (mag > 0.08) {
      const nx = moveX / Math.max(1, mag);
      const nz = moveZ / Math.max(1, mag);

      // Compute camera-relative horizontal forward/right
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
      forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      const worldDir = new THREE.Vector3()
        .addScaledVector(right, nx)
        .addScaledVector(forward, -nz);

      const speed = 3.6;
      let nextX = posRef.current[0] + worldDir.x * speed * delta;
      let nextZ = posRef.current[2] + worldDir.z * speed * delta;

      // Keep inside circular lounge terrace
      const dx = nextX;
      const dz = nextZ - 2.4;
      const r = Math.hypot(dx, dz);
      const maxR = 6.1;
      if (r > maxR) {
        nextX = (dx / r) * maxR;
        nextZ = 2.4 + (dz / r) * maxR;
      }

      posRef.current = [nextX, 0, nextZ];
      const rotY = Math.atan2(worldDir.x, worldDir.z);

      const now = performance.now();
      if (now - lastSyncRef.current > 75) {
        lastSyncRef.current = now;
        onContinuousMove(
          [Number(nextX.toFixed(2)), 0, Number(nextZ.toFixed(2))],
          Number(rotY.toFixed(2))
        );
      }
    }

    // Gentle follow camera tracking
    if (cameraPreset === "follow" && controlsRef.current) {
      const target = new THREE.Vector3(
        posRef.current[0],
        1.5,
        posRef.current[2] - 1.2
      );
      controlsRef.current.target.lerp(target, Math.min(1, delta * 4));
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={2.2}
      maxDistance={19}
      maxPolarAngle={Math.PI * 0.485}
      minPolarAngle={0.18}
      target={[0, 2.3, -2.2]}
    />
  );
}

export const ScenicLoungeCanvas = forwardRef<
  ScenicLoungeCanvasHandle,
  ScenicLoungeCanvasProps
>(function ScenicLoungeCanvas(
  {
    activeScene,
    preloadScene,
    lighting,
    weather,
    cameraPreset,
    players,
    localEmail,
    moveMarker,
    interactions,
    audioEngine,
    joystickVector,
    hideHtmlOverlays,
    onFloorClick,
    onSeatClick,
    onSelectPlayer,
    onContinuousMove,
  },
  ref
) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useImperativeHandle(ref, () => ({
    capturePhoto(sceneName: string) {
      const srcCanvas = glCanvasRef.current;
      if (!srcCanvas) return;

      const out = document.createElement("canvas");
      out.width = srcCanvas.width;
      out.height = srcCanvas.height;
      const ctx = out.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(srcCanvas, 0, 0);

      // Add sleek glassmorphic timestamp & scene watermark
      const now = new Date();
      const stamp = new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(now);

      const pad = Math.max(20, Math.round(out.width * 0.02));
      const boxH = Math.max(58, Math.round(out.height * 0.075));
      const boxW = Math.min(out.width - pad * 2, Math.max(360, Math.round(out.width * 0.34)));

      ctx.save();
      ctx.fillStyle = "rgba(8, 13, 28, 0.72)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(pad, out.height - boxH - pad, boxW, boxH, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = `600 ${Math.max(16, Math.round(boxH * 0.34))}px system-ui, sans-serif`;
      ctx.fillText(
        `3D Scenic Lounge Pro — ${sceneName}`,
        pad + 18,
        out.height - pad - boxH * 0.52
      );
      ctx.fillStyle = "#94a3b8";
      ctx.font = `400 ${Math.max(12, Math.round(boxH * 0.24))}px system-ui, sans-serif`;
      ctx.fillText(
        `${stamp} (GMT+7)`,
        pad + 18,
        out.height - pad - boxH * 0.18
      );
      ctx.restore();

      const dataUrl = out.toDataURL("image/png");
      const link = document.createElement("a");
      link.download = `ScenicLounge-${sceneName.replace(/\s+/g, "_")}-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
    },
  }));

  const localPlayer = players.find(
    (p) => localEmail && p.email.toLowerCase() === localEmail.toLowerCase()
  );

  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 4.4, 10.6], fov: 50, near: 0.1, far: 160 }}
        gl={{
          preserveDrawingBuffer: true,
          antialias: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          glCanvasRef.current = gl.domElement;
        }}
      >
        <ScenicBackdrop activeScene={activeScene} preloadScene={preloadScene} />

        <LoungeEnvironment
          lighting={lighting}
          is360Mode={activeScene?.mode === "sphere360"}
          moveMarker={moveMarker}
          onFloorClick={onFloorClick}
          onSeatClick={onSeatClick}
        />

        <WeatherParticles preset={weather} />
        <AudioVisualizer3D audioEngine={audioEngine} />

        {players.map((player) => (
          <Avatar3D
            key={player.email}
            player={player}
            isLocal={Boolean(
              localEmail &&
                player.email.toLowerCase() === localEmail.toLowerCase()
            )}
            hideHtml={hideHtmlOverlays}
            onSelect={onSelectPlayer}
          />
        ))}

        <InteractionEffects3D events={interactions} />

        <CameraAndMovementRig
          cameraPreset={cameraPreset}
          localPlayer={localPlayer}
          joystickVector={joystickVector}
          onContinuousMove={onContinuousMove}
        />

        <EffectComposer multisampling={0}>
          <Bloom
            intensity={0.42}
            luminanceThreshold={0.88}
            luminanceSmoothing={0.35}
            mipmapBlur
          />
        </EffectComposer>
      </Canvas>
    </div>
  );
});
