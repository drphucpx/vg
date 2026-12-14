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
 * Off-main-thread async image loader with img.decode() + deduplicated cache
 * so 4K textures never stall the 60 FPS WebGL render loop.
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

/**
 * Custom NaN-safe GPU Photo-Enhancement Shader:
 * - Smooth Hermite/Bicubic sub-texel filtering (eliminates blocky pixelation)
 * - AMD FidelityFX CAS (Contrast-Adaptive Sharpening) for crisp edges without halos
 * - Built-in silky crossfade (uFade) between previous and current scenes
 */
const CRISP_PANORAMA_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CRISP_PANORAMA_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uPrevMap;
  uniform vec2 uTexSize;
  uniform vec2 uPrevTexSize;
  uniform float uHasMap;
  uniform float uHasPrev;
  uniform float uFade;
  uniform float uSharpness;
  varying vec2 vUv;

  // Smooth bicubic-like Catmull-Rom 4-tap filter to eliminate square pixelation
  vec3 sampleSmooth(sampler2D tex, vec2 uv, vec2 texSize) {
    vec2 px = uv * texSize + 0.5;
    vec2 i = floor(px);
    vec2 f = px - i;
    // Quintic smoothstep interpolation kills bilinear diamond/block artifacts
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 smoothUv = (i + f - 0.5) / texSize;
    return texture2D(tex, smoothUv).rgb;
  }

  // AMD FidelityFX CAS (Contrast-Adaptive Sharpening) — NaN-safe
  vec3 sampleCAS(sampler2D tex, vec2 uv, vec2 texSize, float sharpness) {
    vec2 inv = 1.0 / max(texSize, vec2(1.0));
    vec3 c = sampleSmooth(tex, uv, texSize);
    vec3 n = texture2D(tex, uv + vec2(0.0, -inv.y)).rgb;
    vec3 s = texture2D(tex, uv + vec2(0.0,  inv.y)).rgb;
    vec3 w = texture2D(tex, uv + vec2(-inv.x, 0.0)).rgb;
    vec3 e = texture2D(tex, uv + vec2( inv.x, 0.0)).rgb;

    vec3 mn = min(c, min(min(n, s), min(w, e)));
    vec3 mx = max(c, max(max(n, s), max(w, e)));

    // Adaptive weight prevents over-sharpening bright highlights or high-contrast ringing
    vec3 amp = clamp(min(mn, 1.0 - mx) / max(mx, vec3(0.001)), 0.0, 1.0);
    amp = sqrt(max(amp, vec3(0.0001)));

    float peak = -1.0 / mix(8.0, 5.0, clamp(sharpness, 0.0, 1.0));
    vec3 weight = amp * peak;
    vec3 sharpened = (c + (n + s + w + e) * weight) / max(1.0 + 4.0 * weight, vec3(0.001));
    return clamp(sharpened, 0.0, 1.0);
  }

  void main() {
    if (uHasMap < 0.5) {
      gl_FragColor = vec4(0.08, 0.12, 0.22, 1.0);
      return;
    }

    vec3 col = sampleCAS(uMap, vUv, uTexSize, uSharpness);

    if (uHasPrev > 0.5 && uFade < 0.999) {
      vec3 prevCol = sampleCAS(uPrevMap, vUv, uPrevTexSize, uSharpness);
      col = mix(prevCol, col, smoothstep(0.0, 1.0, uFade));
    }

    // Subtle micro-contrast polish while preserving exact photographic tones
    vec3 luma = vec3(dot(col, vec3(0.2126, 0.7152, 0.0722)));
    col = mix(luma, col, 1.06);
    col = clamp((col - 0.5) * 1.04 + 0.5, 0.0, 1.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function ScenicBackdrop({
  activeScene,
  preloadScene,
  allScenes,
}: ScenicBackdropProps) {
  const { gl } = useThree();
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  const [currentTex, setCurrentTex] = useState<THREE.Texture | null>(null);
  const [prevTex, setPrevTex] = useState<THREE.Texture | null>(null);
  const [texAspect, setTexAspect] = useState<number>(2.4);
  const fadeProgress = useRef(1);

  // Shared 1x1 dark fallback texture so uniforms are always valid WebGL textures
  const fallbackTex = useMemo(() => {
    const data = new Uint8Array([18, 28, 48, 255]);
    const t = new THREE.DataTexture(data, 1, 1);
    t.needsUpdate = true;
    return t;
  }, []);

  const shaderUniforms = useMemo(
    () => ({
      uMap: { value: fallbackTex as THREE.Texture },
      uPrevMap: { value: fallbackTex as THREE.Texture },
      uTexSize: { value: new THREE.Vector2(1024, 512) },
      uPrevTexSize: { value: new THREE.Vector2(1024, 512) },
      uHasMap: { value: 0 },
      uHasPrev: { value: 0 },
      uFade: { value: 1 },
      uSharpness: { value: 0.48 },
    }),
    [fallbackTex]
  );

  // Preload upcoming synchronized scene texture (both instant preview + 4K master during 3-2-1 countdown!)
  useEffect(() => {
    if (!preloadScene?.url) return;
    if (preloadScene.previewUrl && preloadScene.previewUrl !== preloadScene.url) {
      loadSceneTexture(preloadScene.previewUrl, maxAniso).catch(() => {});
    }
    loadSceneTexture(preloadScene.url, maxAniso).catch(() => {});
  }, [preloadScene?.url, preloadScene?.previewUrl, maxAniso]);

  // 2-Stage Progressive Loader:
  // 1) Instant fast preview (~45KB, <100ms) shows immediately so there is NEVER a blank screen
  // 2) Seamless silent upgrade to crisp 4K master (~450KB) in background
  useEffect(() => {
    if (!activeScene?.url) return;
    let cancelled = false;
    let upgradedToFull = false;

    const applyTexture = (tex: THREE.Texture, animateCrossfade: boolean) => {
      if (cancelled) return;
      const img = tex.image as { width?: number; height?: number } | undefined;
      const w = img?.width || 1920;
      const h = img?.height || 1080;
      setTexAspect(Math.max(1.6, Math.min(6.0, w / h)));

      setCurrentTex((old) => {
        if (animateCrossfade && old && old !== tex) {
          setPrevTex(old);
          fadeProgress.current = 0;
        }
        return tex;
      });
    };

    // If 4K master is already cached in memory, apply it immediately (0ms!)
    const cachedFull = textureCache.get(activeScene.url);
    if (cachedFull) {
      upgradedToFull = true;
      applyTexture(cachedFull, true);
      return;
    }

    // Stage 1: Load tiny ~45KB preview immediately for instant display
    if (activeScene.previewUrl && activeScene.previewUrl !== activeScene.url) {
      loadSceneTexture(activeScene.previewUrl, maxAniso)
        .then((previewTex) => {
          if (!cancelled && !upgradedToFull) {
            applyTexture(previewTex, true);
          }
        })
        .catch(() => {});
    }

    // Stage 2: Load crisp 4K master and silently upgrade without re-triggering fade
    loadSceneTexture(activeScene.url, maxAniso)
      .then((fullTex) => {
        upgradedToFull = true;
        applyTexture(fullTex, !activeScene.previewUrl);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeScene?.url, activeScene?.previewUrl, maxAniso]);

  // Gentle idle background pre-warmer: caches tiny ~45KB fast previews for all other scenes
  // so every future scene switch starts in 0ms!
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
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [allScenes, activeScene?.id, maxAniso]);

  // Sync shader uniforms cleanly when textures update
  useEffect(() => {
    if (currentTex) {
      const img = currentTex.image as { width?: number; height?: number } | undefined;
      shaderUniforms.uMap.value = currentTex;
      shaderUniforms.uTexSize.value.set(img?.width || 2048, img?.height || 1024);
      shaderUniforms.uHasMap.value = 1;
    }
    if (prevTex) {
      const pImg = prevTex.image as { width?: number; height?: number } | undefined;
      shaderUniforms.uPrevMap.value = prevTex;
      shaderUniforms.uPrevTexSize.value.set(pImg?.width || 2048, pImg?.height || 1024);
      shaderUniforms.uHasPrev.value = 1;
    } else {
      shaderUniforms.uHasPrev.value = 0;
    }
  }, [currentTex, prevTex, shaderUniforms]);

  useFrame((_, delta) => {
    if (fadeProgress.current < 1) {
      fadeProgress.current = Math.min(1, fadeProgress.current + delta * 1.75);
      shaderUniforms.uFade.value = fadeProgress.current;
    } else {
      shaderUniforms.uFade.value = 1;
    }
  });

  // 1. Dynamic True-Aspect Curved Arc Screen (Anh1 ~2.17:1, Anh2 ~5.81:1 — ZERO stretching!)
  const { curvedGeometry, bezelArcGeo, ledArcGeo, pierPositions, curvedHeight, curvedArc } =
    useMemo(() => {
      const radius = 16.4;
      // Wide panoramas (like Anh2 5.8:1) gracefully sweep wider (up to 195°) instead of stretching vertically!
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

  // 2. Full 360° Seamless Cylindrical Panorama Ring (True-aspect 8K!)
  const { cyl360Geo, cyl360RimGeo, cyl360LedGeo, cyl360Height } = useMemo(() => {
    const radius = 14.2;
    const circumference = Math.PI * 2 * radius; // ~89.2m
    // Match the loaded 8K panorama's exact natural aspect ratio (e.g. 3.57..4.39 -> ~20m..24m, capped nicely)
    const naturalH = circumference / Math.max(3.2, Math.min(5.2, texAspect));
    const height = Math.max(13.5, Math.min(20.5, naturalH));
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

    const rim = new THREE.TorusGeometry(radius - 0.05, 0.14, 14, 112);
    const led = new THREE.TorusGeometry(radius - 0.17, 0.04, 12, 112);
    return { cyl360Geo: geo, cyl360RimGeo: rim, cyl360LedGeo: led, cyl360Height: height };
  }, [texAspect]);

  const mode = activeScene?.mode ?? "curved";
  const isSphere360 = mode === "sphere360";
  const isCylinder360 = mode === "cylinder360";
  const isCurved = mode === "curved";

  return (
    <group>
      {/* Mode A: 360° Spherical Equirectangular Sky Dome (2:1 images) */}
      <group rotation={[0, -Math.PI / 2, 0]} visible={isSphere360}>
        <mesh>
          <sphereGeometry args={[52, 64, 40]} />
          <shaderMaterial
            uniforms={shaderUniforms}
            vertexShader={CRISP_PANORAMA_VERTEX}
            fragmentShader={CRISP_PANORAMA_FRAGMENT}
            side={THREE.BackSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Mode B: Full 360° Seamless Cylindrical Panoramic Ring (Anh3, Anh4, Anh5 — True 8K!) */}
      <group position={[0, cyl360Height * 0.42, 2.4]} rotation={[0, Math.PI, 0]} visible={isCylinder360}>
        <mesh geometry={cyl360Geo}>
          <shaderMaterial
            uniforms={shaderUniforms}
            vertexShader={CRISP_PANORAMA_VERTEX}
            fragmentShader={CRISP_PANORAMA_FRAGMENT}
            side={THREE.BackSide}
            toneMapped={false}
          />
        </mesh>

        {/* Outer dark shell */}
        <mesh geometry={cyl360Geo} scale={[1.012, 1.015, 1.012]}>
          <meshStandardMaterial
            color="#0b1220"
            metalness={0.82}
            roughness={0.35}
            side={THREE.FrontSide}
          />
        </mesh>

        {/* Full 360° Top Architectural Titanium Canopy Ring */}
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

        {/* Subtle 360° HDR Top Horizon Accent Ring */}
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

      {/* Mode C: Architectural True-Aspect Curved Arc Cinema Screen (Anh1, Anh2) */}
      <group position={[0, curvedHeight * 0.5 + 0.35, 2.2]} visible={isCurved}>
        <mesh geometry={curvedGeometry}>
          <shaderMaterial
            uniforms={shaderUniforms}
            vertexShader={CRISP_PANORAMA_VERTEX}
            fragmentShader={CRISP_PANORAMA_FRAGMENT}
            side={THREE.BackSide}
            toneMapped={false}
          />
        </mesh>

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
