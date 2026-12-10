"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { LoungeAudioEngine } from "@/lib/audioPlayer";

interface AudioVisualizer3DProps {
  audioEngine: LoungeAudioEngine | null;
}

const BAR_COUNT = 28;

export function AudioVisualizer3D({ audioEngine }: AudioVisualizer3DProps) {
  const barRefs = useRef<Array<THREE.Mesh | null>>([]);
  const smoothed = useRef<Float32Array>(new Float32Array(BAR_COUNT).fill(0.1));

  const barConfigs = useMemo(() => {
    const items: Array<{ x: number; z: number; rotY: number; color: string }> = [];
    const radius = 6.95;
    const arcStart = -Math.PI * 0.38;
    const arcEnd = Math.PI * 0.38;

    for (let i = 0; i < BAR_COUNT; i++) {
      const ratio = i / (BAR_COUNT - 1);
      const angle = arcStart + ratio * (arcEnd - arcStart);
      const x = Math.sin(angle) * radius;
      const z = -Math.cos(angle) * radius + 2.4;
      const hue = 195 + ratio * 105; // Cyan -> Indigo -> Pink
      items.push({
        x,
        z,
        rotY: -angle,
        color: `hsl(${hue}, 90%, 66%)`,
      });
    }
    return items;
  }, []);

  useFrame((_, delta) => {
    const bins = audioEngine
      ? audioEngine.getFrequencyBins(BAR_COUNT)
      : new Array(BAR_COUNT).fill(0.08);

    const lerpSpeed = Math.min(1, delta * 12);
    for (let i = 0; i < BAR_COUNT; i++) {
      const target = 0.08 + (bins[i] ?? 0) * 1.15;
      smoothed.current[i] += (target - smoothed.current[i]) * lerpSpeed;
      const mesh = barRefs.current[i];
      if (mesh) {
        const h = smoothed.current[i];
        mesh.scale.y = h;
        mesh.position.y = 0.06 + h * 0.32;
      }
    }
  });

  return (
    <group>
      {barConfigs.map((cfg, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            barRefs.current[idx] = el;
          }}
          position={[cfg.x, 0.2, cfg.z]}
          rotation={[0, cfg.rotY, 0]}
        >
          <boxGeometry args={[0.14, 0.64, 0.06]} />
          <meshStandardMaterial
            color={cfg.color}
            emissive={cfg.color}
            emissiveIntensity={1.45}
            transparent
            opacity={0.82}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
