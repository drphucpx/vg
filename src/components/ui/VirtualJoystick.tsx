"use client";

import React, { useRef, useState } from "react";

interface VirtualJoystickProps {
  vectorRef: React.MutableRefObject<{ x: number; y: number }>;
}

export function VirtualJoystick({ vectorRef }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointer = useRef<number | null>(null);
  const maxRadius = 34;

  const updateFromClient = (clientX: number, clientY: number) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    vectorRef.current = { x: dx / maxRadius, y: dy / maxRadius };
  };

  const reset = () => {
    activePointer.current = null;
    setKnob({ x: 0, y: 0 });
    vectorRef.current = { x: 0, y: 0 };
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        activePointer.current = e.pointerId;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointer.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      className="pointer-events-auto fixed bottom-6 left-5 z-30 flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/20 bg-slate-950/60 shadow-2xl backdrop-blur-xl select-none"
      title="Kéo để di chuyển nhân vật (hoặc dùng WASD / nhấp sàn)"
    >
      <div className="pointer-events-none h-10 w-10 rounded-full border border-sky-400/40 bg-sky-500/15" />
      <div
        className="pointer-events-none absolute h-10 w-10 rounded-full border border-sky-300/80 bg-gradient-to-br from-sky-400 to-indigo-500 shadow-lg"
        style={{
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
      />
    </div>
  );
}
