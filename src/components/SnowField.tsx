"use client";

import { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  baseAlpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  driftPhase: number;
  driftAmp: number;
  depth: number; // 0.35 (far) -> 1.0 (near)
  antigravity: boolean; // a few luminous specks float gently upward like antigravity dust
}

export function SnowField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const pointer = { x: width / 2, y: height / 2, active: false };
    let particles: Particle[] = [];
    let rafId = 0;

    function createParticle(randomY: boolean): Particle {
      const depth = 0.35 + Math.random() * 0.65;
      const isAntigravity = Math.random() < 0.2;
      const r = isAntigravity
        ? 0.8 + Math.random() * 1.4
        : 0.7 + depth * (Math.random() * 2.1);

      return {
        x: Math.random() * width,
        y: randomY
          ? Math.random() * height
          : isAntigravity
          ? height + 10
          : -10,
        r,
        vy: isAntigravity
          ? -(0.18 + Math.random() * 0.32) * depth
          : (0.28 + Math.random() * 0.55) * depth,
        vx: (Math.random() - 0.5) * 0.22 * depth,
        baseAlpha: isAntigravity
          ? 0.28 + Math.random() * 0.45
          : 0.16 + depth * (0.28 + Math.random() * 0.38),
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.008 + Math.random() * 0.018,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 0.15 + Math.random() * 0.45,
        depth,
        antigravity: isAntigravity,
      };
    }

    function resize() {
      if (!canvas || !ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Keep particle count balanced for phones and desktops
      const targetCount = Math.min(
        130,
        Math.max(48, Math.floor((width * height) / 14500))
      );
      if (particles.length < targetCount) {
        while (particles.length < targetCount) {
          particles.push(createParticle(true));
        }
      } else if (particles.length > targetCount) {
        particles = particles.slice(0, targetCount);
      }
    }

    function drawFrame(t: number) {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const cx = (pointer.x - width / 2) / Math.max(width / 2, 1);
      const cy = (pointer.y - height / 2) / Math.max(height / 2, 1);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];

        if (!reducedMotion) {
          p.driftPhase += 0.006 + p.depth * 0.006;
          p.twinklePhase += p.twinkleSpeed;

          p.x += p.vx + Math.sin(p.driftPhase) * p.driftAmp * p.depth;
          p.y += p.vy;

          // Subtle cursor / touch parallax drift
          if (pointer.active) {
            p.x += cx * -0.18 * p.depth;
            p.y += cy * -0.08 * p.depth;
          }

          // Wrap edges seamlessly
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;

          if (p.antigravity && p.y < -14) {
            p.y = height + 14;
            p.x = Math.random() * width;
          } else if (!p.antigravity && p.y > height + 14) {
            p.y = -14;
            p.x = Math.random() * width;
          }
        }

        const twinkle = reducedMotion
          ? 1
          : 0.72 + 0.28 * Math.sin(p.twinklePhase + t * 0.0002);
        const alpha = Math.max(0.06, Math.min(0.92, p.baseAlpha * twinkle));

        // Soft outer halo for closer snowflakes and antigravity specks
        if (p.r > 1.5 || p.antigravity) {
          const glowRadius = p.r * (p.antigravity ? 3.8 : 2.8);
          const grad = ctx.createRadialGradient(
            p.x,
            p.y,
            0,
            p.x,
            p.y,
            glowRadius
          );
          if (p.antigravity) {
            grad.addColorStop(0, `rgba(186, 200, 255, ${alpha})`);
            grad.addColorStop(0.4, `rgba(129, 140, 248, ${alpha * 0.35})`);
            grad.addColorStop(1, "rgba(129, 140, 248, 0)");
          } else {
            grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
            grad.addColorStop(0.5, `rgba(226, 232, 240, ${alpha * 0.25})`);
            grad.addColorStop(1, "rgba(255, 255, 255, 0)");
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp snow core
        ctx.fillStyle = p.antigravity
          ? `rgba(224, 231, 255, ${alpha})`
          : `rgba(255, 255, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    }

    function onPointerMove(e: PointerEvent) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    }

    function onPointerLeave() {
      pointer.active = false;
    }

    function onMotionChange(e: MediaQueryListEvent) {
      reducedMotion = e.matches;
      window.cancelAnimationFrame(rafId);
      drawFrame(0);
    }

    resize();
    drawFrame(0);

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Subtle deep-space ambient halos */}
      <div className="animate-float-slow absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-indigo-500/[0.09] blur-[110px]" />
      <div className="animate-float-delayed absolute -bottom-36 -right-32 h-[460px] w-[460px] rounded-full bg-violet-500/[0.08] blur-[120px]" />
      <div className="animate-float-slow absolute left-1/3 top-1/2 h-[320px] w-[320px] rounded-full bg-emerald-500/[0.045] blur-[110px]" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
