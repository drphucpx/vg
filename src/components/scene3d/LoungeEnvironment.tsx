"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { MeshReflectorMaterial, Stars } from "@react-three/drei";
import { LOUNGE_SEATS, type LightingPreset } from "@/types/lounge";
import {
  ATMOSPHERIC_SKY_FRAGMENT,
  ATMOSPHERIC_SKY_VERTEX,
  WATER_FRAGMENT,
  WATER_VERTEX,
  getProceduralTexturePack,
} from "./ProceduralMaterials";

interface LoungeEnvironmentProps {
  lighting: LightingPreset;
  is360Mode: boolean;
  disableFog?: boolean;
  moveMarker: [number, number, number] | null;
  onFloorClick: (point: [number, number, number]) => void;
  onSeatClick: (seat: (typeof LOUNGE_SEATS)[number]) => void;
}

const LIGHTING_CONFIGS: Record<
  LightingPreset,
  {
    skyTop: string;
    skyMid: string;
    skyHorizon: string;
    fog: string;
    waterDeep: string;
    waterShallow: string;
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
    skyTop: "#1b244e",
    skyMid: "#6b3e75",
    skyHorizon: "#fda4af",
    fog: "#372754",
    waterDeep: "#0a1632",
    waterShallow: "#1f375e",
    ambientColor: "#fed7aa",
    ambientIntensity: 0.55,
    sunColor: "#fdba74",
    sunIntensity: 1.85,
    sunPos: [14, 9, -16],
    hemiSky: "#f9a8d4",
    hemiGround: "#1e293b",
    lanternGlow: 1.8,
    showStars: true,
  },
  day: {
    skyTop: "#1d5ea8",
    skyMid: "#5ca6e6",
    skyHorizon: "#d6eefc",
    fog: "#5b8ec2",
    waterDeep: "#092b4c",
    waterShallow: "#11668d",
    ambientColor: "#e0f2fe",
    ambientIntensity: 0.72,
    sunColor: "#fffbeb",
    sunIntensity: 2.35,
    sunPos: [10, 18, 8],
    hemiSky: "#7dd3fc",
    hemiGround: "#334155",
    lanternGlow: 0.9,
    showStars: false,
  },
  sunset: {
    skyTop: "#0f1538",
    skyMid: "#512661",
    skyHorizon: "#f97316",
    fog: "#25193d",
    waterDeep: "#081026",
    waterShallow: "#1d2d52",
    ambientColor: "#fdba74",
    ambientIntensity: 0.5,
    sunColor: "#fb923c",
    sunIntensity: 2.15,
    sunPos: [-12, 7.5, -16],
    hemiSky: "#f472b6",
    hemiGround: "#0f172a",
    lanternGlow: 2.35,
    showStars: true,
  },
  night: {
    skyTop: "#020512",
    skyMid: "#0a1433",
    skyHorizon: "#1a2a54",
    fog: "#060c1f",
    waterDeep: "#030714",
    waterShallow: "#0b1c38",
    ambientColor: "#93c5fd",
    ambientIntensity: 0.36,
    sunColor: "#dbeafe",
    sunIntensity: 1.15,
    sunPos: [10, 13, -14],
    hemiSky: "#312e81",
    hemiGround: "#020617",
    lanternGlow: 2.9,
    showStars: true,
  },
};

function LuxuryLoungeChair({
  seat,
  isCenter,
  pillowColor,
  fabricBump,
  woodMap,
  onSelect,
}: {
  seat: (typeof LOUNGE_SEATS)[number];
  isCenter: boolean;
  pillowColor: string;
  fabricBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  onSelect: () => void;
}) {
  const width = isCenter ? 2.05 : 1.12;
  const legOffset = width / 2 - 0.14;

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
      {/* Tapered Brushed-Brass Legs */}
      {[
        [-legOffset, 0.08, -0.3],
        [legOffset, 0.08, -0.3],
        [-legOffset, 0.08, 0.3],
        [legOffset, 0.08, 0.3],
      ].map(([lx, ly, lz], i) => (
        <mesh key={i} position={[lx, ly, lz]} castShadow>
          <cylinderGeometry args={[0.026, 0.018, 0.16, 10]} />
          <meshStandardMaterial
            color="#d4af37"
            metalness={0.92}
            roughness={0.22}
            envMapIntensity={1.35}
          />
        </mesh>
      ))}

      {/* Sculpted Walnut Wood Outer Plinth */}
      <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.1, 0.88]} />
        <meshStandardMaterial
          map={woodMap}
          color="#a16a46"
          roughness={0.48}
          metalness={0.08}
        />
      </mesh>

      {/* Plush Woven Velvet Seat Cushion */}
      <mesh position={[0, 0.31, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[width - 0.1, 0.2, 0.78]} />
        <meshPhysicalMaterial
          color="#2c3e5a"
          bumpMap={fabricBump}
          bumpScale={0.015}
          roughness={0.86}
          sheen={0.9}
          sheenRoughness={0.45}
          sheenColor="#94a3b8"
        />
      </mesh>

      {/* Contoured Walnut + Velvet Backrest */}
      <mesh position={[0, 0.62, -0.38]} rotation={[0.16, 0, 0]} castShadow>
        <boxGeometry args={[width - 0.02, 0.56, 0.08]} />
        <meshStandardMaterial map={woodMap} color="#8c5838" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.61, -0.31]} rotation={[0.16, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[width - 0.12, 0.5, 0.14]} />
        <meshPhysicalMaterial
          color="#334a6b"
          bumpMap={fabricBump}
          bumpScale={0.015}
          roughness={0.85}
          sheen={0.9}
          sheenRoughness={0.45}
          sheenColor="#cbd5e1"
        />
      </mesh>

      {/* Sculpted Armrests with Brass Trim */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (width / 2 - 0.065), 0.44, -0.02]}>
          <mesh castShadow>
            <boxGeometry args={[0.12, 0.3, 0.78]} />
            <meshStandardMaterial map={woodMap} color="#7a4c30" roughness={0.46} />
          </mesh>
          <mesh position={[0, 0.155, 0]}>
            <boxGeometry args={[0.128, 0.022, 0.79]} />
            <meshStandardMaterial
              color="#d4af37"
              metalness={0.9}
              roughness={0.22}
              envMapIntensity={1.3}
            />
          </mesh>
        </group>
      ))}

      {/* Cozy Accent Throw Pillows */}
      <mesh
        position={[isCenter ? -0.58 : -0.22, 0.5, -0.18]}
        rotation={[0.25, 0.25, 0.1]}
        castShadow
      >
        <boxGeometry args={[0.32, 0.28, 0.12]} />
        <meshPhysicalMaterial
          color={pillowColor}
          bumpMap={fabricBump}
          bumpScale={0.012}
          roughness={0.88}
          sheen={1.0}
          sheenRoughness={0.4}
          sheenColor="#ffffff"
        />
      </mesh>
      {isCenter && (
        <mesh
          position={[0.58, 0.5, -0.18]}
          rotation={[0.25, -0.25, -0.1]}
          castShadow
        >
          <boxGeometry args={[0.32, 0.28, 0.12]} />
          <meshPhysicalMaterial
            color="#38bdf8"
            bumpMap={fabricBump}
            bumpScale={0.012}
            roughness={0.88}
            sheen={1.0}
            sheenRoughness={0.4}
            sheenColor="#e0f2fe"
          />
        </mesh>
      )}

      {/* Subtle Warm Architectural Under-Seat Cove LED */}
      <mesh position={[0, 0.06, 0]}>
        <boxGeometry args={[width - 0.22, 0.025, 0.66]} />
        <meshStandardMaterial
          color="#1e1b18"
          emissive="#fbbf24"
          emissiveIntensity={1.35}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function ArchitecturalLantern({
  position,
  glowIntensity,
  phase,
}: {
  position: [number, number, number];
  glowIntensity: number;
  phase: number;
}) {
  const coreRef = useRef<THREE.MeshStandardMaterial | null>(null);

  useFrame((state) => {
    if (coreRef.current) {
      const flicker =
        1 +
        Math.sin(state.clock.elapsedTime * 5.2 + phase) * 0.08 +
        Math.cos(state.clock.elapsedTime * 8.7 + phase) * 0.05;
      coreRef.current.emissiveIntensity = glowIntensity * flicker;
    }
  });

  return (
    <group position={position}>
      {/* Chamfered Dark Bronze Base */}
      <mesh position={[0, 0.06, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.12, 8]} />
        <meshStandardMaterial color="#18181b" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Tapered Fluted Post */}
      <mesh position={[0, 0.52, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.085, 0.84, 12]} />
        <meshStandardMaterial color="#0f172a" metalness={0.82} roughness={0.3} />
      </mesh>
      {/* Brushed Brass Collar */}
      <mesh position={[0, 0.94, 0]}>
        <cylinderGeometry args={[0.14, 0.12, 0.05, 8]} />
        <meshStandardMaterial color="#d4af37" metalness={0.92} roughness={0.22} />
      </mesh>
      {/* 4 Architectural Lantern Cage Pillars */}
      {[
        [-0.1, -0.1],
        [0.1, -0.1],
        [-0.1, 0.1],
        [0.1, 0.1],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, 1.14, cz]}>
          <cylinderGeometry args={[0.012, 0.012, 0.36, 6]} />
          <meshStandardMaterial color="#1e293b" metalness={0.88} roughness={0.22} />
        </mesh>
      ))}
      {/* Frosted Glass Lantern Housing (cheap fake glass) */}
      <mesh position={[0, 1.14, 0]}>
        <cylinderGeometry args={[0.115, 0.115, 0.32, 16]} />
        <meshPhysicalMaterial
          color="#fef3c7"
          roughness={0.14}
          clearcoat={1}
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </mesh>
      {/* Warm Flickering HDR Flame Core */}
      <mesh position={[0, 1.13, 0]}>
        <octahedronGeometry args={[0.082, 1]} />
        <meshStandardMaterial
          ref={coreRef}
          color="#fffbeb"
          emissive="#fbbf24"
          emissiveIntensity={glowIntensity}
          toneMapped={false}
        />
      </mesh>
      {/* Pagoda-inspired Cap */}
      <mesh position={[0, 1.35, 0]} castShadow>
        <coneGeometry args={[0.19, 0.11, 8]} />
        <meshStandardMaterial color="#18181b" metalness={0.86} roughness={0.26} />
      </mesh>
    </group>
  );
}

function ResortPlanter({
  position,
  phase,
}: {
  position: [number, number, number];
  phase: number;
}) {
  const foliageRef = useRef<THREE.Group | null>(null);

  useFrame((state) => {
    if (foliageRef.current) {
      const t = state.clock.elapsedTime;
      foliageRef.current.rotation.z = Math.sin(t * 1.1 + phase) * 0.035;
      foliageRef.current.rotation.x = Math.cos(t * 0.85 + phase) * 0.025;
    }
  });

  const fronds = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        angle: (i / 7) * Math.PI * 2 + phase,
        tilt: 0.38 + (i % 3) * 0.14,
        len: 0.56 + (i % 2) * 0.16,
      })),
    [phase]
  );

  return (
    <group position={position}>
      {/* Sculpted Fluted Ceramic Planter */}
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.34, 0.25, 0.48, 16]} />
        <meshPhysicalMaterial
          color="#1e293b"
          roughness={0.28}
          clearcoat={0.7}
          clearcoatRoughness={0.2}
        />
      </mesh>
      {/* Brushed Brass Rim Ring */}
      <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.34, 0.018, 10, 28]} />
        <meshStandardMaterial color="#d4af37" metalness={0.92} roughness={0.2} />
      </mesh>
      {/* Rich Dark Soil */}
      <mesh position={[0, 0.45, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.31, 18]} />
        <meshStandardMaterial color="#271c15" roughness={0.95} />
      </mesh>
      {/* Subtle Warm Uplight Pebble */}
      <mesh position={[0.14, 0.47, 0.1]}>
        <sphereGeometry args={[0.035, 10, 10]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#fbbf24"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>
      {/* Gently Swaying Stylized Resort Palm Fronds */}
      <group ref={foliageRef} position={[0, 0.46, 0]}>
        <mesh position={[0, 0.24, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.048, 0.48, 8]} />
          <meshStandardMaterial color="#4a3728" roughness={0.85} />
        </mesh>
        {fronds.map((f, idx) => (
          <group key={idx} position={[0, 0.45, 0]} rotation={[0, f.angle, 0]}>
            <mesh
              position={[0, 0.14, f.len * 0.42]}
              rotation={[f.tilt, 0, 0]}
              castShadow
            >
              <boxGeometry args={[0.16, 0.022, f.len]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? "#15803d" : "#16a34a"}
                roughness={0.55}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function GlassBalustradeArc() {
  // Architectural curved glass safety railing wrapping the rear & side terrace arcs
  const { postAngles, railArcGeo, glassArcGeo } = useMemo(() => {
    const r = 6.86;
    const startAngle = -Math.PI * 0.34;
    const arcLen = Math.PI * 1.18;
    const posts: number[] = [];
    const postCount = 11;
    for (let i = 0; i < postCount; i++) {
      posts.push(startAngle + (i / (postCount - 1)) * arcLen);
    }
    const rail = new THREE.TorusGeometry(r, 0.032, 10, 72, arcLen);
    const glass = new THREE.CylinderGeometry(
      r,
      r,
      0.72,
      64,
      1,
      true,
      Math.PI * 0.5 - startAngle - arcLen,
      arcLen
    );
    return { postAngles: posts, railArcGeo: rail, glassArcGeo: glass };
  }, []);

  return (
    <group>
      {/* Curved Glass Panels (cheap clearcoat fake glass) */}
      <mesh geometry={glassArcGeo} position={[0, 0.42, 0]}>
        <meshPhysicalMaterial
          color="#bae6fd"
          roughness={0.08}
          clearcoat={1.0}
          transparent
          opacity={0.16}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Brushed Champagne-Brass Curved Handrail */}
      <mesh
        geometry={railArcGeo}
        position={[0, 0.82, 0]}
        rotation={[Math.PI / 2, 0, -Math.PI * 0.34]}
      >
        <meshStandardMaterial
          color="#d4af37"
          metalness={0.92}
          roughness={0.2}
          envMapIntensity={1.4}
        />
      </mesh>

      {/* Brass Stanchion Posts */}
      {postAngles.map((ang, i) => (
        <mesh
          key={i}
          position={[Math.cos(ang) * 6.86, 0.41, Math.sin(ang) * 6.86]}
          castShadow
        >
          <cylinderGeometry args={[0.025, 0.03, 0.82, 8]} />
          <meshStandardMaterial
            color="#d4af37"
            metalness={0.9}
            roughness={0.22}
            envMapIntensity={1.3}
          />
        </mesh>
      ))}
    </group>
  );
}

export function LoungeEnvironment({
  lighting,
  is360Mode,
  disableFog = false,
  moveMarker,
  onFloorClick,
  onSeatClick,
}: LoungeEnvironmentProps) {
  const cfg = LIGHTING_CONFIGS[lighting];
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const markerRingRef = useRef<THREE.Mesh | null>(null);
  const lotusRef = useRef<THREE.Group | null>(null);

  const texPack = useMemo(() => getProceduralTexturePack(), []);

  // Atmospheric Gradient Sky Uniforms
  const skyUniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color(cfg.skyTop) },
      uMidColor: { value: new THREE.Color(cfg.skyMid) },
      uHorizonColor: { value: new THREE.Color(cfg.skyHorizon) },
      uSunColor: { value: new THREE.Color(cfg.sunColor) },
      uSunDir: { value: new THREE.Vector3(...cfg.sunPos).normalize() },
      uTime: { value: 0 },
    }),
    []
  );

  // Luxury Animated Water Uniforms
  const waterUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(cfg.waterDeep) },
      uShallowColor: { value: new THREE.Color(cfg.waterShallow) },
      uSkyTint: { value: new THREE.Color(cfg.skyHorizon) },
      uSunColor: { value: new THREE.Color(cfg.sunColor) },
      uSunDir: { value: new THREE.Vector3(...cfg.sunPos).normalize() },
      uDeckCenter: { value: new THREE.Vector3(0, 0, 2.4) },
      uDeckRadius: { value: 7.35 },
    }),
    []
  );

  // Smoothly update sky & water shader colors when lighting preset changes
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const rate = Math.min(1, delta * 3.5);

    skyUniforms.uTime.value = t;
    skyUniforms.uTopColor.value.lerp(new THREE.Color(cfg.skyTop), rate);
    skyUniforms.uMidColor.value.lerp(new THREE.Color(cfg.skyMid), rate);
    skyUniforms.uHorizonColor.value.lerp(new THREE.Color(cfg.skyHorizon), rate);
    skyUniforms.uSunColor.value.lerp(new THREE.Color(cfg.sunColor), rate);
    skyUniforms.uSunDir.value
      .lerp(new THREE.Vector3(...cfg.sunPos).normalize(), rate)
      .normalize();

    waterUniforms.uTime.value = t;
    waterUniforms.uDeepColor.value.lerp(new THREE.Color(cfg.waterDeep), rate);
    waterUniforms.uShallowColor.value.lerp(new THREE.Color(cfg.waterShallow), rate);
    waterUniforms.uSkyTint.value.lerp(new THREE.Color(cfg.skyHorizon), rate);
    waterUniforms.uSunColor.value.lerp(new THREE.Color(cfg.sunColor), rate);
    waterUniforms.uSunDir.value.copy(skyUniforms.uSunDir.value);

    if (markerRingRef.current) {
      const s = 1 + Math.sin(t * 5.5) * 0.14;
      markerRingRef.current.scale.set(s, s, 1);
    }

    if (lotusRef.current) {
      lotusRef.current.rotation.y = t * 0.65;
      lotusRef.current.position.y = 0.62 + Math.sin(t * 2.2) * 0.035;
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
      if (dist > 7) return;
    }
    const p = e.point;
    const dx = p.x;
    const dz = p.z - 2.4;
    const r = Math.hypot(dx, dz);
    const maxR = 6.1;
    const clampedX = r > maxR ? (dx / r) * maxR : dx;
    const clampedZ = r > maxR ? 2.4 + (dz / r) * maxR : p.z;
    onFloorClick([Number(clampedX.toFixed(2)), 0, Number(clampedZ.toFixed(2))]);
  };

  const pillowColors = ["#f472b6", "#38bdf8", "#fbbf24", "#a78bfa", "#34d399"];

  return (
    <>
      <color attach="background" args={[cfg.skyMid]} />
      {!is360Mode && !disableFog && <fog attach="fog" args={[cfg.fog, 28, 78]} />}

      {/* Custom Atmospheric Gradient Sky Dome (when not in 360° photo mode) */}
      {!is360Mode && (
        <mesh frustumCulled={false}>
          <sphereGeometry args={[76, 40, 24]} />
          <shaderMaterial
            side={THREE.BackSide}
            depthWrite={false}
            uniforms={skyUniforms}
            vertexShader={ATMOSPHERIC_SKY_VERTEX}
            fragmentShader={ATMOSPHERIC_SKY_FRAGMENT}
          />
        </mesh>
      )}

      {/* Balanced 3-Point Architectural Lighting Stack */}
      <ambientLight color={cfg.ambientColor} intensity={cfg.ambientIntensity} />
      <hemisphereLight
        args={[cfg.hemiSky, cfg.hemiGround, 0.7]}
        position={[0, 24, 0]}
      />
      <directionalLight
        position={cfg.sunPos}
        color={cfg.sunColor}
        intensity={cfg.sunIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-camera-near={1}
        shadow-camera-far={55}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
      />
      {/* Warm interior lounge centerpiece fill light */}
      <pointLight
        position={[0, 3.6, 2.8]}
        intensity={1.55}
        distance={15}
        decay={1.8}
        color="#fde68a"
      />
      {/* Subtle cool rim back-light separating avatars from backdrop */}
      <directionalLight
        position={[0, 6, 12]}
        color="#bae6fd"
        intensity={0.42}
      />

      {cfg.showStars && !is360Mode && (
        <Stars
          radius={62}
          depth={28}
          count={2600}
          factor={3.6}
          saturation={0.35}
          fade
          speed={0.45}
        />
      )}

      {/* Animated Shimmering Luxury Waterfront Surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.22, 0]}>
        <circleGeometry args={[68, 80]} />
        <shaderMaterial
          uniforms={waterUniforms}
          vertexShader={WATER_VERTEX}
          fragmentShader={WATER_FRAGMENT}
        />
      </mesh>

      {/* Main Luxury Architectural Circular Sky-Terrace */}
      <group position={[0, 0, 2.4]}>
        {/* Lower Obsidian Stone Foundation emerging from water */}
        <mesh position={[0, -0.22, 0]} receiveShadow>
          <cylinderGeometry args={[7.42, 7.75, 0.24, 72]} />
          <meshStandardMaterial color="#0b1120" metalness={0.45} roughness={0.62} />
        </mesh>

        {/* Recessed Underwater Cyan-Gold Cove Light Strip */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.11, 0]}>
          <torusGeometry args={[7.43, 0.036, 10, 96]} />
          <meshStandardMaterial
            color="#0b1120"
            emissive="#38bdf8"
            emissiveIntensity={1.65}
            toneMapped={false}
          />
        </mesh>

        {/* Upper Dark-Titanium Deck Rim */}
        <mesh position={[0, -0.06, 0]} receiveShadow>
          <cylinderGeometry args={[7.18, 7.36, 0.14, 72]} />
          <meshStandardMaterial
            color="#111827"
            metalness={0.82}
            roughness={0.28}
            envMapIntensity={1.2}
          />
        </mesh>

        {/* Reflective Dark Gold-Veined Marble Inner Glass Deck (Clickable Floor) */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.012, 0]}
          receiveShadow
          onPointerDown={handlePointerDown}
          onClick={handleClick}
        >
          <circleGeometry args={[6.95, 72]} />
          <MeshReflectorMaterial
            map={texPack.marbleMap}
            roughnessMap={texPack.marbleRoughness}
            blur={[260, 90]}
            resolution={512}
            mixBlur={0.9}
            mixStrength={1.25}
            roughness={0.34}
            color="#d8e3f2"
            metalness={0.42}
            mirror={0.55}
          />
        </mesh>

        {/* Inlaid Warm Resort Teak Wood Boardwalk Ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.019, 0]} receiveShadow>
          <ringGeometry args={[2.1, 4.95, 72]} />
          <meshStandardMaterial
            map={texPack.woodMap}
            roughnessMap={texPack.woodRoughness}
            bumpMap={texPack.woodBump}
            bumpScale={0.018}
            color="#d2a57f"
            roughness={0.55}
            metalness={0.08}
            transparent
            opacity={0.78}
          />
        </mesh>

        {/* Brushed Champagne-Brass Inlaid Promenade Accent Rings */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.024, 0]}>
          <torusGeometry args={[2.1, 0.025, 10, 72]} />
          <meshStandardMaterial
            color="#d4af37"
            metalness={0.94}
            roughness={0.2}
            envMapIntensity={1.4}
          />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.024, 0]}>
          <torusGeometry args={[4.95, 0.025, 10, 72]} />
          <meshStandardMaterial
            color="#d4af37"
            metalness={0.94}
            roughness={0.2}
            envMapIntensity={1.4}
          />
        </mesh>

        {/* Glowing Terrace Perimeter Rim Accent */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.028, 0]}>
          <torusGeometry args={[7.02, 0.028, 12, 96]} />
          <meshStandardMaterial
            color="#0b1120"
            emissive="#38bdf8"
            emissiveIntensity={1.55}
            toneMapped={false}
          />
        </mesh>

        {/* Curved Frameless Glass Balustrade Railing */}
        <GlassBalustradeArc />

        {/* Hero Centerpiece Architectural Glass Coffee Table */}
        <group position={[0, 0, 0.35]}>
          {/* Ground contact shadow */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
            <planeGeometry args={[2.5, 2.5]} />
            <meshBasicMaterial
              map={texPack.contactShadow}
              transparent
              depthWrite={false}
            />
          </mesh>
          {/* Brass Base Plinth */}
          <mesh position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.56, 0.62, 0.06, 32]} />
            <meshStandardMaterial color="#d4af37" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Fluted Walnut Pedestal */}
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.36, 0.44, 0.38, 16]} />
            <meshStandardMaterial map={texPack.woodMap} color="#7c4f33" roughness={0.45} />
          </mesh>
          {/* Beveled Clearcoat Glass Tabletop */}
          <mesh position={[0, 0.465, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.14, 1.12, 0.055, 40]} />
            <meshPhysicalMaterial
              color="#bae6fd"
              roughness={0.06}
              clearcoat={1.0}
              clearcoatRoughness={0.04}
              transparent
              opacity={0.46}
              envMapIntensity={1.5}
            />
          </mesh>
          {/* Brass Tabletop Edge Bezel */}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.465, 0]}>
            <torusGeometry args={[1.14, 0.022, 12, 48]} />
            <meshStandardMaterial color="#d4af37" metalness={0.94} roughness={0.18} />
          </mesh>

          {/* Levitating Crystal Lotus Centerpiece */}
          <group ref={lotusRef} position={[0, 0.62, 0]}>
            <mesh>
              <octahedronGeometry args={[0.13, 0]} />
              <meshStandardMaterial
                color="#fdf2f8"
                emissive="#f472b6"
                emissiveIntensity={2.1}
                toneMapped={false}
              />
            </mesh>
            <mesh rotation={[Math.PI / 3, 0, 0]}>
              <torusGeometry args={[0.21, 0.012, 10, 32]} />
              <meshStandardMaterial color="#d4af37" metalness={0.95} roughness={0.15} />
            </mesh>
          </group>

          {/* Two Ceramic Espresso Cups on Saucers */}
          {[
            [-0.54, 0.22],
            [0.52, -0.24],
          ].map(([cx, cz], idx) => (
            <group key={idx} position={[cx, 0.5, cz]}>
              <mesh>
                <cylinderGeometry args={[0.11, 0.08, 0.018, 18]} />
                <meshPhysicalMaterial color="#f8fafc" roughness={0.12} clearcoat={1} />
              </mesh>
              <mesh position={[0, 0.055, 0]}>
                <cylinderGeometry args={[0.065, 0.05, 0.095, 16]} />
                <meshPhysicalMaterial color="#f8fafc" roughness={0.12} clearcoat={1} />
              </mesh>
              <mesh position={[0, 0.095, 0]}>
                <cylinderGeometry args={[0.055, 0.055, 0.015, 16]} />
                <meshStandardMaterial color="#451a03" roughness={0.25} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 6 Crafted Architectural Glass Pavilion Lanterns */}
        <ArchitecturalLantern position={[-6.1, 0, -2.5]} glowIntensity={cfg.lanternGlow} phase={0.2} />
        <ArchitecturalLantern position={[6.1, 0, -2.5]} glowIntensity={cfg.lanternGlow} phase={1.4} />
        <ArchitecturalLantern position={[-6.25, 0, 2.2]} glowIntensity={cfg.lanternGlow} phase={2.7} />
        <ArchitecturalLantern position={[6.25, 0, 2.2]} glowIntensity={cfg.lanternGlow} phase={3.9} />
        <ArchitecturalLantern position={[-3.4, 0, 5.75]} glowIntensity={cfg.lanternGlow} phase={5.1} />
        <ArchitecturalLantern position={[3.4, 0, 5.75]} glowIntensity={cfg.lanternGlow} phase={6.0} />

        {/* 4 Lush Stylized Resort Planters */}
        <ResortPlanter position={[-5.35, 0, -0.3]} phase={0.5} />
        <ResortPlanter position={[5.35, 0, -0.3]} phase={2.1} />
        <ResortPlanter position={[-5.1, 0, 4.35]} phase={3.7} />
        <ResortPlanter position={[5.1, 0, 4.35]} phase={5.2} />
      </group>

      {/* Luxury Clickable Lounge Armchairs & Central Sofa */}
      {LOUNGE_SEATS.map((seat, idx) => (
        <LuxuryLoungeChair
          key={seat.id}
          seat={seat}
          isCenter={seat.id === "seat-center"}
          pillowColor={pillowColors[idx % pillowColors.length]}
          fabricBump={texPack.fabricBump}
          woodMap={texPack.woodMap}
          onSelect={() => onSeatClick(seat)}
        />
      ))}

      {/* Point-and-click destination glowing ripple ring */}
      {moveMarker && (
        <mesh
          ref={markerRingRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[moveMarker[0], 0.04, moveMarker[2]]}
        >
          <ringGeometry args={[0.24, 0.35, 36]} />
          <meshStandardMaterial
            color="#0b1120"
            emissive="#38bdf8"
            emissiveIntensity={2.3}
            transparent
            opacity={0.92}
            toneMapped={false}
          />
        </mesh>
      )}
    </>
  );
}
