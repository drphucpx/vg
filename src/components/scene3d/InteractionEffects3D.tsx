"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { InteractionEvent } from "@/types/lounge";

interface InteractionEffects3DProps {
  events: InteractionEvent[];
}

function createHeartGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.12);
  shape.bezierCurveTo(0, 0.22, -0.18, 0.28, -0.22, 0.14);
  shape.bezierCurveTo(-0.26, -0.02, -0.1, -0.16, 0, -0.24);
  shape.bezierCurveTo(0.1, -0.16, 0.26, -0.02, 0.22, 0.14);
  shape.bezierCurveTo(0.18, 0.28, 0, 0.22, 0, 0.12);

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 4,
  });
}

function HeartArcEffect({ evt }: { evt: InteractionEvent }) {
  const heartRef = useRef<THREE.Group | null>(null);
  const burstRef = useRef<THREE.Mesh | null>(null);
  const heartGeo = useMemo(() => createHeartGeometry(), []);

  useFrame(() => {
    const elapsed = (Date.now() - evt.timestamp) / 1000;
    const duration = 2.0;
    const p = Math.min(1, Math.max(0, elapsed / duration));

    const start = new THREE.Vector3(evt.fromPos[0], 1.4, evt.fromPos[2]);
    const end = new THREE.Vector3(evt.toPos[0], 1.5, evt.toPos[2]);
    const pos = start.clone().lerp(end, p);
    // Parabolic graceful arc upward
    pos.y += Math.sin(p * Math.PI) * 2.25;

    if (heartRef.current) {
      heartRef.current.position.copy(pos);
      heartRef.current.rotation.y = elapsed * 4.5;
      const scale = p < 0.85 ? 0.9 + Math.sin(p * Math.PI) * 0.45 : (1 - p) * 6;
      heartRef.current.scale.setScalar(Math.max(0.01, scale));
    }
    if (burstRef.current) {
      burstRef.current.position.copy(end);
      const bp = Math.max(0, (p - 0.78) / 0.22);
      burstRef.current.scale.setScalar(0.1 + bp * 1.4);
      const mat = burstRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = bp > 0 ? (1 - bp) * 0.85 : 0;
    }
  });

  return (
    <group>
      <group ref={heartRef}>
        <mesh geometry={heartGeo} position={[0, 0, -0.04]}>
          <meshStandardMaterial
            color="#fb7185"
            emissive="#f43f5e"
            emissiveIntensity={2.2}
            roughness={0.2}
            toneMapped={false}
          />
        </mesh>
      </group>
      <mesh ref={burstRef} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.42, 24]} />
        <meshStandardMaterial
          color="#fda4af"
          emissive="#fb7185"
          emissiveIntensity={2}
          transparent
          opacity={0}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function CoffeeGiftEffect({ evt }: { evt: InteractionEvent }) {
  const cupRef = useRef<THREE.Group | null>(null);

  useFrame(() => {
    const elapsed = (Date.now() - evt.timestamp) / 1000;
    const p = Math.min(1, Math.max(0, elapsed / 2.2));
    const start = new THREE.Vector3(evt.fromPos[0], 1.25, evt.fromPos[2]);
    const end = new THREE.Vector3(evt.toPos[0], 1.45, evt.toPos[2]);
    const pos = start.clone().lerp(end, p);
    pos.y += Math.sin(p * Math.PI) * 1.35;

    if (cupRef.current) {
      cupRef.current.position.copy(pos);
      cupRef.current.rotation.y = elapsed * 2.5;
      const s = p < 0.85 ? 1 : (1 - p) * 6.5;
      cupRef.current.scale.setScalar(Math.max(0.01, s));
    }
  });

  return (
    <group ref={cupRef}>
      <mesh>
        <cylinderGeometry args={[0.13, 0.1, 0.24, 16]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.145, 0.145, 0.04, 16]} />
        <meshStandardMaterial color="#78350f" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <sphereGeometry args={[0.07, 10, 10]} />
        <meshStandardMaterial
          color="#fef3c7"
          emissive="#fbbf24"
          emissiveIntensity={1.6}
          transparent
          opacity={0.75}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function HighFiveBurstEffect({ evt }: { evt: InteractionEvent }) {
  const ringRef = useRef<THREE.Mesh | null>(null);
  const starRef = useRef<THREE.Mesh | null>(null);

  const mid: [number, number, number] = [
    (evt.fromPos[0] + evt.toPos[0]) / 2,
    1.55,
    (evt.fromPos[2] + evt.toPos[2]) / 2,
  ];

  useFrame(() => {
    const elapsed = (Date.now() - evt.timestamp) / 1000;
    const p = Math.min(1, Math.max(0, elapsed / 1.6));
    if (ringRef.current) {
      ringRef.current.scale.setScalar(0.2 + p * 2.1);
      (ringRef.current.material as THREE.MeshStandardMaterial).opacity = 1 - p;
    }
    if (starRef.current) {
      starRef.current.rotation.z = elapsed * 5;
      starRef.current.scale.setScalar(Math.sin(p * Math.PI) * 0.45);
    }
  });

  return (
    <group position={mid}>
      <mesh ref={ringRef}>
        <torusGeometry args={[0.45, 0.04, 12, 32]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#f59e0b"
          emissiveIntensity={2.5}
          transparent
          opacity={1}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={starRef}>
        <octahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fbbf24"
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export function InteractionEffects3D({ events }: InteractionEffects3DProps) {
  return (
    <group>
      {events.map((evt) => {
        if (evt.type === "heart") {
          return <HeartArcEffect key={evt.id} evt={evt} />;
        }
        if (evt.type === "coffee") {
          return <CoffeeGiftEffect key={evt.id} evt={evt} />;
        }
        if (evt.type === "highfive") {
          return <HighFiveBurstEffect key={evt.id} evt={evt} />;
        }
        return null;
      })}
    </group>
  );
}
