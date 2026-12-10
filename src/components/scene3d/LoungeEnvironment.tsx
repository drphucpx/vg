"use client";

import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { MeshReflectorMaterial, Stars } from "@react-three/drei";
import { LOUNGE_SEATS, type LightingPreset } from "@/types/lounge";

interface LoungeEnvironmentProps {
  lighting: LightingPreset;
  is360Mode: boolean;
  moveMarker: [number, number, number] | null;
  onFloorClick: (point: [number, number, number]) => void;
  onSeatClick: (seat: (typeof LOUNGE_SEATS)[number]) => void;
}

const LIGHTING_CONFIGS: Record<
  LightingPreset,
  {
    bg: string;
    fog: string;
    ambientColor: string;
    ambientIntensity: number;
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    lanternGlow: number;
    showStars: boolean;
  }
> = {
  dawn: {
    bg: "#1e1b3a",
    fog: "#2d2654",
    ambientColor: "#fed7aa",
    ambientIntensity: 0.72,
    sunColor: "#fdba74",
    sunIntensity: 1.5,
    sunPos: [10, 8, -10],
    hemiSky: "#f9a8d4",
    hemiGround: "#1e293b",
    lanternGlow: 1.4,
    showStars: true,
  },
  day: {
    bg: "#0f2947",
    fog: "#1e3a5f",
    ambientColor: "#e0f2fe",
    ambientIntensity: 0.92,
    sunColor: "#fffbeb",
    sunIntensity: 1.85,
    sunPos: [8, 16, 6],
    hemiSky: "#7dd3fc",
    hemiGround: "#334155",
    lanternGlow: 0.6,
    showStars: false,
  },
  sunset: {
    bg: "#141029",
    fog: "#24193d",
    ambientColor: "#fdba74",
    ambientIntensity: 0.68,
    sunColor: "#fb923c",
    sunIntensity: 1.7,
    sunPos: [-9, 7, -12],
    hemiSky: "#f472b6",
    hemiGround: "#0f172a",
    lanternGlow: 2.1,
    showStars: true,
  },
  night: {
    bg: "#040714",
    fog: "#070c21",
    ambientColor: "#93c5fd",
    ambientIntensity: 0.48,
    sunColor: "#bfdbfe",
    sunIntensity: 0.95,
    sunPos: [6, 12, -8],
    hemiSky: "#312e81",
    hemiGround: "#020617",
    lanternGlow: 2.8,
    showStars: true,
  },
};

function LoungeChair({
  seat,
  isCenter,
  onSelect,
}: {
  seat: (typeof LOUNGE_SEATS)[number];
  isCenter: boolean;
  onSelect: () => void;
}) {
  const width = isCenter ? 1.9 : 1.05;
  return (
    <group
      position={[seat.position[0], 0, seat.position[2]]}
      rotation={[0, seat.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    >
      {/* Metallic sleek base */}
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.14, 0.85]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.25} />
      </mesh>
      {/* Plush cushion seat */}
      <mesh position={[0, 0.3, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[width - 0.08, 0.2, 0.78]} />
        <meshStandardMaterial color="#334155" roughness={0.75} />
      </mesh>
      {/* Backrest (faces +Z locally so user sits looking toward -Z scenic screen) */}
      <mesh position={[0, 0.62, -0.35]} rotation={[0.14, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[width - 0.06, 0.56, 0.16]} />
        <meshStandardMaterial color="#475569" roughness={0.7} />
      </mesh>
      {/* Armrests */}
      <mesh position={[-width / 2 + 0.07, 0.45, -0.02]} castShadow>
        <boxGeometry args={[0.12, 0.32, 0.76]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} />
      </mesh>
      <mesh position={[width / 2 - 0.07, 0.45, -0.02]} castShadow>
        <boxGeometry args={[0.12, 0.32, 0.76]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} />
      </mesh>
      {/* Soft under-glow LED accent */}
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[width - 0.14, 0.03, 0.72]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={1.1}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function DeckLantern({
  position,
  glowIntensity,
}: {
  position: [number, number, number];
  glowIntensity: number;
}) {
  return (
    <group position={position}>
      {/* Pillar */}
      <mesh position={[0, 0.48, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 0.96, 12]} />
        <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.25} />
      </mesh>
      {/* Glowing orb */}
      <mesh position={[0, 1.08, 0]}>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fbbf24"
          emissiveIntensity={glowIntensity}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export function LoungeEnvironment({
  lighting,
  is360Mode,
  moveMarker,
  onFloorClick,
  onSeatClick,
}: LoungeEnvironmentProps) {
  const cfg = LIGHTING_CONFIGS[lighting];
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const markerRingRef = useRef<THREE.Mesh | null>(null);

  useFrame((state) => {
    if (markerRingRef.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 5) * 0.15;
      markerRingRef.current.scale.set(s, s, 1);
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (pointerDownPos.current) {
      const dist = Math.hypot(
        e.clientX - pointerDownPos.current.x,
        e.clientY - pointerDownPos.current.y
      );
      // Ignore orbit drag releases
      if (dist > 7) return;
    }
    const p = e.point;
    // Clamp inside walkable circular terrace radius (6.4m)
    const dx = p.x;
    const dz = p.z - 2.4;
    const r = Math.hypot(dx, dz);
    const maxR = 6.1;
    const clampedX = r > maxR ? (dx / r) * maxR : dx;
    const clampedZ = r > maxR ? 2.4 + (dz / r) * maxR : p.z;
    onFloorClick([Number(clampedX.toFixed(2)), 0, Number(clampedZ.toFixed(2))]);
  };

  return (
    <>
      {!is360Mode && <color attach="background" args={[cfg.bg]} />}
      {!is360Mode && <fog attach="fog" args={[cfg.fog, 22, 62]} />}

      {/* Lighting */}
      <ambientLight color={cfg.ambientColor} intensity={cfg.ambientIntensity} />
      <hemisphereLight
        args={[cfg.hemiSky, cfg.hemiGround, 0.75]}
        position={[0, 20, 0]}
      />
      <directionalLight
        position={cfg.sunPos}
        color={cfg.sunColor}
        intensity={cfg.sunIntensity}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={45}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
      />
      <pointLight position={[0, 3.8, 2.5]} intensity={1.2} distance={14} color="#fde68a" />

      {cfg.showStars && !is360Mode && (
        <Stars
          radius={55}
          depth={35}
          count={2200}
          factor={3.4}
          saturation={0.25}
          fade
          speed={0.6}
        />
      )}

      {/* Surrounding Reflective Water Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]} receiveShadow>
        <circleGeometry args={[38, 64]} />
        <MeshReflectorMaterial
          blur={[300, 90]}
          resolution={512}
          mixBlur={0.9}
          mixStrength={1.6}
          roughness={0.22}
          depthScale={0.6}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#091529"
          metalness={0.75}
          mirror={0.65}
        />
      </mesh>

      {/* Main Circular Glass & Wood Scenic Lounge Terrace (Walkable Deck) */}
      <group position={[0, 0, 2.4]}>
        {/* Outer platform rim */}
        <mesh position={[0, -0.09, 0]} receiveShadow>
          <cylinderGeometry args={[7.15, 7.35, 0.18, 64]} />
          <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.28} />
        </mesh>

        {/* Reflective Glass Walk Surface */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.01, 0]}
          receiveShadow
          onPointerDown={handlePointerDown}
          onClick={handleClick}
        >
          <circleGeometry args={[6.85, 64]} />
          <MeshReflectorMaterial
            blur={[220, 80]}
            resolution={512}
            mixBlur={0.85}
            mixStrength={1.1}
            roughness={0.26}
            color="#152238"
            metalness={0.55}
            mirror={0.5}
          />
        </mesh>

        {/* Warm wooden center promenade rug */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0.4]} receiveShadow>
          <ringGeometry args={[1.6, 5.2, 64]} />
          <meshStandardMaterial
            color="#1e293b"
            roughness={0.6}
            metalness={0.25}
            transparent
            opacity={0.55}
          />
        </mesh>

        {/* Glowing terrace perimeter LED ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <torusGeometry args={[6.92, 0.032, 12, 96]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={1.5}
            toneMapped={false}
          />
        </mesh>

        {/* Minimalist glass table at lounge center */}
        <group position={[0, 0, 0.35]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.35, 0.45, 0.44, 24]} />
            <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.1, 1.1, 0.05, 32]} />
            <meshPhysicalMaterial
              color="#bae6fd"
              roughness={0.08}
              metalness={0.1}
              transmission={0.65}
              transparent
              opacity={0.78}
            />
          </mesh>
          {/* Decorative glowing lotus centerpiece */}
          <mesh position={[0, 0.56, 0]}>
            <octahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial
              color="#f472b6"
              emissive="#f472b6"
              emissiveIntensity={1.9}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Perimeter Architectural Lanterns */}
        <DeckLantern position={[-6.1, 0, -2.5]} glowIntensity={cfg.lanternGlow} />
        <DeckLantern position={[6.1, 0, -2.5]} glowIntensity={cfg.lanternGlow} />
        <DeckLantern position={[-6.2, 0, 2.2]} glowIntensity={cfg.lanternGlow} />
        <DeckLantern position={[6.2, 0, 2.2]} glowIntensity={cfg.lanternGlow} />
        <DeckLantern position={[-3.4, 0, 5.7]} glowIntensity={cfg.lanternGlow} />
        <DeckLantern position={[3.4, 0, 5.7]} glowIntensity={cfg.lanternGlow} />
      </group>

      {/* Interactive Lounge Seats */}
      {LOUNGE_SEATS.map((seat) => (
        <LoungeChair
          key={seat.id}
          seat={seat}
          isCenter={seat.id === "seat-center"}
          onSelect={() => onSeatClick(seat)}
        />
      ))}

      {/* Point-and-click destination ripple ring */}
      {moveMarker && (
        <mesh
          ref={markerRingRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[moveMarker[0], 0.04, moveMarker[2]]}
        >
          <ringGeometry args={[0.24, 0.34, 32]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={2.2}
            transparent
            opacity={0.9}
            toneMapped={false}
          />
        </mesh>
      )}
    </>
  );
}
