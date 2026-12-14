"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { SceneItem } from "@/types/lounge";

interface ScenicBackdropProps {
  activeScene: SceneItem | null;
  preloadScene: SceneItem | null;
}

const textureCache = new Map<string, THREE.Texture>();
const loader = new THREE.TextureLoader();

function loadSceneTexture(url: string): Promise<THREE.Texture> {
  const cached = textureCache.get(url);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve, reject) => {
    loader.setCrossOrigin("anonymous");
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.anisotropy = 8;
        tex.needsUpdate = true;
        textureCache.set(url, tex);
        resolve(tex);
      },
      undefined,
      (err) => reject(err)
    );
  });
}

export function ScenicBackdrop({ activeScene, preloadScene }: ScenicBackdropProps) {
  const [currentTex, setCurrentTex] = useState<THREE.Texture | null>(null);
  const [prevTex, setPrevTex] = useState<THREE.Texture | null>(null);
  const fadeProgress = useRef(1);
  const curvedMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const curvedPrevMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const domeMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  useEffect(() => {
    if (!preloadScene?.url) return;
    loadSceneTexture(preloadScene.url).catch(() => {});
  }, [preloadScene?.url]);

  useEffect(() => {
    if (!activeScene?.url) return;
    let cancelled = false;

    loadSceneTexture(activeScene.url)
      .then((tex) => {
        if (cancelled) return;
        setCurrentTex((old) => {
          if (old && old !== tex) {
            setPrevTex(old);
            fadeProgress.current = 0;
          }
          return tex;
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeScene?.url]);

  useEffect(() => {
    if (curvedMatRef.current) {
      curvedMatRef.current.map = currentTex;
      curvedMatRef.current.needsUpdate = true;
    }
    if (domeMatRef.current) {
      domeMatRef.current.map = currentTex;
      domeMatRef.current.needsUpdate = true;
    }
  }, [currentTex, activeScene?.mode]);

  useFrame((_, delta) => {
    if (fadeProgress.current < 1) {
      fadeProgress.current = Math.min(1, fadeProgress.current + delta * 1.7);
      if (curvedMatRef.current) {
        curvedMatRef.current.opacity = fadeProgress.current;
      }
      if (curvedPrevMatRef.current) {
        curvedPrevMatRef.current.opacity = 1 - fadeProgress.current;
      }
    }
  });

  // Cinema-grade curved panoramic screen geometry
  const { curvedGeometry, bezelArcGeo, ledArcGeo, pierPositions } = useMemo(() => {
    const radius = 16.6;
    const height = 9.6;
    const arc = Math.PI * 0.68;
    const geo = new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      80,
      1,
      true,
      Math.PI - arc / 2,
      arc
    );
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 1 - uv.getX(i));
    }
    uv.needsUpdate = true;

    const bezelArc = new THREE.TorusGeometry(radius - 0.04, 0.16, 14, 96, arc + 0.015);
    const ledArc = new THREE.TorusGeometry(radius - 0.16, 0.042, 12, 96, arc);

    // Architectural monolithic piers at left & right ends of the curved screen
    const halfArc = arc / 2;
    const piers: Array<{ x: number; z: number; rotY: number }> = [
      {
        x: Math.sin(Math.PI - halfArc) * radius,
        z: Math.cos(Math.PI - halfArc) * radius,
        rotY: -halfArc,
      },
      {
        x: Math.sin(Math.PI + halfArc) * radius,
        z: Math.cos(Math.PI + halfArc) * radius,
        rotY: halfArc,
      },
    ];

    return {
      curvedGeometry: geo,
      bezelArcGeo: bezelArc,
      ledArcGeo: ledArc,
      pierPositions: piers,
    };
  }, []);

  const is360 = activeScene?.mode === "sphere360";
  const arcSpan = Math.PI * 0.68;

  return (
    <group>
      {/* 360° Equirectangular Sky Dome */}
      <group rotation={[0, -Math.PI / 2, 0]} visible={is360}>
        <mesh>
          <sphereGeometry args={[52, 64, 40]} />
          <meshBasicMaterial
            ref={domeMatRef}
            map={currentTex}
            color="#ffffff"
            side={THREE.BackSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Architectural Curved Panoramic Cinema Stage */}
      <group position={[0, 5.05, 2.2]} visible={!is360}>
        {/* Primary high-definition curved screen */}
        <mesh geometry={curvedGeometry}>
          <meshBasicMaterial
            ref={curvedMatRef}
            map={currentTex}
            color={currentTex ? "#ffffff" : "#1e293b"}
            side={THREE.BackSide}
            transparent
            opacity={1}
            toneMapped={false}
          />
        </mesh>

        {/* Smooth crossfade previous scene */}
        {prevTex && fadeProgress.current < 1 && (
          <mesh geometry={curvedGeometry} scale={[0.996, 0.996, 0.996]}>
            <meshBasicMaterial
              ref={curvedPrevMatRef}
              map={prevTex}
              side={THREE.BackSide}
              transparent
              opacity={0}
              toneMapped={false}
            />
          </mesh>
        )}

        {/* Brushed dark-titanium architectural rear housing */}
        <mesh geometry={curvedGeometry} scale={[1.015, 1.03, 1.015]}>
          <meshStandardMaterial
            color="#0b1220"
            metalness={0.85}
            roughness={0.32}
            side={THREE.FrontSide}
          />
        </mesh>

        {/* Sculpted Brushed-Titanium Top & Bottom Canopy Bezels */}
        <mesh
          geometry={bezelArcGeo}
          position={[0, 4.86, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 - (arcSpan + 0.015) / 2]}
        >
          <meshStandardMaterial
            color="#1e293b"
            metalness={0.88}
            roughness={0.26}
            envMapIntensity={1.2}
          />
        </mesh>
        <mesh
          geometry={bezelArcGeo}
          position={[0, -4.86, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 - (arcSpan + 0.015) / 2]}
        >
          <meshStandardMaterial
            color="#1e293b"
            metalness={0.88}
            roughness={0.26}
            envMapIntensity={1.2}
          />
        </mesh>

        {/* Selective HDR Edge Accent Light Strips (threshold > 1.08 feeds crisp bloom) */}
        <mesh
          geometry={ledArcGeo}
          position={[0, 4.74, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 - arcSpan / 2]}
        >
          <meshStandardMaterial
            color="#0b1120"
            emissive="#38bdf8"
            emissiveIntensity={1.65}
            toneMapped={false}
          />
        </mesh>
        <mesh
          geometry={ledArcGeo}
          position={[0, -4.74, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 - arcSpan / 2]}
        >
          <meshStandardMaterial
            color="#0b1120"
            emissive="#fbbf24"
            emissiveIntensity={1.45}
            toneMapped={false}
          />
        </mesh>

        {/* Left & Right Architectural Monolithic Piers rising from water */}
        {pierPositions.map((pier, idx) => (
          <group
            key={idx}
            position={[pier.x, -0.3, pier.z]}
            rotation={[0, pier.rotY, 0]}
          >
            {/* Dark titanium vertical column */}
            <mesh castShadow>
              <boxGeometry args={[0.42, 10.6, 0.56]} />
              <meshStandardMaterial
                color="#0f172a"
                metalness={0.85}
                roughness={0.28}
                envMapIntensity={1.2}
              />
            </mesh>
            {/* Brushed champagne brass vertical trim inlay */}
            <mesh position={[0, 0, 0.29]}>
              <boxGeometry args={[0.07, 9.7, 0.04]} />
              <meshStandardMaterial
                color="#d4af37"
                metalness={0.92}
                roughness={0.22}
                envMapIntensity={1.35}
              />
            </mesh>
            {/* Warm vertical architectural sconce glow */}
            <mesh position={[0, -3.5, 0.31]}>
              <boxGeometry args={[0.14, 1.4, 0.03]} />
              <meshStandardMaterial
                color="#1c1917"
                emissive="#fbbf24"
                emissiveIntensity={1.85}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
