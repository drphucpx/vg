"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import type { SceneItem } from "@/types/lounge";

interface ScenicBackdropProps {
  activeScene: SceneItem | null;
  preloadScene: SceneItem | null;
  allScenes?: SceneItem[];
}

const textureCache = new Map<string, THREE.Texture>();
const inflightLoads = new Map<string, Promise<THREE.Texture>>();

/**
 * Bulletproof async image texture loader with deduplication, off-thread decode,
 * and max GPU anisotropy (up to 16x) for crisp, fast-loading panoramic images.
 */
function loadSceneTexture(
  url: string,
  maxAnisotropy: number
): Promise<THREE.Texture> {
  const cached = textureCache.get(url);
  if (cached) return Promise.resolve(cached);

  const existing = inflightLoads.get(url);
  if (existing) return existing;

  const promise = new Promise<THREE.Texture>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = async () => {
      try {
        if (typeof img.decode === "function") {
          await img.decode().catch(() => {});
        }
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.anisotropy = Math.min(16, Math.max(4, maxAnisotropy));
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        textureCache.set(url, tex);
        inflightLoads.delete(url);
        resolve(tex);
      } catch (err) {
        inflightLoads.delete(url);
        reject(err);
      }
    };
    img.onerror = (err) => {
      inflightLoads.delete(url);
      reject(err);
    };
    img.src = url;
  });

  inflightLoads.set(url, promise);
  return promise;
}

export function ScenicBackdrop({
  activeScene,
  preloadScene,
  allScenes,
}: ScenicBackdropProps) {
  const { gl } = useThree();
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  const [currentTex, setCurrentTex] = useState<THREE.Texture | null>(null);
  const [prevTex, setPrevTex] = useState<THREE.Texture | null>(null);
  const fadeProgress = useRef(1);

  const curvedMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const curvedPrevMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const cyl360MatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const cyl360PrevMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const domeMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  // Derive natural aspect ratio immediately from scene metadata (zero mid-load geometry jumps!)
  const texAspect = useMemo(() => {
    const img = currentTex?.image as { width?: number; height?: number } | undefined;
    const w = img?.width || activeScene?.width || 2560;
    const h = img?.height || activeScene?.height || 1180;
    return Math.max(1.6, Math.min(6.0, w / Math.max(1, h)));
  }, [currentTex, activeScene?.width, activeScene?.height]);

  // Preload upcoming synchronized scene texture (both 50KB preview + 4K master during 3-2-1 countdown)
  useEffect(() => {
    if (!preloadScene?.url) return;
    if (preloadScene.previewUrl && preloadScene.previewUrl !== preloadScene.url) {
      loadSceneTexture(preloadScene.previewUrl, maxAniso).catch(() => {});
    }
    loadSceneTexture(preloadScene.url, maxAniso).catch(() => {});
  }, [preloadScene?.url, preloadScene?.previewUrl, maxAniso]);

  // 2-Stage Progressive Loader:
  // 1) Instant ~45KB preview (<100ms) displays immediately so there is NEVER a blank screen
  // 2) Seamless background upgrade to crisp 4K master (~450KB)
  useEffect(() => {
    if (!activeScene?.url) return;
    let cancelled = false;
    let upgradedToFull = false;

    const applyTex = (tex: THREE.Texture, animateCrossfade: boolean) => {
      if (cancelled) return;
      setCurrentTex((old) => {
        if (animateCrossfade && old && old !== tex) {
          setPrevTex(old);
          fadeProgress.current = 0;
        }
        return tex;
      });
    };

    const cachedFull = textureCache.get(activeScene.url);
    if (cachedFull) {
      upgradedToFull = true;
      applyTex(cachedFull, true);
      return;
    }

    if (activeScene.previewUrl && activeScene.previewUrl !== activeScene.url) {
      loadSceneTexture(activeScene.previewUrl, maxAniso)
        .then((previewTex) => {
          if (!cancelled && !upgradedToFull) {
            applyTex(previewTex, true);
          }
        })
        .catch(() => {});
    }

    loadSceneTexture(activeScene.url, maxAniso)
      .then((fullTex) => {
        upgradedToFull = true;
        applyTex(fullTex, !activeScene.previewUrl);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeScene?.url, activeScene?.previewUrl, maxAniso]);

  // Idle background pre-warmer for instant 0ms scene switching
  useEffect(() => {
    if (!allScenes || allScenes.length <= 1) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      for (const s of allScenes) {
        if (cancelled) break;
        if (s.id === activeScene?.id) continue;
        const target = s.previewUrl || s.url;
        if (target && !textureCache.has(target)) {
          await loadSceneTexture(target, maxAniso).catch(() => {});
        }
      }
    }, 1000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [allScenes, activeScene?.id, maxAniso]);

  // Explicitly trigger Three.js material shader update when texture binds
  useEffect(() => {
    const mats = [curvedMatRef.current, cyl360MatRef.current, domeMatRef.current];
    for (const mat of mats) {
      if (mat) {
        mat.map = currentTex;
        mat.color.set(currentTex ? "#ffffff" : "#1e293b");
        mat.needsUpdate = true;
      }
    }
  }, [currentTex, activeScene?.mode]);

  useFrame((_, delta) => {
    if (fadeProgress.current < 1) {
      fadeProgress.current = Math.min(1, fadeProgress.current + delta * 1.9);
      if (curvedMatRef.current) curvedMatRef.current.opacity = fadeProgress.current;
      if (curvedPrevMatRef.current) curvedPrevMatRef.current.opacity = 1 - fadeProgress.current;
      if (cyl360MatRef.current) cyl360MatRef.current.opacity = fadeProgress.current;
      if (cyl360PrevMatRef.current) cyl360PrevMatRef.current.opacity = 1 - fadeProgress.current;
    } else {
      if (curvedMatRef.current) curvedMatRef.current.opacity = 1;
      if (cyl360MatRef.current) cyl360MatRef.current.opacity = 1;
    }
  });

  // 1. True-Aspect Curved Arc Cinema Screen (Anh1 ~2.17:1, Anh6 ~5.81:1)
  const { curvedGeometry, bezelArcGeo, ledArcGeo, pierPositions, curvedHeight, curvedArc } =
    useMemo(() => {
      const radius = 16.4;
      const isUltraWide = texAspect > 3.4;
      const height = isUltraWide ? 8.2 : 9.4;
      const desiredArcLen = height * texAspect;
      const arc = Math.min(Math.PI * 1.12, Math.max(Math.PI * 0.44, desiredArcLen / radius));

      const geo = new THREE.CylinderGeometry(
        radius,
        radius,
        height,
        96,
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

      const bezelArc = new THREE.TorusGeometry(radius - 0.04, 0.15, 14, 96, arc + 0.015);
      const ledArc = new THREE.TorusGeometry(radius - 0.16, 0.04, 12, 96, arc);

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
        curvedHeight: height,
        curvedArc: arc,
      };
    }, [texAspect]);

  // 2. Full 360° Seamless Cylindrical Panorama Ring (Expansive wide radius + tall sky view!)
  const { cyl360Geo, cyl360RimGeo, cyl360LedGeo, cyl360Height } = useMemo(() => {
    const radius = 19.5;
    const circumference = Math.PI * 2 * radius;
    const naturalH = circumference / Math.max(3.2, Math.min(5.0, texAspect));
    const height = Math.max(20.5, Math.min(27.5, naturalH));
    const geo = new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      112,
      1,
      true,
      0,
      Math.PI * 2
    );
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 1 - uv.getX(i));
    }
    uv.needsUpdate = true;

    const rim = new THREE.TorusGeometry(radius - 0.05, 0.16, 14, 112);
    const led = new THREE.TorusGeometry(radius - 0.18, 0.045, 12, 112);
    return { cyl360Geo: geo, cyl360RimGeo: rim, cyl360LedGeo: led, cyl360Height: height };
  }, [texAspect]);

  const mode = activeScene?.mode ?? "curved";
  const isSphere360 = mode === "sphere360";
  const isCylinder360 = mode === "cylinder360";
  const isCurved = mode === "curved";

  return (
    <group>
      {/* Mode A: 360° Spherical Equirectangular Sky Dome (seam at +Z behind viewer, center u=0.5 ahead at -Z) */}
      <group rotation={[0, Math.PI / 2, 0]} visible={isSphere360}>
        <mesh>
          <sphereGeometry args={[52, 64, 40]} />
          <meshBasicMaterial
            ref={domeMatRef}
            map={currentTex}
            color={currentTex ? "#ffffff" : "#1e293b"}
            side={THREE.BackSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Mode B: Full 360° Seamless Cylindrical Panoramic Ring (seam at +Z behind viewer, hero center u=0.5 straight ahead at -Z) */}
      <group
        position={[0, cyl360Height * 0.46, 2.4]}
        rotation={[0, 0, 0]}
        visible={isCylinder360}
      >
        <mesh geometry={cyl360Geo}>
          <meshBasicMaterial
            ref={cyl360MatRef}
            map={currentTex}
            color={currentTex ? "#ffffff" : "#1e293b"}
            side={THREE.BackSide}
            transparent
            opacity={1}
            toneMapped={false}
          />
        </mesh>

        {prevTex && fadeProgress.current < 1 && (
          <mesh geometry={cyl360Geo} scale={[0.996, 0.996, 0.996]}>
            <meshBasicMaterial
              ref={cyl360PrevMatRef}
              map={prevTex}
              side={THREE.BackSide}
              transparent
              opacity={0}
              toneMapped={false}
            />
          </mesh>
        )}

        <mesh geometry={cyl360Geo} scale={[1.012, 1.015, 1.012]}>
          <meshStandardMaterial
            color="#0b1220"
            metalness={0.82}
            roughness={0.35}
            side={THREE.FrontSide}
          />
        </mesh>

        <mesh
          geometry={cyl360RimGeo}
          position={[0, cyl360Height * 0.5 + 0.06, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <meshStandardMaterial
            color="#1e293b"
            metalness={0.88}
            roughness={0.26}
            envMapIntensity={1.2}
          />
        </mesh>

        <mesh
          geometry={cyl360LedGeo}
          position={[0, cyl360Height * 0.5 - 0.06, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <meshStandardMaterial
            color="#0b1120"
            emissive="#38bdf8"
            emissiveIntensity={1.55}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Mode C: Architectural True-Aspect Curved Arc Cinema Screen (Anh1, Anh6) */}
      <group position={[0, curvedHeight * 0.5 + 0.35, 2.2]} visible={isCurved}>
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

        <mesh geometry={curvedGeometry} scale={[1.015, 1.03, 1.015]}>
          <meshStandardMaterial
            color="#0b1220"
            metalness={0.85}
            roughness={0.32}
            side={THREE.FrontSide}
          />
        </mesh>

        <mesh
          geometry={bezelArcGeo}
          position={[0, curvedHeight * 0.5 + 0.06, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 - (curvedArc + 0.015) / 2]}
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
          position={[0, -curvedHeight * 0.5 - 0.06, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 - (curvedArc + 0.015) / 2]}
        >
          <meshStandardMaterial
            color="#1e293b"
            metalness={0.88}
            roughness={0.26}
            envMapIntensity={1.2}
          />
        </mesh>

        <mesh
          geometry={ledArcGeo}
          position={[0, curvedHeight * 0.5 - 0.06, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 - curvedArc / 2]}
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
          position={[0, -curvedHeight * 0.5 + 0.06, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2 - curvedArc / 2]}
        >
          <meshStandardMaterial
            color="#0b1120"
            emissive="#fbbf24"
            emissiveIntensity={1.45}
            toneMapped={false}
          />
        </mesh>

        {pierPositions.map((pier, idx) => (
          <group
            key={idx}
            position={[pier.x, -0.25, pier.z]}
            rotation={[0, pier.rotY, 0]}
          >
            <mesh castShadow>
              <boxGeometry args={[0.42, curvedHeight + 0.9, 0.56]} />
              <meshStandardMaterial
                color="#0f172a"
                metalness={0.85}
                roughness={0.28}
                envMapIntensity={1.2}
              />
            </mesh>
            <mesh position={[0, 0, 0.29]}>
              <boxGeometry args={[0.07, curvedHeight + 0.1, 0.04]} />
              <meshStandardMaterial
                color="#d4af37"
                metalness={0.92}
                roughness={0.22}
                envMapIntensity={1.35}
              />
            </mesh>
            <mesh position={[0, -curvedHeight * 0.35, 0.31]}>
              <boxGeometry args={[0.14, 1.35, 0.03]} />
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
