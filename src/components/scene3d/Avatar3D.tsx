"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import type { AvatarConfig, PlayerState } from "@/types/lounge";
import { getProceduralTexturePack } from "./ProceduralMaterials";

interface Avatar3DProps {
  player: PlayerState;
  isLocal: boolean;
  hideHtml?: boolean;
  onSelect?: (player: PlayerState) => void;
}

function MinionHair({
  style,
  color,
}: {
  style: AvatarConfig["hairStyle"];
  color: string;
}) {
  switch (style) {
    case "long":
      return (
        <group position={[0, 1.24, 0]}>
          {/* Parted cute bangs & long side hair */}
          <mesh position={[0, -0.02, -0.03]} castShadow>
            <sphereGeometry args={[0.315, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[-0.27, -0.26, -0.04]} rotation={[0, 0, 0.08]} castShadow>
            <capsuleGeometry args={[0.075, 0.36, 8, 12]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0.27, -0.26, -0.04]} rotation={[0, 0, -0.08]} castShadow>
            <capsuleGeometry args={[0.075, 0.36, 8, 12]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.28, -0.24]} castShadow>
            <boxGeometry args={[0.48, 0.46, 0.14]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        </group>
      );
    case "bob":
      return (
        <group position={[0, 1.21, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.33, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color={color} roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.08, -0.05]} castShadow>
            <cylinderGeometry args={[0.32, 0.34, 0.2, 22, 1, false, Math.PI * 0.35, Math.PI * 1.3]} />
            <meshStandardMaterial color={color} roughness={0.55} />
          </mesh>
        </group>
      );
    case "ponytail":
      return (
        <group position={[0, 1.25, 0]}>
          <mesh position={[0, -0.03, -0.02]} castShadow>
            <sphereGeometry args={[0.31, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          {/* Cute hair tie + bouncy top ponytail */}
          <mesh position={[0, 0.1, -0.08]}>
            <torusGeometry args={[0.06, 0.02, 10, 16]} />
            <meshStandardMaterial color="#f472b6" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.18, -0.18]} rotation={[0.65, 0, 0]} castShadow>
            <coneGeometry args={[0.1, 0.34, 14]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        </group>
      );
    case "spiky":
      return (
        <group position={[0, 1.24, 0]}>
          {[-0.14, -0.05, 0.05, 0.14, 0].map((x, idx) => (
            <mesh
              key={idx}
              position={[x, 0.07 + (idx === 4 ? 0.05 : 0), idx === 4 ? -0.06 : 0.02]}
              rotation={[idx === 4 ? -0.25 : 0.1, 0, -x * 2.2]}
              castShadow
            >
              <coneGeometry args={[0.045, 0.22, 8]} />
              <meshStandardMaterial color={color} roughness={0.5} />
            </mesh>
          ))}
        </group>
      );
    case "curly":
      return (
        <group position={[0, 1.26, 0]}>
          {[
            [0, 0.07, 0],
            [-0.15, 0.03, 0.02],
            [0.15, 0.03, 0.02],
            [-0.08, 0.06, -0.12],
            [0.08, 0.06, -0.12],
            [0, 0.1, -0.04],
          ].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} castShadow>
              <sphereGeometry args={[0.12, 14, 14]} />
              <meshStandardMaterial color={color} roughness={0.75} />
            </mesh>
          ))}
        </group>
      );
    case "bun":
      return (
        <group position={[0, 1.24, 0]}>
          <mesh position={[0, -0.03, 0]} castShadow>
            <sphereGeometry args={[0.31, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.4]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.16, -0.04]} castShadow>
            <sphereGeometry args={[0.13, 16, 16]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
        </group>
      );
    case "mohawk":
      return (
        <group position={[0, 1.26, 0]}>
          {[-0.14, -0.07, 0, 0.07, 0.14].map((z, i) => (
            <mesh key={i} position={[0, 0.07 - Math.abs(z) * 0.15, z]} castShadow>
              <capsuleGeometry args={[0.045, 0.14, 6, 10]} />
              <meshStandardMaterial color={color} roughness={0.55} />
            </mesh>
          ))}
        </group>
      );
    case "short":
    default:
      // Classic iconic Minion sprouting hairs sticking playfully out of the rounded head!
      return (
        <group position={[0, 1.25, 0]}>
          {[
            { pos: [0, 0.06, 0], rot: [0.1, 0, 0] },
            { pos: [-0.07, 0.05, 0.02], rot: [0.15, 0, 0.42] },
            { pos: [0.07, 0.05, 0.02], rot: [0.15, 0, -0.42] },
            { pos: [-0.04, 0.05, -0.05], rot: [-0.25, 0, 0.25] },
            { pos: [0.04, 0.05, -0.05], rot: [-0.25, 0, -0.25] },
          ].map((h, i) => (
            <mesh
              key={i}
              position={h.pos as [number, number, number]}
              rotation={h.rot as [number, number, number]}
              castShadow
            >
              <cylinderGeometry args={[0.009, 0.015, 0.17, 6]} />
              <meshStandardMaterial color={color} roughness={0.5} />
            </mesh>
          ))}
        </group>
      );
  }
}

function MinionEye({
  x,
  scale = 1,
  bodyColor,
  eyelidRef,
}: {
  x: number;
  scale?: number;
  bodyColor: string;
  eyelidRef: React.RefObject<THREE.Mesh | null>;
}) {
  return (
    <group position={[x, 0, 0]} scale={scale}>
      {/* Shiny machined chrome goggle frame (reflects Studio RoomEnvironment IBL) */}
      <mesh position={[0, 0, 0.04]} castShadow>
        <torusGeometry args={[0.115, 0.028, 18, 32]} />
        <meshStandardMaterial
          color="#e2e8f0"
          metalness={0.96}
          roughness={0.14}
          envMapIntensity={1.45}
        />
      </mesh>
      {/* Inner chrome goggle barrel */}
      <mesh position={[0, 0, 0.01]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.118, 0.118, 0.08, 24, 1, true]} />
        <meshStandardMaterial
          color="#cbd5e1"
          metalness={0.94}
          roughness={0.18}
          envMapIntensity={1.35}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Subtle reflective curved glass goggle lens */}
      <mesh position={[0, 0, 0.068]} scale={[1, 1, 0.25]}>
        <sphereGeometry args={[0.106, 20, 16]} />
        <meshPhysicalMaterial
          color="#e0f2fe"
          roughness={0.05}
          clearcoat={1.0}
          clearcoatRoughness={0.04}
          transparent
          opacity={0.14}
          depthWrite={false}
          envMapIntensity={1.6}
        />
      </mesh>
      {/* Glossy ceramic white eyeball */}
      <mesh position={[0, 0, 0.015]}>
        <sphereGeometry args={[0.095, 22, 22]} />
        <meshPhysicalMaterial
          color="#ffffff"
          roughness={0.1}
          clearcoat={0.9}
          clearcoatRoughness={0.06}
        />
      </mesh>
      {/* Warm brown iris */}
      <mesh position={[0, 0, 0.092]}>
        <sphereGeometry args={[0.044, 16, 16]} />
        <meshStandardMaterial color="#78350f" roughness={0.2} />
      </mesh>
      {/* Deep pupil */}
      <mesh position={[0, 0, 0.123]}>
        <sphereGeometry args={[0.024, 12, 12]} />
        <meshStandardMaterial color="#090d16" roughness={0.1} />
      </mesh>
      {/* Cute kawaii white specular sparkle */}
      <mesh position={[0.016, 0.018, 0.138]}>
        <sphereGeometry args={[0.01, 8, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {/* Cute blinking eyelid dome */}
      <mesh ref={eyelidRef} position={[0, 0.015, 0.022]} scale={[1.04, 0.15, 1.04]}>
        <sphereGeometry args={[0.098, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color={bodyColor} roughness={0.45} />
      </mesh>
    </group>
  );
}

export function Avatar3D({ player, isLocal, hideHtml, onSelect }: Avatar3DProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const bodyRef = useRef<THREE.Group | null>(null);
  const leftArmRef = useRef<THREE.Group | null>(null);
  const rightArmRef = useRef<THREE.Group | null>(null);
  const leftLegRef = useRef<THREE.Group | null>(null);
  const rightLegRef = useRef<THREE.Group | null>(null);
  const leftWingRef = useRef<THREE.Mesh | null>(null);
  const rightWingRef = useRef<THREE.Mesh | null>(null);
  const leftLidRef = useRef<THREE.Mesh | null>(null);
  const rightLidRef = useRef<THREE.Mesh | null>(null);

  const currentPos = useRef(new THREE.Vector3(...player.position));
  const targetPos = useRef(new THREE.Vector3(...player.targetPosition));
  const texPack = useMemo(() => getProceduralTexturePack(), []);

  // Give spiky / mohawk Minions the adorable iconic 1-eye cyclops look (like Stuart!)
  const isOneEye = useMemo(
    () =>
      player.avatar.hairStyle === "spiky" ||
      player.avatar.hairStyle === "mohawk",
    [player.avatar.hairStyle]
  );

  // Unique blink phase per character so everyone blinks naturally at different times
  const blinkSeed = useMemo(() => {
    let h = 0;
    for (let i = 0; i < player.email.length; i++) {
      h = (h * 31 + player.email.charCodeAt(i)) % 997;
    }
    return (h % 100) * 0.07;
  }, [player.email]);

  useEffect(() => {
    targetPos.current.set(...player.targetPosition);
  }, [player.targetPosition]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (!groupRef.current) return;

    // Smooth real-time position interpolation (<100ms sync)
    const dist = currentPos.current.distanceTo(targetPos.current);
    const isMoving = dist > 0.06;

    if (isMoving) {
      const step = Math.min(1, delta * (isLocal ? 6.5 : 4.5));
      currentPos.current.lerp(targetPos.current, step);
      const dx = targetPos.current.x - currentPos.current.x;
      const dz = targetPos.current.z - currentPos.current.z;
      if (Math.hypot(dx, dz) > 0.02) {
        const desiredRot = Math.atan2(dx, dz);
        let diff = desiredRot - groupRef.current.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        groupRef.current.rotation.y += diff * Math.min(1, delta * 9);
      }
    } else {
      let diff = player.rotationY - groupRef.current.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      groupRef.current.rotation.y += diff * Math.min(1, delta * 7);
    }

    groupRef.current.position.copy(currentPos.current);

    // Cute periodic Minion eye blink
    const blinkCycle = (t + blinkSeed) % 3.8;
    const lidScaleY =
      blinkCycle > 3.62 ? 1.05 : 0.16;
    if (leftLidRef.current) leftLidRef.current.scale.y = lidScaleY;
    if (rightLidRef.current) rightLidRef.current.scale.y = lidScaleY;

    // Minion Animation State Machine
    const effectiveAnim = isMoving ? "walk" : player.animState;
    const lerp = (curr: number, to: number, speed = 10) =>
      curr + (to - curr) * Math.min(1, delta * speed);

    if (bodyRef.current) {
      if (effectiveAnim === "sit") {
        bodyRef.current.position.y = lerp(bodyRef.current.position.y, -0.14);
        bodyRef.current.rotation.z = lerp(bodyRef.current.rotation.z, 0);
        bodyRef.current.scale.set(1, 1, 1);
      } else if (effectiveAnim === "dance") {
        // Joyful Minion banana bounce!
        const hop = Math.abs(Math.sin(t * 7.5));
        bodyRef.current.position.y = hop * 0.18;
        bodyRef.current.rotation.z = Math.sin(t * 7.5) * 0.14;
        bodyRef.current.scale.set(1 + (1 - hop) * 0.06, 0.96 + hop * 0.08, 1 + (1 - hop) * 0.06);
      } else if (effectiveAnim === "walk") {
        // Adorable Minion waddle!
        bodyRef.current.position.y = Math.abs(Math.sin(t * 10.5)) * 0.07;
        bodyRef.current.rotation.z = Math.sin(t * 10.5) * 0.09;
        bodyRef.current.scale.set(1, 1, 1);
      } else if (effectiveAnim === "wave") {
        bodyRef.current.position.y = Math.sin(t * 4.5) * 0.03;
        bodyRef.current.rotation.z = lerp(bodyRef.current.rotation.z, 0.08);
        bodyRef.current.scale.set(1, 1, 1);
      } else {
        // Cute soft squash-and-stretch breathing
        const breathe = Math.sin(t * 2.5 + blinkSeed);
        bodyRef.current.position.y = breathe * 0.02;
        bodyRef.current.rotation.z = Math.sin(t * 1.1 + blinkSeed) * 0.03;
        bodyRef.current.scale.set(1 - breathe * 0.015, 1 + breathe * 0.018, 1 - breathe * 0.015);
      }
    }

    if (leftArmRef.current && rightArmRef.current) {
      if (effectiveAnim === "walk") {
        leftArmRef.current.rotation.x = Math.sin(t * 10.5) * 0.7;
        rightArmRef.current.rotation.x = -Math.sin(t * 10.5) * 0.7;
        leftArmRef.current.rotation.z = lerp(leftArmRef.current.rotation.z, 0.28);
        rightArmRef.current.rotation.z = lerp(rightArmRef.current.rotation.z, -0.28);
      } else if (effectiveAnim === "wave") {
        leftArmRef.current.rotation.x = lerp(leftArmRef.current.rotation.x, 0);
        leftArmRef.current.rotation.z = lerp(leftArmRef.current.rotation.z, 0.25);
        rightArmRef.current.rotation.x = lerp(rightArmRef.current.rotation.x, -0.25);
        rightArmRef.current.rotation.z = -2.45 + Math.sin(t * 12) * 0.45;
      } else if (effectiveAnim === "dance") {
        leftArmRef.current.rotation.z = 2.35 + Math.sin(t * 7.5) * 0.4;
        rightArmRef.current.rotation.z = -2.35 - Math.sin(t * 7.5) * 0.4;
        leftArmRef.current.rotation.x = Math.cos(t * 7.5) * 0.3;
        rightArmRef.current.rotation.x = -Math.cos(t * 7.5) * 0.3;
      } else if (effectiveAnim === "sit") {
        leftArmRef.current.rotation.x = lerp(leftArmRef.current.rotation.x, -0.5);
        rightArmRef.current.rotation.x = lerp(rightArmRef.current.rotation.x, -0.5);
        leftArmRef.current.rotation.z = lerp(leftArmRef.current.rotation.z, 0.22);
        rightArmRef.current.rotation.z = lerp(rightArmRef.current.rotation.z, -0.22);
      } else {
        leftArmRef.current.rotation.x = lerp(leftArmRef.current.rotation.x, 0);
        rightArmRef.current.rotation.x = lerp(rightArmRef.current.rotation.x, 0);
        leftArmRef.current.rotation.z = lerp(leftArmRef.current.rotation.z, 0.24 + Math.sin(t * 2.4) * 0.04);
        rightArmRef.current.rotation.z = lerp(rightArmRef.current.rotation.z, -0.24 - Math.sin(t * 2.4) * 0.04);
      }
    }

    if (leftLegRef.current && rightLegRef.current) {
      if (effectiveAnim === "walk") {
        leftLegRef.current.rotation.x = -Math.sin(t * 10.5) * 0.72;
        rightLegRef.current.rotation.x = Math.sin(t * 10.5) * 0.72;
      } else if (effectiveAnim === "sit") {
        leftLegRef.current.rotation.x = lerp(leftLegRef.current.rotation.x, -1.35);
        rightLegRef.current.rotation.x = lerp(rightLegRef.current.rotation.x, -1.35);
      } else {
        leftLegRef.current.rotation.x = lerp(leftLegRef.current.rotation.x, 0);
        rightLegRef.current.rotation.x = lerp(rightLegRef.current.rotation.x, 0);
      }
    }

    if (leftWingRef.current && rightWingRef.current) {
      const flap = Math.sin(t * 4.2) * 0.28;
      leftWingRef.current.rotation.y = 0.35 + flap;
      rightWingRef.current.rotation.y = -0.35 - flap;
    }
  });

  const av = player.avatar;
  const hasAcc = (acc: AvatarConfig["accessories"][number]) =>
    av.accessories.includes(acc);

  const showBubble =
    player.speechBubble && Date.now() - player.speechBubble.timestamp < 7500;

  return (
    <group
      ref={groupRef}
      position={player.position}
      rotation={[0, player.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.(player);
      }}
      onPointerOver={() => {
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    >
      {/* Soft radial contact shadow grounding the Minion on the deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.024, 0]}>
        <planeGeometry args={[1.05, 1.05]} />
        <meshBasicMaterial
          map={texPack.contactShadow}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* Glowing presence halo on lounge deck */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]}>
        <ringGeometry args={[0.34, 0.42, 32]} />
        <meshStandardMaterial
          color="#0b1120"
          emissive={isLocal ? "#38bdf8" : "#facc15"}
          emissiveIntensity={1.6}
          transparent
          opacity={0.82}
          toneMapped={false}
        />
      </mesh>

      <group ref={bodyRef}>
        {/* CUTE STUBBY MINION LEGS & GLOSSY VULCANIZED BLACK BOOTS */}
        <group ref={leftLegRef} position={[-0.125, 0.3, 0]}>
          <mesh position={[0, -0.1, 0]} castShadow>
            <capsuleGeometry args={[0.072, 0.12, 8, 12]} />
            <meshPhysicalMaterial
              color={av.pantsColor}
              bumpMap={texPack.fabricBump}
              bumpScale={0.01}
              roughness={0.82}
              sheen={0.75}
            />
          </mesh>
          <mesh position={[0, -0.22, 0.045]} castShadow>
            <capsuleGeometry args={[0.075, 0.1, 8, 12]} />
            <meshPhysicalMaterial
              color="#0f172a"
              roughness={0.26}
              clearcoat={0.65}
              clearcoatRoughness={0.22}
            />
          </mesh>
        </group>

        <group ref={rightLegRef} position={[0.125, 0.3, 0]}>
          <mesh position={[0, -0.1, 0]} castShadow>
            <capsuleGeometry args={[0.072, 0.12, 8, 12]} />
            <meshPhysicalMaterial
              color={av.pantsColor}
              bumpMap={texPack.fabricBump}
              bumpScale={0.01}
              roughness={0.82}
              sheen={0.75}
            />
          </mesh>
          <mesh position={[0, -0.22, 0.045]} castShadow>
            <capsuleGeometry args={[0.075, 0.1, 8, 12]} />
            <meshPhysicalMaterial
              color="#0f172a"
              roughness={0.26}
              clearcoat={0.65}
              clearcoatRoughness={0.22}
            />
          </mesh>
        </group>

        {/* ICONIC CHUBBY PILL / CAPSULE MINION BODY (Pixar Satin-Clearcoat PBR) */}
        <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[0.31, 0.44, 20, 32]} />
          <meshPhysicalMaterial
            color={av.skinColor}
            roughness={0.36}
            clearcoat={0.28}
            clearcoatRoughness={0.32}
            sheen={0.25}
            sheenRoughness={0.6}
            sheenColor="#fffbeb"
          />
        </mesh>

        {/* MINION OUTFIT LAYER (Woven Fabric Sheen + Brushed Brass Buttons) */}
        <group>
          {/* Lower Denim/Outfit wrap around bottom of capsule */}
          <mesh position={[0, 0.47, 0]} castShadow>
            <cylinderGeometry args={[0.322, 0.285, 0.3, 28]} />
            <meshPhysicalMaterial
              color={av.shirtColor}
              bumpMap={texPack.fabricBump}
              bumpScale={0.012}
              roughness={0.85}
              sheen={0.85}
              sheenRoughness={0.45}
            />
          </mesh>
          <mesh position={[0, 0.34, 0]} castShadow>
            <sphereGeometry args={[0.285, 24, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5]} />
            <meshPhysicalMaterial
              color={av.shirtColor}
              bumpMap={texPack.fabricBump}
              bumpScale={0.012}
              roughness={0.85}
              sheen={0.85}
              sheenRoughness={0.45}
            />
          </mesh>

          {/* Iconic Minion Overalls Bib, Straps & Pocket (for casual / jacket / hoodie) */}
          {(av.outfit === "casual" || av.outfit === "jacket" || av.outfit === "hoodie") && (
            <group>
              {/* Front Overalls Bib */}
              <mesh position={[0, 0.65, 0.26]} castShadow>
                <boxGeometry args={[0.28, 0.18, 0.12]} />
                <meshPhysicalMaterial
                  color={av.shirtColor}
                  bumpMap={texPack.fabricBump}
                  bumpScale={0.012}
                  roughness={0.85}
                  sheen={0.85}
                />
              </mesh>
              {/* Cute Front Pocket */}
              <mesh position={[0, 0.61, 0.325]}>
                <boxGeometry args={[0.15, 0.11, 0.025]} />
                <meshPhysicalMaterial color={av.pantsColor} roughness={0.82} sheen={0.75} />
              </mesh>
              {/* Pocket G-emblem circle */}
              <mesh position={[0, 0.615, 0.342]}>
                <circleGeometry args={[0.032, 16]} />
                <meshStandardMaterial color="#0f172a" roughness={0.4} />
              </mesh>
              {/* Overalls Shoulder Straps */}
              <mesh position={[-0.17, 0.72, 0.18]} rotation={[0.45, 0, 0.32]}>
                <boxGeometry args={[0.06, 0.24, 0.04]} />
                <meshPhysicalMaterial color={av.shirtColor} roughness={0.85} sheen={0.85} />
              </mesh>
              <mesh position={[0.17, 0.72, 0.18]} rotation={[0.45, 0, -0.32]}>
                <boxGeometry args={[0.06, 0.24, 0.04]} />
                <meshPhysicalMaterial color={av.shirtColor} roughness={0.85} sheen={0.85} />
              </mesh>
              {/* Shiny Brushed-Brass Overalls Buttons */}
              <mesh position={[-0.11, 0.72, 0.32]}>
                <sphereGeometry args={[0.022, 12, 12]} />
                <meshStandardMaterial
                  color="#d4af37"
                  metalness={0.94}
                  roughness={0.18}
                  envMapIntensity={1.4}
                />
              </mesh>
              <mesh position={[0.11, 0.72, 0.32]}>
                <sphereGeometry args={[0.022, 12, 12]} />
                <meshStandardMaterial
                  color="#d4af37"
                  metalness={0.94}
                  roughness={0.18}
                  envMapIntensity={1.4}
                />
              </mesh>
            </group>
          )}

          {/* Jacket Flaps */}
          {av.outfit === "jacket" && (
            <group>
              <mesh position={[-0.24, 0.59, 0.15]} castShadow>
                <boxGeometry args={[0.14, 0.32, 0.16]} />
                <meshStandardMaterial color="#0f172a" roughness={0.45} />
              </mesh>
              <mesh position={[0.24, 0.59, 0.15]} castShadow>
                <boxGeometry args={[0.14, 0.32, 0.16]} />
                <meshStandardMaterial color="#0f172a" roughness={0.45} />
              </mesh>
            </group>
          )}

          {/* Dapper Minion Suit & Red Tie */}
          {av.outfit === "suit" && (
            <group>
              <mesh position={[0, 0.62, 0]} castShadow>
                <cylinderGeometry args={[0.324, 0.322, 0.22, 24]} />
                <meshStandardMaterial color={av.shirtColor} roughness={0.45} />
              </mesh>
              <mesh position={[0, 0.63, 0.315]}>
                <boxGeometry args={[0.16, 0.22, 0.03]} />
                <meshStandardMaterial color="#ffffff" roughness={0.35} />
              </mesh>
              <mesh position={[0, 0.61, 0.335]}>
                <boxGeometry args={[0.055, 0.19, 0.025]} />
                <meshStandardMaterial color="#ef4444" roughness={0.4} />
              </mesh>
            </group>
          )}

          {/* Cozy Minion Hoodie */}
          {av.outfit === "hoodie" && (
            <mesh position={[0, 0.76, -0.24]} castShadow>
              <sphereGeometry args={[0.17, 14, 14]} />
              <meshStandardMaterial color={av.shirtColor} roughness={0.7} />
            </mesh>
          )}

          {/* Cute Flared Minion Dress / Skirt */}
          {(av.outfit === "dress" || av.outfit === "kimono") && (
            <group>
              <mesh position={[0, 0.42, 0]} castShadow>
                <coneGeometry args={[0.42, 0.42, 24]} />
                <meshStandardMaterial color={av.shirtColor} roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.61, 0]} castShadow>
                <cylinderGeometry args={[0.324, 0.325, 0.16, 24]} />
                <meshStandardMaterial color={av.shirtColor} roughness={0.5} />
              </mesh>
            </group>
          )}

          {/* Kimono Golden Obi Sash */}
          {av.outfit === "kimono" && (
            <mesh position={[0, 0.56, 0]}>
              <cylinderGeometry args={[0.34, 0.345, 0.11, 24]} />
              <meshStandardMaterial color="#fbbf24" roughness={0.35} />
            </mesh>
          )}

          {/* Accessory: Cute Mini Backpack */}
          {hasAcc("backpack") && (
            <mesh position={[0, 0.62, -0.33]} castShadow>
              <boxGeometry args={[0.3, 0.34, 0.16]} />
              <meshStandardMaterial color="#f97316" roughness={0.45} />
            </mesh>
          )}

          {/* Accessory: Flapping Luminous Angel Wings */}
          {hasAcc("angel_wings") && (
            <group position={[0, 0.76, -0.29]}>
              <mesh ref={leftWingRef} position={[-0.36, 0.05, -0.04]}>
                <boxGeometry args={[0.54, 0.34, 0.04]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#bae6fd"
                  emissiveIntensity={1.2}
                  transparent
                  opacity={0.86}
                  toneMapped={false}
                />
              </mesh>
              <mesh ref={rightWingRef} position={[0.36, 0.05, -0.04]}>
                <boxGeometry args={[0.54, 0.34, 0.04]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#bae6fd"
                  emissiveIntensity={1.2}
                  transparent
                  opacity={0.86}
                  toneMapped={false}
                />
              </mesh>
            </group>
          )}
        </group>

        {/* CUTE STUBBY MINION ARMS WITH ICONIC BLACK GLOVES */}
        <group ref={leftArmRef} position={[-0.33, 0.72, 0]}>
          <mesh position={[0, -0.13, 0]} castShadow>
            <capsuleGeometry args={[0.052, 0.18, 8, 12]} />
            <meshStandardMaterial color={av.skinColor} roughness={0.45} />
          </mesh>
          {/* Black Minion Glove Cuff & Mitten Hand */}
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.064, 0.058, 0.06, 12]} />
            <meshStandardMaterial color="#111827" roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.29, 0.015]} castShadow>
            <sphereGeometry args={[0.072, 14, 14]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} />
          </mesh>
        </group>

        <group ref={rightArmRef} position={[0.33, 0.72, 0]}>
          <mesh position={[0, -0.13, 0]} castShadow>
            <capsuleGeometry args={[0.052, 0.18, 8, 12]} />
            <meshStandardMaterial color={av.skinColor} roughness={0.45} />
          </mesh>
          <mesh position={[0, -0.24, 0]}>
            <cylinderGeometry args={[0.064, 0.058, 0.06, 12]} />
            <meshStandardMaterial color="#111827" roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.29, 0.015]} castShadow>
            <sphereGeometry args={[0.072, 14, 14]} />
            <meshStandardMaterial color="#0f172a" roughness={0.3} />
          </mesh>
        </group>

        {/* ICONIC MINION FACE: GOGGLE STRAP, BIG EXPRESSIVE EYES, HAPPY SMILE */}
        <group position={[0, 0.96, 0]}>
          {/* Black Goggle Strap Wrapping Around Head */}
          <mesh>
            <cylinderGeometry args={[0.318, 0.318, 0.085, 28]} />
            <meshStandardMaterial color="#111827" roughness={0.55} />
          </mesh>

          {/* Goggles + Eyes (1 Giant Cute Eye or 2 Adorable Big Eyes) */}
          <group position={[0, 0, 0.25]}>
            {isOneEye ? (
              <MinionEye x={0} scale={1.25} bodyColor={av.skinColor} eyelidRef={leftLidRef} />
            ) : (
              <>
                <MinionEye x={-0.115} scale={0.96} bodyColor={av.skinColor} eyelidRef={leftLidRef} />
                <MinionEye x={0.115} scale={0.96} bodyColor={av.skinColor} eyelidRef={rightLidRef} />
              </>
            )}
          </group>

          {/* Cute Rosy Blush Cheeks */}
          <mesh position={[-0.18, -0.11, 0.25]}>
            <sphereGeometry args={[0.036, 10, 10]} />
            <meshStandardMaterial color="#fb7185" transparent opacity={0.45} />
          </mesh>
          <mesh position={[0.18, -0.11, 0.25]}>
            <sphereGeometry args={[0.036, 10, 10]} />
            <meshStandardMaterial color="#fb7185" transparent opacity={0.45} />
          </mesh>

          {/* Adorable Happy Minion Smile */}
          <mesh position={[0, -0.145, 0.285]} rotation={[0.1, 0, Math.PI]}>
            <torusGeometry args={[0.072, 0.016, 10, 20, Math.PI]} />
            <meshStandardMaterial color="#3b1d12" roughness={0.4} />
          </mesh>

          {/* Accessory: Cool Sunglasses perched over goggles */}
          {hasAcc("sunglasses") && (
            <group position={[0, 0.01, 0.37]}>
              <mesh position={[-0.11, 0, 0]}>
                <boxGeometry args={[0.16, 0.095, 0.03]} />
                <meshStandardMaterial color="#020617" metalness={0.9} roughness={0.12} />
              </mesh>
              <mesh position={[0.11, 0, 0]}>
                <boxGeometry args={[0.16, 0.095, 0.03]} />
                <meshStandardMaterial color="#020617" metalness={0.9} roughness={0.12} />
              </mesh>
              <mesh>
                <boxGeometry args={[0.08, 0.022, 0.025]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.2} />
              </mesh>
            </group>
          )}

          {/* Accessory: Studio Headphones hugging Minion head */}
          {hasAcc("headphones") && (
            <group position={[0, 0.05, 0]}>
              <mesh>
                <torusGeometry args={[0.34, 0.03, 10, 30, Math.PI]} />
                <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.25} />
              </mesh>
              <mesh position={[-0.34, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.085, 0.085, 0.07, 16]} />
                <meshStandardMaterial
                  color="#38bdf8"
                  emissive="#38bdf8"
                  emissiveIntensity={1.25}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[0.34, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.085, 0.085, 0.07, 16]} />
                <meshStandardMaterial
                  color="#38bdf8"
                  emissive="#38bdf8"
                  emissiveIntensity={1.25}
                  toneMapped={false}
                />
              </mesh>
            </group>
          )}
        </group>

        {/* HAIR ON TOP OF MINION CAPSULE HEAD */}
        <MinionHair style={av.hairStyle} color={av.hairColor} />

        {/* Accessory: Cute Baseball Cap */}
        {hasAcc("cap") && (
          <group position={[0, 1.18, 0.02]}>
            <mesh castShadow>
              <sphereGeometry args={[0.315, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
              <meshStandardMaterial color="#0ea5e9" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.03, 0.27]} rotation={[0.14, 0, 0]}>
              <boxGeometry args={[0.36, 0.035, 0.24]} />
              <meshStandardMaterial color="#0284c7" roughness={0.5} />
            </mesh>
          </group>
        )}

        {/* Accessory: King Bob's Golden Crown */}
        {hasAcc("crown") && (
          <group position={[0, 1.35, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.16, 0.125, 0.14, 6]} />
              <meshStandardMaterial
                color="#facc15"
                emissive="#f59e0b"
                emissiveIntensity={0.85}
                metalness={0.9}
                roughness={0.18}
                toneMapped={false}
              />
            </mesh>
            {/* Ruby gem on crown */}
            <mesh position={[0, 0.01, 0.135]}>
              <sphereGeometry args={[0.03, 10, 10]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.2} />
            </mesh>
          </group>
        )}

        {/* Floating Nameplate & Speech Bubble */}
        <Html
          position={[0, 1.78, 0]}
          center
          distanceFactor={11}
          zIndexRange={[10, 0]}
          wrapperClass="pointer-events-none"
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`flex flex-col items-center gap-1.5 select-none whitespace-nowrap transition-opacity duration-150 ${
              hideHtml ? "invisible opacity-0" : "visible opacity-100"
            }`}
          >
            {showBubble && player.speechBubble && (
              <div className="max-w-[210px] whitespace-normal rounded-2xl border border-white/25 bg-slate-950/85 px-3 py-1.5 text-center text-[11px] font-medium text-white shadow-xl backdrop-blur-md">
                {player.speechBubble.text}
              </div>
            )}
            <div
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-lg backdrop-blur-md ${
                isLocal
                  ? "border-sky-400/50 bg-sky-950/80 text-sky-100"
                  : "border-white/20 bg-slate-900/75 text-white/95"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: av.shirtColor }}
              />
              <span>{player.displayName}</span>
              {isLocal && (
                <span className="rounded bg-sky-500/30 px-1 text-[9px] text-sky-200">
                  Bạn
                </span>
              )}
            </div>
          </div>
        </Html>
      </group>
    </group>
  );
}
