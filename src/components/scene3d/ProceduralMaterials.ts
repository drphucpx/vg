"use client";

import * as THREE from "three";

export interface ProceduralTexturePack {
  woodMap: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  marbleMap: THREE.CanvasTexture;
  marbleRoughness: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
}

let cachedPack: ProceduralTexturePack | null = null;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates high-craft procedural PBR textures (warm resort teak wood, dark gold-veined
 * architectural marble, tactile velvet fabric weave, and soft contact shadow) once per session.
 */
export function getProceduralTexturePack(): ProceduralTexturePack {
  if (cachedPack) return cachedPack;

  // 1. Warm Resort Teak Wood Planks (Diffuse + Roughness + Bump)
  const [wDiffC, wDiff] = makeCanvas(512, 512);
  const [wRoughC, wRough] = makeCanvas(512, 512);
  const [wBumpC, wBump] = makeCanvas(512, 512);

  const plankCount = 8;
  const plankH = 512 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    const toneShift = ((p * 37) % 21) - 10;
    const baseR = 98 + toneShift;
    const baseG = 66 + Math.round(toneShift * 0.7);
    const baseB = 45 + Math.round(toneShift * 0.5);

    wDiff.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    wDiff.fillRect(0, y0, 512, plankH);

    const roughVal = 118 + ((p * 29) % 36);
    wRough.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    wRough.fillRect(0, y0, 512, plankH);

    wBump.fillStyle = "rgb(145,145,145)";
    wBump.fillRect(0, y0, 512, plankH);

    // Subtle wood grain lines
    for (let g = 0; g < 18; g++) {
      const gy = y0 + (g / 18) * plankH;
      const alpha = 0.08 + ((g * 13 + p * 7) % 10) * 0.015;
      wDiff.strokeStyle =
        g % 2 === 0
          ? `rgba(42,24,12,${alpha})`
          : `rgba(155,112,76,${alpha * 0.8})`;
      wDiff.lineWidth = 1 + (g % 2);
      wDiff.beginPath();
      wDiff.moveTo(0, gy);
      wDiff.bezierCurveTo(
        170,
        gy + Math.sin(p + g) * 3.5,
        340,
        gy - Math.cos(p + g) * 3.5,
        512,
        gy
      );
      wDiff.stroke();

      wBump.strokeStyle = `rgba(110,110,110,${alpha * 1.4})`;
      wBump.lineWidth = 1;
      wBump.beginPath();
      wBump.moveTo(0, gy);
      wBump.lineTo(512, gy);
      wBump.stroke();
    }

    // Dark recessed plank seam + staggered vertical joint
    wDiff.fillStyle = "rgba(18,12,8,0.82)";
    wDiff.fillRect(0, y0, 512, 2.5);
    wRough.fillStyle = "rgb(235,235,235)";
    wRough.fillRect(0, y0, 512, 3);
    wBump.fillStyle = "rgb(35,35,35)";
    wBump.fillRect(0, y0, 512, 3);

    const jointX = ((p * 173 + 90) % 440) + 36;
    wDiff.fillRect(jointX, y0, 2, plankH);
    wBump.fillRect(jointX, y0, 2, plankH);
  }

  // 2. Dark Obsidian & Gold-Veined Architectural Marble Tile
  const [mDiffC, mDiff] = makeCanvas(512, 512);
  const [mRoughC, mRough] = makeCanvas(512, 512);

  const grad = mDiff.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, "#131d31");
  grad.addColorStop(0.5, "#192640");
  grad.addColorStop(1, "#0f1728");
  mDiff.fillStyle = grad;
  mDiff.fillRect(0, 0, 512, 512);

  mRough.fillStyle = "rgb(66,66,66)";
  mRough.fillRect(0, 0, 512, 512);

  // Subtle architectural veins
  for (let v = 0; v < 14; v++) {
    const startX = (v * 97) % 512;
    const startY = (v * 53) % 512;
    mDiff.strokeStyle =
      v % 3 === 0 ? "rgba(251,191,36,0.12)" : "rgba(148,163,184,0.11)";
    mDiff.lineWidth = v % 3 === 0 ? 1.4 : 2.2;
    mDiff.beginPath();
    mDiff.moveTo(startX, startY);
    mDiff.bezierCurveTo(
      (startX + 120) % 512,
      (startY + 60) % 512,
      (startX + 240) % 512,
      (startY + 180) % 512,
      (startX + 380) % 512,
      (startY + 260) % 512
    );
    mDiff.stroke();
  }

  // Tile grid grout lines (2x2 architectural slabs)
  mDiff.strokeStyle = "rgba(8,12,24,0.65)";
  mDiff.lineWidth = 3;
  mDiff.strokeRect(1.5, 1.5, 253, 253);
  mDiff.strokeRect(257.5, 1.5, 253, 253);
  mDiff.strokeRect(1.5, 257.5, 253, 253);
  mDiff.strokeRect(257.5, 257.5, 253, 253);

  mRough.strokeStyle = "rgb(195,195,195)";
  mRough.lineWidth = 4;
  mRough.strokeRect(0, 0, 256, 256);
  mRough.strokeRect(256, 0, 256, 256);
  mRough.strokeRect(0, 256, 256, 256);
  mRough.strokeRect(256, 256, 256, 256);

  // 3. Tactile Woven Fabric / Velvet Bump Map
  const [fBumpC, fBump] = makeCanvas(128, 128);
  fBump.fillStyle = "rgb(128,128,128)";
  fBump.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const checker = ((x + y) / 4) % 2 === 0;
      fBump.fillStyle = checker ? "rgb(156,156,156)" : "rgb(104,104,104)";
      fBump.fillRect(x, y, 2, 2);
    }
  }

  // 4. Soft Radial Contact Shadow Decal
  const [csC, cs] = makeCanvas(128, 128);
  const rad = cs.createRadialGradient(64, 64, 6, 64, 64, 60);
  rad.addColorStop(0, "rgba(2, 6, 18, 0.72)");
  rad.addColorStop(0.55, "rgba(2, 6, 18, 0.28)");
  rad.addColorStop(1, "rgba(2, 6, 18, 0.0)");
  cs.fillStyle = rad;
  cs.fillRect(0, 0, 128, 128);

  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  cachedPack = {
    woodMap: finalizeTexture(wDiffC, 4, 4, true),
    woodRoughness: finalizeTexture(wRoughC, 4, 4, false),
    woodBump: finalizeTexture(wBumpC, 4, 4, false),
    marbleMap: finalizeTexture(mDiffC, 5, 5, true),
    marbleRoughness: finalizeTexture(mRoughC, 5, 5, false),
    fabricBump: finalizeTexture(fBumpC, 6, 6, false),
    contactShadow,
  };

  return cachedPack;
}

/**
 * NaN-safe Animated Atmospheric Gradient Sky Dome GLSL Shader
 * Renders smooth zenith -> mid -> horizon gradient, glowing sun/moon disc + solar halo,
 * and subtle drifting cloud bands without needing external skyboxes.
 */
export const ATMOSPHERIC_SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const ATMOSPHERIC_SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir + vec3(1e-5));
    float h = clamp(dir.y, 0.0, 1.0);

    vec3 lowMix = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
    vec3 col = mix(lowMix, uTopColor, pow(max(0.0001, h), 0.58));

    // Soft drifting atmospheric cloud wisps
    if (dir.y > 0.02) {
      vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.15 + vec2(uTime * 0.012, uTime * 0.005);
      float c1 = noise2(cloudUv * 2.2);
      float c2 = noise2(cloudUv * 4.7 + vec2(3.1, 1.7));
      float cloud = smoothstep(0.54, 0.85, c1 * 0.65 + c2 * 0.35) * smoothstep(0.02, 0.25, dir.y) * smoothstep(0.82, 0.28, dir.y);
      col = mix(col, mix(uHorizonColor, uSunColor, 0.42), cloud * 0.34);
    }

    // Sun / Moon disc + soft atmospheric scattering halo (NaN-safe pow)
    vec3 sDir = normalize(uSunDir + vec3(1e-5));
    float sunDot = clamp(dot(dir, sDir), 0.0, 1.0);
    float halo = pow(max(0.0001, sunDot), 7.0) * 0.28;
    float disc = pow(max(0.0001, sunDot), 520.0) * 1.35;
    col += uSunColor * (halo + disc);

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * NaN-safe Animated Luxury Waterfront Shader
 * Dual-layer Gerstner-inspired ripples, Fresnel sky reflection, sun/moon glitter trail,
 * and glowing turquoise-blue caustic halo around the circular terrace perimeter.
 */
export const WATER_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const WATER_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyTint;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uDeckCenter;
  uniform float uDeckRadius;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec2 p = vWorldPos.xz;
    float distFromDeck = length(p - uDeckCenter.xz);

    // Multi-frequency organic wave normal perturbation
    float w1 = sin(p.x * 1.35 + uTime * 1.25) * cos(p.y * 1.15 - uTime * 0.95);
    float w2 = sin((p.x + p.y) * 2.4 - uTime * 1.65) * 0.5;
    float w3 = cos((p.x - p.y * 1.3) * 4.1 + uTime * 2.1) * 0.25;
    vec3 n = normalize(vec3((w1 + w2) * 0.055, 1.0, (w2 - w3) * 0.055));

    vec3 viewDir = normalize(cameraPosition - vWorldPos + vec3(1e-5));
    float ndv = clamp(dot(n, viewDir), 0.0, 1.0);
    float fresnel = pow(max(0.0001, 1.0 - ndv), 3.2);

    // Base water depth gradient
    float shoreFactor = 1.0 - smoothstep(uDeckRadius, uDeckRadius + 9.0, distFromDeck);
    vec3 baseCol = mix(uDeepColor, uShallowColor, shoreFactor * 0.65);

    // Sky Fresnel reflection
    vec3 col = mix(baseCol, uSkyTint, clamp(fresnel * 0.72, 0.0, 0.82));

    // Shimmering specular sun / moon glitter
    vec3 sDir = normalize(uSunDir + vec3(1e-5));
    vec3 halfVec = normalize(sDir + viewDir + vec3(1e-5));
    float spec = pow(max(0.0001, dot(n, halfVec)), 96.0);
    float wideSpec = pow(max(0.0001, dot(n, halfVec)), 14.0) * 0.16;
    col += uSunColor * (spec * 1.25 + wideSpec);

    // Soft glowing cove reflection & subtle ripple foam right around the terrace edge
    float edgeGlow = exp(-max(0.0, distFromDeck - uDeckRadius) * 0.55);
    float foamWave = smoothstep(0.35, 0.85, sin(distFromDeck * 4.5 - uTime * 2.2) * 0.5 + 0.5);
    col += vec3(0.22, 0.74, 0.98) * edgeGlow * (0.24 + foamWave * 0.16);

    // Soft radial fade into horizon fog
    float horizonFade = smoothstep(22.0, 56.0, distFromDeck);
    col = mix(col, uSkyTint * 0.85, horizonFade * 0.78);

    gl_FragColor = vec4(col, 1.0);
  }
`;
