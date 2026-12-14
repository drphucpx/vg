"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { LoungeAudioEngine } from "@/lib/audioPlayer";

interface AudioVisualizer3DProps {
  audioEngine: LoungeAudioEngine | null;
}

const BAR_COUNT = 28;

/**
 * Architectural Crystalline Audio Visualizer:
 * Sculpted dark-titanium & brass pedestal sockets along the scenic waterfront rim,
 * with glowing hexagonal crystal prism bars that dance smoothly to the WebAudio FFT.
 */
export function AudioVisualizer3D({ audioEngine }: AudioVisualizer3DProps) {
  const barRefs = useRef<Array<THREE.Mesh | null>>([]);
  const capRefs = useRef<Array<THREE.Mesh | null>>([]);
  const smoothed = useRef<Float32Array>(new Float32Array(BAR_COUNT).fill(0.12));

  const barConfigs = useMemo(() => {
    const items: Array<{ x: number; z: number; rotY: number; color: string }> = [];
    const radius = 6.96;
    const arcStart = -Math.PI * 0.36;
    const arcEnd = Math.PI * 0.36;

    for (let i = 0; i < BAR_COUNT; i++) {
      const ratio = i / (BAR_COUNT - 1);
      const angle = arcStart + ratio * (arcEnd - arcStart);
      const x = Math.sin(angle) * radius;
      const z = -Math.cos(angle) * radius + 2.4;
      // Rich resort gradient: Cyan -> Violet -> Champagne Gold
      const hue = 192 + ratio * 128;
      items.push({
        x,
        z,
        rotY: -angle,
        color: `hsl(${hue}, 92%, 64%)`,
      });
    }
    return items;
  }, []);

  useFrame((_, delta) => {
    const bins = audioEngine
      ? audioEngine.getFrequencyBins(BAR_COUNT)
      : null;

    const lerpSpeed = Math.min(1, delta * 12);
    for (let i = 0; i < BAR_COUNT; i++) {
      const target = 0.08 + (bins ? bins[i] ?? 0 : 0.08) * 1.25;
      smoothed.current[i] += (target - smoothed.current[i]) * lerpSpeed;
      const h = smoothed.current[i];

      const mesh = barRefs.current[i];
      if (mesh) {
        mesh.scale.y = h;
        mesh.position.y = 0.09 + h * 0.32;
      }

      const cap = capRefs.current[i];
      if (cap) {
        cap.position.y = 0.14 + h * 0.65;
      }
    }
  });

  return (
    <group>
      {barConfigs.map((cfg, idx) => (
        <group key={idx} position={[cfg.x, 0, cfg.z]} rotation={[0, cfg.rotY, 0]}>
          {/* Machined Titanium Pedestal Base */}
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.095, 0.115, 0.08, 6]} />
            <meshStandardMaterial
              color="#0f172a"
              metalness={0.88}
              roughness={0.25}
            />
          </mesh>
          {/* Glowing Hexagonal Crystal Bar */}
          <mesh
            ref={(el) => {
              barRefs.current[idx] = el;
            }}
            position={[0, 0.2, 0]}
          >
            <cylinderGeometry args={[0.06, 0.068, 0.64, 6]} />
            <meshStandardMaterial
              color="#0f172a"
              emissive={cfg.color}
              emissiveIntensity={1.6}
              transparent
              opacity={0.86}
              toneMapped={false}
            />
          </mesh>
          {/* Floating Peak Spark Diamond */}
          <mesh
            ref={(el) => {
              capRefs.current[idx] = el;
            }}
            position={[0, 0.35, 0]}
          >
            <octahedronGeometry args={[0.045, 0]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive={cfg.color}
              emissiveIntensity={2.3}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
