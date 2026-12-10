"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { WeatherPreset } from "@/types/lounge";

interface WeatherParticlesProps {
  preset: WeatherPreset;
}

export function WeatherParticles({ preset }: WeatherParticlesProps) {
  const count = preset === "rain" ? 420 : preset === "snow" ? 260 : preset === "sakura" ? 180 : 120;
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const particles = useMemo(() => {
    const arr: Array<{
      x: number;
      y: number;
      z: number;
      speed: number;
      phase: number;
      scale: number;
      rotSpeed: number;
    }> = [];
    for (let i = 0; i < 420; i++) {
      arr.push({
        x: (Math.random() - 0.5) * 24,
        y: Math.random() * 11 + 0.4,
        z: (Math.random() - 0.5) * 20,
        speed: 0.4 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
        scale: 0.5 + Math.random() * 0.9,
        rotSpeed: (Math.random() - 0.5) * 2.5,
      });
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    if (!meshRef.current || preset === "off") return;
    const t = state.clock.elapsedTime;

    for (let i = 0; i < count; i++) {
      const p = particles[i];

      if (preset === "fireflies") {
        const fx = p.x + Math.sin(t * 0.7 * p.speed + p.phase) * 0.8;
        const fy = 0.7 + ((p.y * 0.45 + Math.sin(t * 1.1 * p.speed + p.phase) * 0.45) % 4.6);
        const fz = p.z + Math.cos(t * 0.65 * p.speed + p.phase) * 0.8;
        const pulse = 0.65 + 0.55 * Math.sin(t * 3.5 + p.phase);
        dummy.position.set(fx, fy, fz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.045 * p.scale * pulse);
      } else if (preset === "snow") {
        p.y -= delta * (0.9 * p.speed);
        if (p.y < 0.1) p.y = 11.5;
        dummy.position.set(
          p.x + Math.sin(t * 0.8 + p.phase) * 0.6,
          p.y,
          p.z + Math.cos(t * 0.6 + p.phase) * 0.4
        );
        dummy.rotation.set(t * 0.4, t * 0.3, 0);
        dummy.scale.setScalar(0.055 * p.scale);
      } else if (preset === "rain") {
        p.y -= delta * (11.5 * p.speed);
        p.x -= delta * 1.2;
        if (p.y < 0.05) {
          p.y = 12;
          p.x = (Math.random() - 0.5) * 24;
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0.12);
        dummy.scale.set(0.014, 0.38 * p.scale, 0.014);
      } else if (preset === "sakura") {
        p.y -= delta * (0.85 * p.speed);
        p.x += Math.sin(t * 1.2 + p.phase) * delta * 0.9;
        if (p.y < 0.1) {
          p.y = 10.5;
          p.x = (Math.random() - 0.5) * 22;
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(
          t * p.rotSpeed,
          t * p.rotSpeed * 0.7,
          Math.sin(t + p.phase)
        );
        dummy.scale.set(0.08 * p.scale, 0.02, 0.055 * p.scale);
      }

      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (preset === "off") return null;

  const colorMap: Record<Exclude<WeatherPreset, "off">, string> = {
    fireflies: "#fde047",
    snow: "#f1f5f9",
    rain: "#93c5fd",
    sakura: "#f9a8d4",
  };

  const emissiveIntensity = preset === "fireflies" ? 2.8 : preset === "sakura" ? 0.5 : 0.3;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      {preset === "rain" ? (
        <boxGeometry args={[1, 1, 1]} />
      ) : preset === "sakura" ? (
        <octahedronGeometry args={[1, 0]} />
      ) : (
        <sphereGeometry args={[1, 8, 8]} />
      )}
      <meshStandardMaterial
        color={colorMap[preset]}
        emissive={colorMap[preset]}
        emissiveIntensity={emissiveIntensity}
        transparent
        opacity={preset === "rain" ? 0.55 : 0.9}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
