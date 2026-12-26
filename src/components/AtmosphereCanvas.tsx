'use client';

import { useEffect, useRef } from 'react';

export type AtmosphereVariant = 'dark' | 'evening' | 'desk';

interface AtmosphereCanvasProps {
  variant: AtmosphereVariant;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  depth: number;
  phase: number;
  spin: number;
  spinVel: number;
  crystal: boolean;
  alpha: number;
  mass: number;
}

interface PuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

/**
 * Always-on living snow simulation:
 * - Three-depth falling snowfall (rotating 6-point crystals + luminous bokeh)
 * - Real 1D height-map stacking snow drift across the bottom with sandpile relaxation
 * - Brushable drift: swipe/move through the bottom snow to kick up loose snow puffs
 * - Three dynamic lighting moods: 'dark' (moonlit unlit room), 'evening' (candlelit warmth), 'desk' (parchment)
 */
export function AtmosphereCanvas({ variant }: AtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const variantRef = useRef<AtmosphereVariant>(variant);

  useEffect(() => {
    variantRef.current = variant;
  }, [variant]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const BIN = 4; // 4px horizontal resolution for silky curved snow drifts
    let bins = Math.ceil(width / BIN) + 1;
    let drift = new Float32Array(bins);
    let maxDrift = width < 640 ? 48 : 74;

    const seedInitialDrift = (preserveExisting = false, oldDrift?: Float32Array) => {
      bins = Math.ceil(width / BIN) + 1;
      maxDrift = width < 640 ? 48 : 74;
      const next = new Float32Array(bins);
      if (preserveExisting && oldDrift && oldDrift.length > 0) {
        for (let i = 0; i < bins; i++) {
          const oldIdx = Math.min(
            oldDrift.length - 1,
            Math.floor((i / Math.max(1, bins - 1)) * (oldDrift.length - 1))
          );
          next[i] = oldDrift[oldIdx];
        }
      } else {
        // Gentle initial dusted base so stacked snow is immediately visible and grows organically
        for (let i = 0; i < bins; i++) {
          const u = i / Math.max(1, bins - 1);
          const edgeBank = Math.pow(Math.abs(u - 0.5) * 2, 1.9) * (width < 640 ? 11 : 18);
          const wave =
            Math.sin(u * Math.PI * 3.2 + 0.4) * 3.5 +
            Math.sin(u * Math.PI * 7.6 + 1.2) * 1.8;
          next[i] = Math.max(6, (width < 640 ? 10 : 14) + edgeBank + wave);
        }
      }
      drift = next;
    };

    const resize = (preserve = false) => {
      const oldDrift = preserve ? drift : undefined;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedInitialDrift(preserve, oldDrift);
    };

    resize(false);

    const isMobile = width < 640;
    const total = isMobile ? 108 : 172;
    const flakes: Flake[] = Array.from({ length: total }, (_, i) => {
      const roll = Math.random();
      const depth =
        roll < 0.44
          ? 0.48 + Math.random() * 0.25
          : roll < 0.84
          ? 0.8 + Math.random() * 0.35
          : 1.25 + Math.random() * 0.42;
      const r = depth > 1.2 ? 5.0 + Math.random() * 3.6 : 1.7 + depth * 3.0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r,
        vy: 0.68 + depth * 1.18,
        vx: (Math.random() - 0.5) * 0.4,
        depth,
        phase: Math.random() * Math.PI * 2,
        spin: Math.random() * Math.PI * 2,
        spinVel: (Math.random() - 0.5) * 0.042,
        crystal: i % 3 === 0,
        alpha: depth > 1.2 ? 0.58 + Math.random() * 0.24 : 0.66 + depth * 0.26,
        mass: 0.65 + depth * 0.72,
      };
    });

    const puffs: PuffParticle[] = [];
    const spawnPuff = (x: number, y: number, count: number, vxBase = 0) => {
      for (let i = 0; i < count; i++) {
        if (puffs.length > 90) puffs.shift();
        puffs.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y - Math.random() * 6,
          vx: vxBase * 0.22 + (Math.random() - 0.5) * 2.2,
          vy: -1.4 - Math.random() * 2.4,
          r: 1.4 + Math.random() * 2.4,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.55,
        });
      }
    };

    const depositSnow = (x: number, amount: number) => {
      const ci = Math.floor(x / BIN);
      const spread = 3;
      for (let d = -spread; d <= spread; d++) {
        const idx = ci + d;
        if (idx < 0 || idx >= bins) continue;
        const w = Math.cos((d / (spread + 1)) * (Math.PI / 2));
        drift[idx] = Math.min(maxDrift, drift[idx] + amount * w * 0.34);
      }
    };

    const relaxSandpile = () => {
      const maxSlope = 1.45;
      // Forward + backward pass for smooth natural mound slumping
      for (let i = 0; i < bins - 1; i++) {
        const diff = drift[i] - drift[i + 1];
        if (Math.abs(diff) > maxSlope) {
          const transfer = (diff - Math.sign(diff) * maxSlope) * 0.24;
          drift[i] -= transfer;
          drift[i + 1] += transfer;
        }
      }
      for (let i = bins - 1; i > 0; i--) {
        const diff = drift[i] - drift[i - 1];
        if (Math.abs(diff) > maxSlope) {
          const transfer = (diff - Math.sign(diff) * maxSlope) * 0.24;
          drift[i] -= transfer;
          drift[i - 1] += transfer;
        }
      }
    };

    const pointer = { active: false, x: -999, y: -999, vx: 0, vy: 0 };
    const onPointer = (e: PointerEvent) => {
      const prevX = pointer.x;
      if (pointer.active) {
        pointer.vx = Math.max(-28, Math.min(28, e.clientX - prevX));
        pointer.vy = Math.max(-28, Math.min(28, e.clientY - pointer.y));
      }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;

      // Carve & disturb the bottom snow drift if pointer/finger brushes through it
      const idx = Math.floor(e.clientX / BIN);
      if (idx >= 0 && idx < bins) {
        const surfaceY = height - drift[idx];
        if (e.clientY >= surfaceY - 14) {
          const speed = Math.abs(pointer.vx) + Math.abs(pointer.vy);
          const carve = Math.min(8, 1.5 + speed * 0.14);
          for (let d = -4; d <= 4; d++) {
            const bi = idx + d;
            if (bi < 0 || bi >= bins) continue;
            const factor = Math.max(0, 1 - Math.abs(d) / 5);
            const removed = Math.min(Math.max(0, drift[bi] - 2), carve * factor * 0.5);
            drift[bi] -= removed;
            const sideIdx = bi + (pointer.vx >= 0 ? 4 : -4);
            if (sideIdx >= 0 && sideIdx < bins) {
              drift[sideIdx] = Math.min(maxDrift, drift[sideIdx] + removed * 0.65);
            }
          }
          if (speed > 2) spawnPuff(e.clientX, surfaceY, 3, pointer.vx);
        }
      }
    };

    const onResize = () => resize(true);
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });

    let rafId = 0;
    let last = performance.now();
    let time = 0;
    let gust = 0;
    let nextGust = 4.8;
    let warmBlend = variantRef.current === 'evening' ? 1 : 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;

      const mode = variantRef.current;
      const targetWarm = mode === 'evening' ? 1 : 0;
      warmBlend += (targetWarm - warmBlend) * Math.min(1, dt * 2.4);

      if (time >= nextGust) {
        gust = 1.65;
        nextGust = time + 6.5 + Math.random() * 5.2;
      }
      gust *= Math.pow(0.32, dt);
      const wind = Math.sin(time * 0.52) * 0.68 + gust * 1.75;

      ctx.clearRect(0, 0, width, height);

      const isDesk = mode === 'desk';
      const isDark = mode === 'dark';

      // === 1. FALLING SNOWFLAKES ===
      for (const f of flakes) {
        f.spin += f.spinVel;
        f.x +=
          (wind * f.depth + Math.sin(time * 1.45 + f.phase) * 0.52 * f.depth + f.vx) *
          (dt * 60);
        f.y += f.vy * (dt * 60);
        f.vx *= 0.94;

        // Swirl around mouse/finger
        if (pointer.active) {
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 92 && dist > 2) {
            const push = (1 - dist / 92) * 1.45 * f.depth;
            f.vx += pointer.vx * 0.14 + (dx / dist) * push;
          }
        }

        // Wrap horizontally
        if (f.x > width + 22) f.x = -18;
        if (f.x < -22) f.x = width + 18;

        // Land & stack on bottom snow drift height-map!
        const bi = Math.max(0, Math.min(bins - 1, Math.floor(f.x / BIN)));
        const landingY = height - drift[bi];
        if (f.y >= landingY + 2) {
          depositSnow(f.x, f.mass * (isDesk ? 0.52 : 0.85));
          f.y = -18 - Math.random() * 24;
          f.x = Math.random() * width;
          f.vx = 0;
        }

        // How strongly is this flake warmed by the center candle flame?
        const distFromFlame = Math.hypot(f.x - width * 0.5, f.y - height * 0.42);
        const flameHeat =
          warmBlend * Math.max(0, 1 - distFromFlame / Math.min(width * 0.6, 460));

        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.spin);
        ctx.globalAlpha = Math.min(1, f.alpha);

        if (f.crystal) {
          ctx.strokeStyle = isDesk
            ? '#a87d2e'
            : flameHeat > 0.35
            ? '#ffe9be'
            : isDark
            ? '#d9e6f6'
            : '#fffaf0';
          ctx.lineWidth = isDesk ? 1.15 : 1.32;
          for (let a = 0; a < 3; a++) {
            ctx.beginPath();
            ctx.moveTo(-f.r, 0);
            ctx.lineTo(f.r, 0);
            ctx.stroke();
            if (f.r > 4.1) {
              ctx.beginPath();
              ctx.moveTo(f.r * 0.55, -f.r * 0.25);
              ctx.lineTo(f.r * 0.72, 0);
              ctx.lineTo(f.r * 0.55, f.r * 0.25);
              ctx.moveTo(-f.r * 0.55, -f.r * 0.25);
              ctx.lineTo(-f.r * 0.72, 0);
              ctx.lineTo(-f.r * 0.55, f.r * 0.25);
              ctx.stroke();
            }
            ctx.rotate(Math.PI / 3);
          }
        } else {
          const rad = f.r * (f.depth > 1.2 ? 1.82 : 1.28);
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
          if (isDesk) {
            grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
            grad.addColorStop(0.55, 'rgba(182, 134, 48, 0.42)');
            grad.addColorStop(1, 'rgba(182, 134, 48, 0)');
          } else if (flameHeat > 0.25) {
            grad.addColorStop(0, 'rgba(255, 249, 232, 0.98)');
            grad.addColorStop(0.52, 'rgba(244, 206, 132, 0.62)');
            grad.addColorStop(1, 'rgba(244, 206, 132, 0)');
          } else {
            // Crisp cool moonlit snow in the dark unlit room
            grad.addColorStop(0, 'rgba(236, 244, 255, 0.95)');
            grad.addColorStop(0.52, 'rgba(170, 198, 232, 0.45)');
            grad.addColorStop(1, 'rgba(170, 198, 232, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // === 2. BRUSH PUFF PARTICLES ===
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1);
          continue;
        }
        p.vy += 4.2 * dt;
        p.x += p.vx;
        p.y += p.vy;
        const a = (1 - p.life / p.maxLife) * 0.85;
        ctx.fillStyle = isDesk
          ? `rgba(255,255,255,${a})`
          : isDark
          ? `rgba(220,234,252,${a})`
          : `rgba(255,244,218,${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // === 3. REAL STACKED SNOW DRIFT AT THE BOTTOM ===
      relaxSandpile();
      relaxSandpile();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height + 2);
      ctx.lineTo(0, height - drift[0]);
      for (let i = 1; i < bins - 1; i++) {
        const x1 = i * BIN;
        const y1 = height - drift[i];
        const x2 = (i + 1) * BIN;
        const y2 = height - drift[i + 1];
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        ctx.quadraticCurveTo(x1, y1, mx, my);
      }
      ctx.lineTo(width, height - drift[bins - 1]);
      ctx.lineTo(width, height + 2);
      ctx.closePath();

      const driftGrad = ctx.createLinearGradient(0, height - maxDrift, 0, height);
      if (isDesk) {
        driftGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
        driftGrad.addColorStop(0.55, 'rgba(246, 238, 224, 0.94)');
        driftGrad.addColorStop(1, 'rgba(222, 206, 178, 0.98)');
      } else if (warmBlend > 0.35) {
        // Warm golden-cream firelit crest fading into twilight shadow base
        driftGrad.addColorStop(0, 'rgba(255, 246, 226, 0.95)');
        driftGrad.addColorStop(0.42, 'rgba(218, 204, 198, 0.92)');
        driftGrad.addColorStop(1, 'rgba(128, 122, 138, 0.95)');
      } else {
        // Cool moonlit silver-blue snow drift in the quiet darkness
        driftGrad.addColorStop(0, 'rgba(222, 234, 248, 0.88)');
        driftGrad.addColorStop(0.45, 'rgba(154, 174, 204, 0.82)');
        driftGrad.addColorStop(1, 'rgba(66, 80, 108, 0.92)');
      }
      ctx.fillStyle = driftGrad;
      ctx.fill();

      // Warm candle pool glowing across the center of the snow drift once lit!
      if (!isDesk && warmBlend > 0.02) {
        ctx.clip();
        const glowR = Math.min(width * 0.56, 480);
        const warmPool = ctx.createRadialGradient(
          width * 0.5,
          height - 8,
          8,
          width * 0.5,
          height - 8,
          glowR
        );
        warmPool.addColorStop(0, `rgba(255, 212, 128, ${0.52 * warmBlend})`);
        warmPool.addColorStop(0.48, `rgba(232, 152, 68, ${0.22 * warmBlend})`);
        warmPool.addColorStop(1, 'rgba(232, 152, 68, 0)');
        ctx.fillStyle = warmPool;
        ctx.fillRect(0, height - maxDrift - 10, width, maxDrift + 12);
      }
      ctx.restore();

      // Crisp luminous crest highlight along the snow bank ridge
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height - drift[0]);
      for (let i = 1; i < bins - 1; i++) {
        const x1 = i * BIN;
        const y1 = height - drift[i];
        const x2 = (i + 1) * BIN;
        const y2 = height - drift[i + 1];
        ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      }
      ctx.lineTo(width, height - drift[bins - 1]);
      ctx.strokeStyle = isDesk
        ? 'rgba(186, 152, 86, 0.42)'
        : warmBlend > 0.35
        ? 'rgba(255, 240, 200, 0.72)'
        : 'rgba(232, 244, 255, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
      ctx.clearRect(0, 0, width, height);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[5] pointer-events-none"
    />
  );
}
