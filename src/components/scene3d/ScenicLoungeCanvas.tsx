"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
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
  allScenes?: SceneItem[];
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

const IBL_INTENSITY: Record<LightingPreset, number> = {
  dawn: 0.72,
  day: 1.0,
  sunset: 0.85,
  night: 0.48,
};

/**
 * Bakes a neutral studio RoomEnvironment IBL onto scene.environment once so
 * chrome goggles, brushed brass trim, glass railings, and clearcoat surfaces
 * catch crisp, realistic specular highlights with near-zero per-frame cost.
 */
function StudioEnvironmentIBL({ lighting }: { lighting: LightingPreset }) {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    return () => {
      scene.environment = null;
      envRT.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    scene.environmentIntensity = IBL_INTENSITY[lighting];
  }, [scene, lighting]);

  return null;
}

function CameraAndMovementRig({
  cameraPreset,
  isFull360,
  localPlayer,
  joystickVector,
  onContinuousMove,
}: {
  cameraPreset: CameraPreset;
  isFull360: boolean;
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
  const posRef = useRef<[number, number, number]>([0, 0, 4.4]);

  // Pre-allocated scratch vectors (zero per-frame allocation)
  const forwardScratch = useRef(new THREE.Vector3());
  const rightScratch = useRef(new THREE.Vector3());
  const upVec = useRef(new THREE.Vector3(0, 1, 0));
  const worldDirScratch = useRef(new THREE.Vector3());
  const followTargetScratch = useRef(new THREE.Vector3());

  useEffect(() => {
    if (localPlayer) {
      posRef.current = [...localPlayer.targetPosition];
    }
  }, [localPlayer?.targetPosition[0], localPlayer?.targetPosition[2]]);

  useEffect(() => {
    if (!controlsRef.current) return;
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = isFull360 ? 66 : 48;
      if (camera.fov !== targetFov) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }
    if (cameraPreset === "overview") {
      if (isFull360) {
        // Wide-angle sweeping 360° view angled higher up so the full upper vista & sky shine
        camera.position.set(0, 2.3, 8.6);
        controlsRef.current.target.set(0, 4.4, 2.4);
      } else {
        camera.position.set(0, 4.0, 10.2);
        controlsRef.current.target.set(0, 2.55, -2.0);
      }
    } else if (cameraPreset === "closeup") {
      camera.position.set(0, 2.45, 5.5);
      controlsRef.current.target.set(0, isFull360 ? 4.2 : 2.6, isFull360 ? 0.6 : -6.5);
    } else if (cameraPreset === "follow" && localPlayer) {
      const [px, py, pz] = localPlayer.position;
      camera.position.set(px, Math.max(1.8, py + 2.5), pz + 4.2);
      controlsRef.current.target.set(px, py + 1.45, pz - 1.5);
    }
    controlsRef.current.maxPolarAngle = isFull360
      ? Math.PI * 0.82
      : Math.PI * 0.62;
    controlsRef.current.update();
  }, [cameraPreset, isFull360, camera]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const key = e.key.toLowerCase();
      if (
        [
          "w",
          "a",
          "s",
          "d",
          "arrowup",
          "arrowdown",
          "arrowleft",
          "arrowright",
        ].includes(key)
      ) {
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
    const controls = controlsRef.current;

    // 1. Dynamic anti-occlusion camera guard (runs every frame so camera NEVER dips
    //    below the terrace deck/furniture/water or pierces outside the 360° cylinder wall)
    if (controls) {
      const MIN_CAM_Y = 1.18; // Strictly above marble deck (0.02), table (0.49), railing (0.85), chairs (0.90)
      const dist = Math.max(0.5, camera.position.distanceTo(controls.target));
      const cosMax = THREE.MathUtils.clamp(
        (MIN_CAM_Y - controls.target.y) / dist,
        -0.965,
        0.965
      );
      const safeMaxPolar = Math.acos(cosMax);
      const hardMaxPolar = isFull360 ? Math.PI * 0.82 : Math.PI * 0.62;
      controls.maxPolarAngle = Math.min(hardMaxPolar, safeMaxPolar);

      if (camera.position.y < MIN_CAM_Y) {
        camera.position.y = MIN_CAM_Y;
        camera.lookAt(controls.target);
      }

      // Keep camera strictly inside the 360° cylindrical wall (radius 19.5m centered at z = 2.4)
      if (isFull360) {
        const cx = camera.position.x;
        const cz = camera.position.z - 2.4;
        const horizR = Math.hypot(cx, cz);
        const maxCamR = 15.6;
        if (horizR > maxCamR) {
          const scale = maxCamR / horizR;
          camera.position.x = cx * scale;
          camera.position.z = 2.4 + cz * scale;
          camera.lookAt(controls.target);
        }
      }
    }

    if (!localPlayer) return;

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

      const forward = forwardScratch.current;
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
      forward.normalize();

      const right = rightScratch.current
        .crossVectors(forward, upVec.current)
        .normalize();

      const worldDir = worldDirScratch.current
        .set(0, 0, 0)
        .addScaledVector(right, nx)
        .addScaledVector(forward, -nz);

      const speed = 3.6;
      let nextX = posRef.current[0] + worldDir.x * speed * delta;
      let nextZ = posRef.current[2] + worldDir.z * speed * delta;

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

    if (cameraPreset === "follow" && controlsRef.current) {
      followTargetScratch.current.set(
        posRef.current[0],
        1.45,
        posRef.current[2] - 1.2
      );
      controlsRef.current.target.lerp(
        followTargetScratch.current,
        Math.min(1, delta * 4)
      );
      controlsRef.current.update();
    }
  });

  // NOTE: Do NOT pass inline array `target={[...]}` or `maxPolarAngle` as JSX props —
  // inline arrays reset controls.target on every React re-render and push 360° cameras off-center!
  // Both target and dynamic floor-safe maxPolarAngle are managed imperatively via controlsRef.
  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      minDistance={isFull360 ? 0.65 : 2.2}
      maxDistance={isFull360 ? 12.8 : 15.5}
      minAzimuthAngle={isFull360 ? -Infinity : -Math.PI * 0.42}
      maxAzimuthAngle={isFull360 ? Infinity : Math.PI * 0.42}
      minPolarAngle={0.14}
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
    allScenes,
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
      const boxW = Math.min(
        out.width - pad * 2,
        Math.max(360, Math.round(out.width * 0.34))
      );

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
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [0, 4.2, 10.4], fov: 48, near: 0.1, far: 180 }}
        gl={{
          preserveDrawingBuffer: true,
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          glCanvasRef.current = gl.domElement;
        }}
      >
        <StudioEnvironmentIBL lighting={lighting} />

        <ScenicBackdrop
          activeScene={activeScene}
          preloadScene={preloadScene}
          allScenes={allScenes}
        />

        <LoungeEnvironment
          lighting={lighting}
          is360Mode={activeScene?.mode === "sphere360"}
          disableFog={
            activeScene?.mode === "cylinder360" ||
            activeScene?.mode === "sphere360"
          }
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
          isFull360={
            activeScene?.mode === "cylinder360" ||
            activeScene?.mode === "sphere360"
          }
          localPlayer={localPlayer}
          joystickVector={joystickVector}
          onContinuousMove={onContinuousMove}
        />

        {/* Selective HDR Bloom (threshold 1.18 keeps scenic photos 100% razor-sharp!) + subtle cinematic Vignette */}
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={0.35}
            luminanceThreshold={1.18}
            luminanceSmoothing={0.22}
            radius={0.3}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.28} darkness={0.18} />
        </EffectComposer>
      </Canvas>
    </div>
  );
});
