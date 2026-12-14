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
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 5,
  });
}

function HeartArcEffect({ evt }: { evt: InteractionEvent }) {
  const heartRef = useRef<THREE.Group | null>(null);
  const burstOuterRef = useRef<THREE.Mesh | null>(null);
  const burstInnerRef = useRef<THREE.Mesh | null>(null);
  const trailRef = useRef<THREE.InstancedMesh | null>(null);

  const heartGeo = useMemo(() => createHeartGeometry(), []);
  // Pre-allocated scratch objects (zero per-frame allocation)
  const startVec = useMemo(
    () => new THREE.Vector3(evt.fromPos[0], 1.35, evt.fromPos[2]),
    [evt.fromPos]
  );
  const endVec = useMemo(
    () => new THREE.Vector3(evt.toPos[0], 1.45, evt.toPos[2]),
    [evt.toPos]
  );
  const posScratch = useMemo(() => new THREE.Vector3(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const trailCount = 12;

  useFrame(() => {
    const elapsed = (Date.now() - evt.timestamp) / 1000;
    const duration = 2.1;
    const p = Math.min(1, Math.max(0, elapsed / duration));

    posScratch.lerpVectors(startVec, endVec, p);
    posScratch.y += Math.sin(p * Math.PI) * 2.3;

    if (heartRef.current) {
      heartRef.current.position.copy(posScratch);
      heartRef.current.rotation.y = elapsed * 4.8;
      heartRef.current.rotation.z = Math.sin(elapsed * 6) * 0.12;
      const scale =
        p < 0.84 ? 0.92 + Math.sin(p * Math.PI) * 0.48 : Math.max(0.01, (1 - p) * 6.2);
      heartRef.current.scale.setScalar(scale);
    }

    // Spiraling trailing sparkles behind the flying ruby heart
    if (trailRef.current) {
      for (let i = 0; i < trailCount; i++) {
        const tp = Math.max(0, p - (i + 1) * 0.038);
        dummy.position.lerpVectors(startVec, endVec, tp);
        const orbit = elapsed * 5 + i * 0.9;
        dummy.position.x += Math.cos(orbit) * 0.16;
        dummy.position.y += Math.sin(tp * Math.PI) * 2.3 + Math.sin(orbit) * 0.14;
        dummy.position.z += Math.sin(orbit) * 0.16;
        const fade = tp > 0 && p < 0.92 ? (1 - i / trailCount) * 0.055 : 0.0001;
        dummy.scale.setScalar(fade);
        dummy.rotation.set(orbit, orbit * 0.7, 0);
        dummy.updateMatrix();
        trailRef.current.setMatrixAt(i, dummy.matrix);
      }
      trailRef.current.instanceMatrix.needsUpdate = true;
    }

    // Dual luminous impact rings on arrival
    const bp = Math.max(0, (p - 0.76) / 0.24);
    if (burstOuterRef.current) {
      burstOuterRef.current.position.copy(endVec);
      burstOuterRef.current.scale.setScalar(0.15 + bp * 1.65);
      (burstOuterRef.current.material as THREE.MeshStandardMaterial).opacity =
        bp > 0 ? (1 - bp) * 0.85 : 0;
    }
    if (burstInnerRef.current) {
      burstInnerRef.current.position.copy(endVec);
      burstInnerRef.current.scale.setScalar(0.1 + bp * 1.05);
      (burstInnerRef.current.material as THREE.MeshStandardMaterial).opacity =
        bp > 0 ? (1 - bp) * 0.95 : 0;
    }
  });

  return (
    <group>
      <group ref={heartRef}>
        <mesh geometry={heartGeo} position={[0, 0, -0.045]}>
          <meshPhysicalMaterial
            color="#e11d48"
            emissive="#f43f5e"
            emissiveIntensity={2.15}
            roughness={0.12}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
            toneMapped={false}
          />
        </mesh>
      </group>

      <instancedMesh ref={trailRef} args={[undefined, undefined, trailCount]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#fff1f2"
          emissive="#fb7185"
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </instancedMesh>

      <mesh ref={burstOuterRef} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.32, 0.42, 32]} />
        <meshStandardMaterial
          color="#fff1f2"
          emissive="#fb7185"
          emissiveIntensity={2.2}
          transparent
          opacity={0}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={burstInnerRef} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.16, 0.24, 24]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fbbf24"
          emissiveIntensity={2.5}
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
  const steamRef = useRef<THREE.Group | null>(null);
  const startVec = useMemo(
    () => new THREE.Vector3(evt.fromPos[0], 1.25, evt.fromPos[2]),
    [evt.fromPos]
  );
  const endVec = useMemo(
    () => new THREE.Vector3(evt.toPos[0], 1.45, evt.toPos[2]),
    [evt.toPos]
  );
  const posScratch = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const elapsed = (Date.now() - evt.timestamp) / 1000;
    const p = Math.min(1, Math.max(0, elapsed / 2.2));
    posScratch.lerpVectors(startVec, endVec, p);
    posScratch.y += Math.sin(p * Math.PI) * 1.4;

    if (cupRef.current) {
      cupRef.current.position.copy(posScratch);
      cupRef.current.rotation.y = elapsed * 2.8;
      const s = p < 0.85 ? 1.05 : Math.max(0.01, (1 - p) * 6.5);
      cupRef.current.scale.setScalar(s);
    }
    if (steamRef.current) {
      steamRef.current.position.y = 0.24 + (elapsed % 0.7) * 0.16;
      steamRef.current.rotation.y = elapsed * 3;
    }
  });

  return (
    <group ref={cupRef}>
      {/* Porcelain Saucer */}
      <mesh position={[0, -0.11, 0]}>
        <cylinderGeometry args={[0.18, 0.13, 0.025, 20]} />
        <meshPhysicalMaterial color="#f8fafc" roughness={0.1} clearcoat={1} />
      </mesh>
      {/* Porcelain Cup */}
      <mesh>
        <cylinderGeometry args={[0.125, 0.095, 0.22, 18]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.1} clearcoat={1} />
      </mesh>
      {/* Gold Rim & Rich Espresso Crema */}
      <mesh position={[0, 0.11, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.125, 0.01, 8, 24]} />
        <meshStandardMaterial color="#d4af37" metalness={0.92} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.105, 0]}>
        <cylinderGeometry args={[0.115, 0.115, 0.02, 18]} />
        <meshStandardMaterial color="#451a03" roughness={0.25} />
      </mesh>
      {/* Rising Warm Steam Wisps */}
      <group ref={steamRef} position={[0, 0.24, 0]}>
        <mesh position={[-0.03, 0, 0]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshStandardMaterial
            color="#fef3c7"
            emissive="#fbbf24"
            emissiveIntensity={1.6}
            transparent
            opacity={0.7}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0.035, 0.07, 0.02]}>
          <sphereGeometry args={[0.036, 10, 10]} />
          <meshStandardMaterial
            color="#fef3c7"
            emissive="#fbbf24"
            emissiveIntensity={1.5}
            transparent
            opacity={0.55}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

function HighFiveBurstEffect({ evt }: { evt: InteractionEvent }) {
  const ringRef = useRef<THREE.Mesh | null>(null);
  const starRef = useRef<THREE.Mesh | null>(null);
  const shardsRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const shardCount = 10;

  const mid: [number, number, number] = [
    (evt.fromPos[0] + evt.toPos[0]) / 2,
    1.5,
    (evt.fromPos[2] + evt.toPos[2]) / 2,
  ];

  useFrame(() => {
    const elapsed = (Date.now() - evt.timestamp) / 1000;
    const p = Math.min(1, Math.max(0, elapsed / 1.65));

    if (ringRef.current) {
      ringRef.current.scale.setScalar(0.2 + p * 2.25);
      (ringRef.current.material as THREE.MeshStandardMaterial).opacity = 1 - p;
    }
    if (starRef.current) {
      starRef.current.rotation.z = elapsed * 5.5;
      starRef.current.rotation.y = elapsed * 4.0;
      starRef.current.scale.setScalar(Math.sin(p * Math.PI) * 0.42);
    }
    if (shardsRef.current) {
      for (let i = 0; i < shardCount; i++) {
        const ang = (i / shardCount) * Math.PI * 2;
        const r = 0.25 + p * 1.75;
        dummy.position.set(
          Math.cos(ang) * r,
          Math.sin(ang * 2) * 0.35 * p,
          Math.sin(ang) * r
        );
        dummy.rotation.set(elapsed * 4 + i, ang, 0);
        dummy.scale.setScalar(Math.max(0.001, (1 - p) * 0.09));
        dummy.updateMatrix();
        shardsRef.current.setMatrixAt(i, dummy.matrix);
      }
      shardsRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={mid}>
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.45, 0.045, 12, 36]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#f59e0b"
          emissiveIntensity={2.5}
          transparent
          opacity={1}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={starRef}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial
          color="#fffbeb"
          emissive="#fbbf24"
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </mesh>
      <instancedMesh ref={shardsRef} args={[undefined, undefined, shardCount]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#fbbf24"
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </instancedMesh>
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
