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
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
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

  // Preload upcoming synchronized scene texture during 3-2-1 countdown
  useEffect(() => {
    if (!preloadScene?.url) return;
    loadSceneTexture(preloadScene.url).catch(() => {});
  }, [preloadScene?.url]);

  // Load active scene texture and trigger silky crossfade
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

  // Ensure Three.js recompiles material shader with USE_MAP whenever texture attaches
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
      fadeProgress.current = Math.min(1, fadeProgress.current + delta * 1.8);
      if (curvedMatRef.current) {
        curvedMatRef.current.opacity = fadeProgress.current;
      }
      if (curvedPrevMatRef.current) {
        curvedPrevMatRef.current.opacity = 1 - fadeProgress.current;
      }
    }
  });

  // Curved Panoramic Screen geometry (centered behind lounge, viewer looks toward -Z)
  const curvedGeometry = useMemo(() => {
    const radius = 16.5;
    const height = 9.4;
    const arc = Math.PI * 0.66;
    const geo = new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      72,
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
    return geo;
  }, []);

  const frameArcGeo = useMemo(() => {
    const radius = 16.4;
    const arc = Math.PI * 0.665;
    return new THREE.TorusGeometry(radius, 0.08, 12, 80, arc);
  }, []);

  const is360 = activeScene?.mode === "sphere360";

  return (
    <group>
      {/* 360° Equirectangular Sky Dome (kept mounted, toggled via visible for zero material churn) */}
      <group rotation={[0, -Math.PI / 2, 0]} visible={is360}>
        <mesh>
          <sphereGeometry args={[46, 48, 32]} />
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

      {/* Curved Panoramic Screen */}
      <group position={[0, 4.95, 2.2]} visible={!is360}>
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

        {/* Architectural dark backing shell */}
        <mesh geometry={curvedGeometry} scale={[1.012, 1.02, 1.012]}>
          <meshStandardMaterial
            color="#0b1120"
            metalness={0.8}
            roughness={0.35}
            side={THREE.FrontSide}
          />
        </mesh>

        {/* Glowing Top & Bottom Rim Frames */}
        <mesh
          geometry={frameArcGeo}
          position={[0, 4.74, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 - (Math.PI * 0.665) / 2]}
        >
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={1.2}
            toneMapped={false}
          />
        </mesh>
        <mesh
          geometry={frameArcGeo}
          position={[0, -4.74, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 - (Math.PI * 0.665) / 2]}
        >
          <meshStandardMaterial
            color="#818cf8"
            emissive="#818cf8"
            emissiveIntensity={1.1}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}
