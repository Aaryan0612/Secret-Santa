'use client';

import { useEffect, useRef } from 'react';

export const ROOM_DARK_URL = '/api/asset/room-dark.jpg';
export const ROOM_LIT_URL = '/api/asset/room-lit.jpg';

// Exact 16:9 image plate dimensions & measured normalized anchors from room_lit.png (1672x941).
// All effects transform through computeCover() so they remain locked to the image pixels when cropped.
const IMG_W = 1672;
const IMG_H = 941;

const ANCHORS = {
  // Central candle flame (stationary wick at y=0.520; flame spans y=0.462..0.523)
  wick: { u: 0.5, v: 0.518 },
  flameBox: { u0: 0.486, u1: 0.514, v0: 0.456, v1: 0.523 },
  // Candlestick base (never moves; melts nearby desk snow slightly when lit)
  candlestickBase: { u: 0.5, v: 0.818, halfW: 0.056 },
  // Candelabra flame centers
  candelabra: [
    { u: 0.1589, v: 0.0916, r: 0.011 },
    { u: 0.1795, v: 0.1198, r: 0.01 },
    { u: 0.1977, v: 0.0981, r: 0.011 },
    { u: 0.4694, v: 0.1483, r: 0.01 },
    { u: 0.4928, v: 0.1646, r: 0.01 },
  ],
  // Fireplace hearth fire bounding box for moving heat shimmer
  fireBox: { u0: 0.233, u1: 0.376, v0: 0.554, v1: 0.73 },
  // Snow accumulation surfaces (measured from room_lit.png)
  desk: { u0: 0.0, u1: 1.0, backV: 0.786, frontV: 0.91 },
  garland: { u0: 0.115, u1: 0.525, vLeft: 0.258, vRight: 0.304 },
  sill: { u0: 0.658, u1: 0.794, v: 0.623 },
  // Real detected bulb coordinates on the right-hand Christmas tree
  treeLights: [
    [0.952, 0.1408], [0.8189, 0.1435], [0.9366, 0.1424], [0.9743, 0.1675],
    [0.9622, 0.2331], [0.9937, 0.2593], [0.9121, 0.254], [0.8965, 0.2561],
    [0.8947, 0.2917], [0.9295, 0.3026], [0.8981, 0.3277], [0.9822, 0.3621],
    [0.8648, 0.3683], [0.947, 0.3885], [0.8982, 0.4097], [0.9146, 0.4228],
    [0.8761, 0.439], [0.8481, 0.4463], [0.9695, 0.492], [0.888, 0.4963],
    [0.9833, 0.5037], [0.9342, 0.5465], [0.9189, 0.5574], [0.8695, 0.5677],
    [0.8242, 0.6199], [0.861, 0.6124], [0.846, 0.6166], [0.9086, 0.6504],
    [0.8768, 0.6482],
  ] as const,
  // Real detected bulb coordinates along the mantel garland
  garlandLights: [
    [0.1177, 0.2546], [0.1589, 0.2655], [0.1785, 0.2426], [0.2135, 0.2354],
    [0.2319, 0.25], [0.2576, 0.2536], [0.2712, 0.2689], [0.3014, 0.2497],
    [0.3462, 0.2448], [0.4044, 0.2735], [0.4447, 0.2859], [0.4865, 0.2731],
    [0.5104, 0.2959], [0.5389, 0.3061],
  ] as const,
};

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

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

interface Ember {
  u: number;
  v: number;
  vy: number;
  vx: number;
  r: number;
  life: number;
  maxLife: number;
}

interface SmokePoint {
  u: number;
  v: number;
  vu: number;
  vv: number;
  age: number;
  maxAge: number;
  r: number;
  phase: number;
}

interface CastleRoomSceneProps {
  candleLit: boolean;
  onToggleCandleAtWick?: () => void;
}

function computeCover(vpW: number, vpH: number) {
  const imgRatio = IMG_W / IMG_H;
  const vpRatio = vpW / Math.max(1, vpH);
  if (vpRatio > imgRatio) {
    const dw = vpW;
    const dh = vpW / imgRatio;
    return { ox: 0, oy: (vpH - dh) * 0.5, dw, dh, scale: vpW / IMG_W };
  }
  const dh = vpH;
  const dw = vpH * imgRatio;
  return { ox: (vpW - dw) * 0.5, oy: 0, dw, dh, scale: vpH / IMG_H };
}

function relaxHeightMap(arr: Float32Array, maxSlope: number) {
  for (let i = 0; i < arr.length - 1; i++) {
    const diff = arr[i] - arr[i + 1];
    if (Math.abs(diff) > maxSlope) {
      const transfer = (diff - Math.sign(diff) * maxSlope) * 0.25;
      arr[i] -= transfer;
      arr[i + 1] += transfer;
    }
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const diff = arr[i] - arr[i - 1];
    if (Math.abs(diff) > maxSlope) {
      const transfer = (diff - Math.sign(diff) * maxSlope) * 0.25;
      arr[i] -= transfer;
      arr[i - 1] += transfer;
    }
  }
}

export function CastleRoomScene({ candleLit }: CastleRoomSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const litRef = useRef(candleLit);
  const prevLitRef = useRef(candleLit);
  const smokeTriggerRef = useRef(0);

  useEffect(() => {
    if (prevLitRef.current && !candleLit) {
      // Candle was just put out — start a fresh ~3-second smoke curl from the wick!
      smokeTriggerRef.current += 1;
    }
    prevLitRef.current = candleLit;
    litRef.current = candleLit;
  }, [candleLit]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Same-origin lit plate for fireplace heat-shimmer pixel slicing (no cross-origin CORS taint!)
    const litImg = new Image();
    litImg.src = ROOM_LIT_URL;

    // Height maps in normalized IMAGE space (soft organic rounded mounds, zero sharp corners!)
    const DESK_BINS = 128;
    const deskDrift = new Float32Array(DESK_BINS);
    for (let i = 0; i < DESK_BINS; i++) {
      const u = i / (DESK_BINS - 1);
      const wave =
        Math.sin(u * Math.PI * 3.1 + 0.3) * 0.004 +
        Math.sin(u * Math.PI * 7.4 + 1.1) * 0.0018 +
        Math.sin(u * Math.PI * 13.0) * 0.0008;
      const base = 0.011 + Math.pow(Math.abs(u - 0.5) * 2, 1.55) * 0.008 + wave;
      // Smooth rounded U-shaped saucer melt depression under the brass candlestick
      const dC = Math.abs(u - ANCHORS.candlestickBase.u) / 0.085;
      const melt = dC < 1 ? 0.22 + 0.78 * (dC * dC * (3 - 2 * dC)) : 1;
      deskDrift[i] = Math.max(0.002, base * melt);
    }

    const GARLAND_BINS = 56;
    const garlandDrift = new Float32Array(GARLAND_BINS);
    for (let i = 0; i < GARLAND_BINS; i++) {
      const u = i / (GARLAND_BINS - 1);
      const taper = Math.pow(Math.sin(u * Math.PI), 0.72);
      const clump =
        0.0052 +
        Math.sin(u * Math.PI * 5.3 + 0.4) * 0.0022 +
        Math.sin(u * Math.PI * 11.1 + 0.9) * 0.0011;
      garlandDrift[i] = Math.max(0, clump * taper);
    }

    const SILL_BINS = 28;
    const sillDrift = new Float32Array(SILL_BINS);
    for (let i = 0; i < SILL_BINS; i++) {
      const u = i / (SILL_BINS - 1);
      const taper = Math.pow(Math.sin(u * Math.PI), 0.65);
      const mound = 0.0065 + Math.sin(u * Math.PI * 3.8 + 0.3) * 0.0015;
      sillDrift[i] = Math.max(0, mound * taper);
    }

    // Randomized twinkle profiles for real detected bulbs
    const treeProfiles = ANCHORS.treeLights.map(() => ({
      phase: Math.random() * Math.PI * 2,
      speed: 0.9 + Math.random() * 2.1,
      speed2: 2.4 + Math.random() * 3.8,
      baseR: 0.009 + Math.random() * 0.007,
    }));
    const garlandProfiles = ANCHORS.garlandLights.map(() => ({
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.8,
      speed2: 2.1 + Math.random() * 3.2,
      baseR: 0.0085 + Math.random() * 0.0065,
    }));

    // Multi-depth falling snow
    const isMobile = width < 640;
    const flakeCount = isMobile ? 110 : 175;
    const flakes: Flake[] = Array.from({ length: flakeCount }, (_, i) => {
      const roll = Math.random();
      const depth =
        roll < 0.48
          ? 0.46 + Math.random() * 0.25
          : roll < 0.85
          ? 0.78 + Math.random() * 0.36
          : 1.24 + Math.random() * 0.4;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: depth > 1.2 ? 4.8 + Math.random() * 3.2 : 1.6 + depth * 2.7,
        vy: 0.65 + depth * 1.12,
        vx: (Math.random() - 0.5) * 0.35,
        depth,
        phase: Math.random() * Math.PI * 2,
        spin: Math.random() * Math.PI * 2,
        spinVel: (Math.random() - 0.5) * 0.038,
        crystal: i % 3 === 0,
        alpha: depth > 1.2 ? 0.45 + Math.random() * 0.22 : 0.6 + depth * 0.26,
        mass: 0.00055 + depth * 0.0005,
      };
    });

    const puffs: Puff[] = [];
    const embers: Ember[] = [];
    const smokePts: SmokePoint[] = [];
    let lastSmokeTrigger = smokeTriggerRef.current;
    let smokeEmitUntil = -1;
    let smokeEmitAcc = 0;

    const pointer = { active: false, x: -999, y: -999, vx: 0, vy: 0 };
    const onPointer = (e: PointerEvent) => {
      const prevX = pointer.x;
      if (pointer.active) {
        pointer.vx = Math.max(-26, Math.min(26, e.clientX - prevX));
        pointer.vy = Math.max(-26, Math.min(26, e.clientY - pointer.y));
      }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;

      // Allow brushing snow directly on the image-anchored desk surface!
      const c = computeCover(width, height);
      const u = (e.clientX - c.ox) / c.dw;
      const v = (e.clientY - c.oy) / c.dh;
      if (u >= 0 && u <= 1 && v >= ANCHORS.desk.frontV - 0.08 && v <= ANCHORS.desk.frontV + 0.04) {
        const bi = Math.floor(u * (DESK_BINS - 1));
        const speed = Math.abs(pointer.vx) + Math.abs(pointer.vy);
        for (let d = -3; d <= 3; d++) {
          const idx = bi + d;
          if (idx < 0 || idx >= DESK_BINS) continue;
          const factor = 1 - Math.abs(d) / 4;
          const taken = Math.min(Math.max(0, deskDrift[idx] - 0.002), 0.005 * factor);
          deskDrift[idx] -= taken;
          const side = idx + (pointer.vx >= 0 ? 3 : -3);
          if (side >= 0 && side < DESK_BINS) {
            deskDrift[side] = Math.min(0.056, deskDrift[side] + taken * 0.65);
          }
        }
        if (speed > 2) {
          for (let k = 0; k < 2; k++) {
            if (puffs.length > 70) puffs.shift();
            puffs.push({
              x: e.clientX + (Math.random() - 0.5) * 14,
              y: e.clientY - 4,
              vx: pointer.vx * 0.22 + (Math.random() - 0.5) * 1.8,
              vy: -1.4 - Math.random() * 2.0,
              r: 1.5 + Math.random() * 2.2,
              life: 0,
              maxLife: 0.55 + Math.random() * 0.5,
            });
          }
        }
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });

    let rafId = 0;
    let last = performance.now();
    let time = 0;
    let gust = 0;
    let nextGust = 4.6;
    let litMix = litRef.current ? 1 : 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;

      // Smooth fade between dark plate and lit plate (~550ms)
      const targetLit = litRef.current ? 1 : 0;
      litMix += (targetLit - litMix) * Math.min(1, dt * 3.8);

      // Shared wind field — drives BOTH snow AND the 3-second extinguished smoke curl!
      if (time >= nextGust) {
        gust = 1.55;
        nextGust = time + 6.2 + Math.random() * 5.0;
      }
      gust *= Math.pow(0.32, dt);
      const wind = Math.sin(time * 0.55) * 0.65 + gust * 1.75;

      // Trigger smoke emission when candle is extinguished
      if (smokeTriggerRef.current !== lastSmokeTrigger) {
        lastSmokeTrigger = smokeTriggerRef.current;
        smokeEmitUntil = time + 2.4;
        smokePts.length = 0;
      }

      const cov = computeCover(width, height);
      const tx = (u: number) => cov.ox + u * cov.dw;
      const ty = (v: number) => cov.oy + v * cov.dh;

      // Transparent canvas — real same-origin <img> room plates render directly underneath!
      ctx.clearRect(0, 0, width, height);

      // === 2. LIVE EFFECTS ONLY WHEN CANDLE/ROOM IS LIT ===
      if (litMix > 0.02) {
        // 2a. Soft pulsing firelight glow on the left stone wall, mantel & desk
        const firePulse =
          0.74 +
          Math.sin(time * 2.1) * 0.14 +
          Math.sin(time * 5.3 + 0.7) * 0.08 +
          Math.sin(time * 9.7) * 0.04;
        ctx.save();
        ctx.globalCompositeOperation = 'screen';

        const wallGrad = ctx.createRadialGradient(
          tx(0.3),
          ty(0.56),
          cov.dw * 0.02,
          tx(0.28),
          ty(0.42),
          cov.dw * 0.34
        );
        wallGrad.addColorStop(0, `rgba(255, 168, 66, ${0.22 * litMix * firePulse})`);
        wallGrad.addColorStop(0.48, `rgba(218, 108, 34, ${0.1 * litMix * firePulse})`);
        wallGrad.addColorStop(1, 'rgba(218, 108, 34, 0)');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(cov.ox, cov.oy, cov.dw * 0.65, cov.dh);

        // Soft warm desk & chair bounce from central candle
        const candlePulse =
          0.8 + Math.sin(time * 6.4) * 0.11 + Math.sin(time * 13.1 + 1.2) * 0.07;
        const cGlow = ctx.createRadialGradient(
          tx(ANCHORS.wick.u),
          ty(0.488),
          2,
          tx(ANCHORS.wick.u),
          ty(0.488),
          cov.dw * 0.12
        );
        cGlow.addColorStop(0, `rgba(255, 228, 148, ${0.32 * litMix * candlePulse})`);
        cGlow.addColorStop(0.4, `rgba(246, 168, 62, ${0.12 * litMix * candlePulse})`);
        cGlow.addColorStop(1, 'rgba(246, 168, 62, 0)');
        ctx.fillStyle = cGlow;
        ctx.beginPath();
        ctx.arc(tx(ANCHORS.wick.u), ty(0.488), cov.dw * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 2b. Moving heat shimmer on the fireplace fire ONLY (exact non-overlapping soft waves)
        if (litImg.complete && litImg.naturalWidth > 0) {
          try {
            const fb = ANCHORS.fireBox;
            const fireSlices = 14;
            const fireSrcX = fb.u0 * IMG_W;
            const fireSrcW = (fb.u1 - fb.u0) * IMG_W;
            const fireSrcH = (fb.v1 - fb.v0) * IMG_H;
            const sliceH = fireSrcH / fireSlices;

            ctx.save();
            ctx.beginPath();
            ctx.ellipse(
              tx((fb.u0 + fb.u1) * 0.5),
              ty((fb.v0 + fb.v1) * 0.52),
              cov.dw * (fb.u1 - fb.u0) * 0.5,
              cov.dh * (fb.v1 - fb.v0) * 0.52,
              0,
              0,
              Math.PI * 2
            );
            ctx.clip();
            ctx.globalAlpha = 0.58 * litMix;

            for (let s = 0; s < fireSlices; s++) {
              const sy = fb.v0 * IMG_H + s * sliceH;
              const heightFactor = 1 - s / fireSlices;
              const dx =
                (Math.sin(time * 8.5 + s * 0.72) * 3.2 +
                  Math.sin(time * 14.2 - s * 1.15) * 1.6 +
                  wind * 1.0) *
                heightFactor *
                cov.scale;
              ctx.drawImage(
                litImg,
                fireSrcX,
                sy,
                fireSrcW,
                sliceH,
                tx(fb.u0) + dx,
                ty(fb.v0) + (s * sliceH) * (cov.dh / IMG_H),
                cov.dw * (fb.u1 - fb.u0),
                sliceH * (cov.dh / IMG_H)
              );
            }
            ctx.restore();
          } catch {
            // Gracefully skip pixel slice if image cannot be drawn
          }
        }

        // Subtle rising hearth sparks inside the fire box
        const fb = ANCHORS.fireBox;
        if (Math.random() < 0.36 && embers.length < 22) {
          embers.push({
            u: fb.u0 + 0.03 + Math.random() * (fb.u1 - fb.u0 - 0.06),
            v: fb.v1 - 0.03 - Math.random() * 0.04,
            vy: 0.035 + Math.random() * 0.04,
            vx: (Math.random() - 0.5) * 0.012,
            r: 1.1 + Math.random() * 1.4,
            life: 0,
            maxLife: 1.1 + Math.random() * 1.1,
          });
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = embers.length - 1; i >= 0; i--) {
          const em = embers[i];
          em.life += dt;
          if (em.life >= em.maxLife) {
            embers.splice(i, 1);
            continue;
          }
          em.v -= em.vy * dt;
          em.u += (em.vx + Math.sin(time * 6 + i) * 0.008) * dt;
          const ea = Math.sin((em.life / em.maxLife) * Math.PI) * 0.85 * litMix;
          ctx.fillStyle = `rgba(255, 198, 92, ${ea})`;
          ctx.beginPath();
          ctx.arc(tx(em.u), ty(em.v), em.r * Math.max(0.75, cov.scale), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 2c. Seamless flickering central candle flame — ZERO scanlines, ZERO box seam!
        // Uses whole-flame smooth shear/flicker tongues anchored strictly at the stationary wick.
        const stretch = 1 + (Math.sin(time * 6.8) * 0.1 + Math.sin(time * 13.1 + 0.6) * 0.055);
        const tilt =
          (Math.sin(time * 5.9) * 0.085 + Math.sin(time * 11.7 + 0.4) * 0.04 + wind * 0.045) *
          Math.max(0.75, Math.min(1.25, cov.scale));
        const wx = tx(ANCHORS.wick.u);
        const wy = ty(ANCHORS.wick.v);
        const fW = cov.dw * 0.0082;
        const fH = cov.dh * 0.056 * stretch;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(wx, wy);
        ctx.transform(1, 0, -tilt, 1, 0, 0);

        // Outer soft flickering amber tongue
        const outerG = ctx.createRadialGradient(0, -fH * 0.45, 1, 0, -fH * 0.45, fH * 0.72);
        outerG.addColorStop(0, `rgba(255, 224, 128, ${0.42 * litMix * candlePulse})`);
        outerG.addColorStop(0.45, `rgba(255, 148, 36, ${0.24 * litMix * candlePulse})`);
        outerG.addColorStop(1, 'rgba(255, 110, 18, 0)');
        ctx.fillStyle = outerG;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-fW * 1.45, -fH * 0.25, -fW * 1.15, -fH * 0.85, 0, -fH * 1.18);
        ctx.bezierCurveTo(fW * 1.15, -fH * 0.85, fW * 1.45, -fH * 0.25, 0, 0);
        ctx.fill();

        // Inner bright white-gold dancing core
        const innerH = fH * 0.72;
        const innerW = fW * 0.68;
        const innerG = ctx.createRadialGradient(0, -innerH * 0.42, 0.5, 0, -innerH * 0.42, innerH * 0.65);
        innerG.addColorStop(0, `rgba(255, 255, 240, ${0.58 * litMix * candlePulse})`);
        innerG.addColorStop(0.55, `rgba(255, 220, 130, ${0.26 * litMix * candlePulse})`);
        innerG.addColorStop(1, 'rgba(255, 190, 72, 0)');
        ctx.fillStyle = innerG;
        ctx.beginPath();
        ctx.moveTo(0, -fH * 0.04);
        ctx.bezierCurveTo(-innerW * 1.3, -innerH * 0.3, -innerW * 0.9, -innerH * 0.78, 0, -innerH * 1.05);
        ctx.bezierCurveTo(innerW * 0.9, -innerH * 0.78, innerW * 1.3, -innerH * 0.3, 0, -fH * 0.04);
        ctx.fill();
        ctx.restore();

        // 2d. Subtle flicker on the 5 mantel candelabra flames
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ANCHORS.candelabra.forEach((cb, idx) => {
          const p =
            0.7 + Math.sin(time * (5.2 + idx * 0.9) + idx * 1.7) * 0.22 + Math.sin(time * 11.4 + idx) * 0.08;
          const rad = cov.dw * cb.r * (0.9 + p * 0.35);
          const gx = tx(cb.u) + Math.sin(time * 6.1 + idx) * 1.1 * cov.scale;
          const gy = ty(cb.v);
          const g = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, rad * 1.9);
          g.addColorStop(0, `rgba(255, 240, 178, ${0.42 * litMix * p})`);
          g.addColorStop(0.42, `rgba(255, 174, 62, ${0.18 * litMix * p})`);
          g.addColorStop(1, 'rgba(255, 174, 62, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(gx, gy, rad * 1.9, 0, Math.PI * 2);
          ctx.fill();
        });

        // 2e. Randomly twinkling fairy lights on the Christmas tree & mantel garland
        const drawTwinkles = (
          pts: readonly (readonly [number, number])[],
          profs: { phase: number; speed: number; speed2: number; baseR: number }[]
        ) => {
          pts.forEach(([u, v], i) => {
            const pr = profs[i];
            const wave =
              0.5 +
              0.32 * Math.sin(time * pr.speed + pr.phase) +
              0.24 * Math.sin(time * pr.speed2 + pr.phase * 1.7);
            const sparkle = wave > 0.88 ? (wave - 0.88) * 5.2 : 0;
            const alpha = Math.max(0, Math.min(1, wave)) * litMix;
            const rad = cov.dw * pr.baseR * (0.95 + sparkle * 0.65);
            const gx = tx(u);
            const gy = ty(v);
            const g = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, rad * 1.6);
            g.addColorStop(0, `rgba(255, 250, 218, ${0.72 * alpha})`);
            g.addColorStop(0.36, `rgba(255, 206, 112, ${0.32 * alpha})`);
            g.addColorStop(1, 'rgba(255, 180, 72, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(gx, gy, rad * 1.6, 0, Math.PI * 2);
            ctx.fill();
          });
        };
        drawTwinkles(ANCHORS.treeLights, treeProfiles);
        drawTwinkles(ANCHORS.garlandLights, garlandProfiles);
        ctx.restore();
      }

      // === 3. THIN CURL OF SMOKE RISING FROM THE WICK (~3s) WHEN CANDLE IS PUT OUT ===
      if (time < smokeEmitUntil) {
        smokeEmitAcc += dt;
        while (smokeEmitAcc > 0.045) {
          smokeEmitAcc -= 0.045;
          smokePts.push({
            u: ANCHORS.wick.u,
            v: ANCHORS.wick.v - 0.004,
            vu: wind * 0.008 + (Math.random() - 0.5) * 0.004,
            vv: -0.052 - Math.random() * 0.018,
            age: 0,
            maxAge: 2.3 + Math.random() * 0.7,
            r: 2.2 + Math.random() * 2.2,
            phase: Math.random() * Math.PI * 2,
          });
        }
      }

      if (smokePts.length > 0) {
        ctx.save();
        for (let i = smokePts.length - 1; i >= 0; i--) {
          const sp = smokePts[i];
          sp.age += dt;
          if (sp.age >= sp.maxAge) {
            smokePts.splice(i, 1);
            continue;
          }
          const life = sp.age / sp.maxAge;
          // Drift with the exact same live wind as the snow, with gentle curling sinusoidal twist
          sp.vu += (wind * 0.016 + Math.sin(time * 3.1 + sp.age * 4.5 + sp.phase) * 0.014) * dt;
          sp.u += sp.vu * dt;
          sp.v += sp.vv * dt * (1 - life * 0.35);
          sp.r += dt * (8 + life * 10);

          const fade = Math.sin(Math.min(1, life * 4.5) * (Math.PI / 2)) * Math.pow(1 - life, 1.35);
          const sx = tx(sp.u);
          const sy = ty(sp.v);
          const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, sp.r * Math.max(0.85, cov.scale));
          grad.addColorStop(0, `rgba(210, 220, 236, ${0.32 * fade})`);
          grad.addColorStop(0.55, `rgba(170, 186, 212, ${0.14 * fade})`);
          grad.addColorStop(1, 'rgba(170, 186, 212, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sx, sy, sp.r * Math.max(0.85, cov.scale), 0, Math.PI * 2);
          ctx.fill();
        }

        // Delicate continuous rising silk thread along the newest smoke spine
        const spine = smokePts.slice(-28);
        if (spine.length >= 3) {
          ctx.beginPath();
          ctx.moveTo(tx(spine[spine.length - 1].u), ty(spine[spine.length - 1].v));
          for (let i = spine.length - 2; i >= 1; i--) {
            const p0 = spine[i];
            const p1 = spine[i - 1];
            ctx.quadraticCurveTo(
              tx(p0.u),
              ty(p0.v),
              tx((p0.u + p1.u) * 0.5),
              ty((p0.v + p1.v) * 0.5)
            );
          }
          const topFade = Math.max(0, 1 - spine[0].age / spine[0].maxAge);
          ctx.strokeStyle = `rgba(220, 232, 248, ${0.36 * topFade})`;
          ctx.lineWidth = Math.max(1.2, 1.8 * cov.scale);
          ctx.stroke();
        }
        ctx.restore();
      }

      // === 4. FALLING SNOW (shared wind field!) + LANDING ON GARLAND, SILL & DESK ===
      const depositTo = (
        arr: Float32Array,
        norm: number,
        amount: number,
        cap: number,
        meltCenter?: { u: number; halfW: number }
      ) => {
        const ci = Math.floor(norm * (arr.length - 1));
        for (let d = -2; d <= 2; d++) {
          const idx = ci + d;
          if (idx < 0 || idx >= arr.length) continue;
          const uPos = idx / (arr.length - 1);
          const meltFactor =
            meltCenter && litMix > 0.25 && Math.abs(uPos - meltCenter.u) < meltCenter.halfW
              ? 0.15
              : 1;
          const w = Math.cos((d / 3) * (Math.PI / 2));
          arr[idx] = Math.min(cap, arr[idx] + amount * w * meltFactor);
        }
      };

      for (const f of flakes) {
        f.spin += f.spinVel;
        f.x +=
          (wind * f.depth + Math.sin(time * 1.45 + f.phase) * 0.5 * f.depth + f.vx) * (dt * 60);
        f.y += f.vy * (dt * 60);
        f.vx *= 0.94;

        if (pointer.active) {
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 88 && dist > 2) {
            const push = (1 - dist / 88) * 1.4 * f.depth;
            f.vx += pointer.vx * 0.13 + (dx / dist) * push;
          }
        }

        if (f.x > width + 20) f.x = -16;
        if (f.x < -20) f.x = width + 16;

        // Convert flake position to image space to check real surface landings!
        const fu = (f.x - cov.ox) / cov.dw;
        const fv = (f.y - cov.oy) / cov.dh;
        let landed = false;

        // Surface A: Mantel garland ledge
        if (fu >= ANCHORS.garland.u0 && fu <= ANCHORS.garland.u1 && f.depth < 1.15) {
          const gu = (fu - ANCHORS.garland.u0) / (ANCHORS.garland.u1 - ANCHORS.garland.u0);
          const surfaceV =
            ANCHORS.garland.vLeft +
            gu * (ANCHORS.garland.vRight - ANCHORS.garland.vLeft) -
            garlandDrift[Math.floor(gu * (GARLAND_BINS - 1))];
          if (fv >= surfaceV && fv <= surfaceV + 0.015 && Math.random() < 0.35) {
            depositTo(garlandDrift, gu, f.mass * 1.1, 0.022);
            landed = true;
          }
        }

        // Surface B: Arched window sill
        if (!landed && fu >= ANCHORS.sill.u0 && fu <= ANCHORS.sill.u1 && f.depth < 1.15) {
          const su = (fu - ANCHORS.sill.u0) / (ANCHORS.sill.u1 - ANCHORS.sill.u0);
          const surfaceV = ANCHORS.sill.v - sillDrift[Math.floor(su * (SILL_BINS - 1))];
          if (fv >= surfaceV && fv <= surfaceV + 0.015 && Math.random() < 0.42) {
            depositTo(sillDrift, su, f.mass * 1.25, 0.024);
            landed = true;
          }
        }

        // Surface C: Desk front ledge (`78%..91% y`) — keep capped softly so text below stays ultra-crisp
        if (!landed && fu >= 0 && fu <= 1) {
          const du = Math.max(0, Math.min(1, fu));
          const surfaceV = ANCHORS.desk.frontV - deskDrift[Math.floor(du * (DESK_BINS - 1))];
          if (fv >= surfaceV) {
            depositTo(deskDrift, du, f.mass * 0.82, 0.028, {
              u: ANCHORS.candlestickBase.u,
              halfW: 0.072,
            });
            landed = true;
          }
        }

        if (landed || f.y > height + 18) {
          f.y = -18 - Math.random() * 26;
          f.x = Math.random() * width;
          f.vx = 0;
        }

        // Flakes catch warm amber light near fire/candle & cool blue near arched window
        const warmInfluence =
          litMix * Math.max(0, 1 - Math.hypot(fu - 0.34, fv - 0.56) / 0.48);

        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.spin);
        ctx.globalAlpha = Math.min(1, f.alpha);

        if (f.crystal) {
          ctx.strokeStyle = warmInfluence > 0.32 ? '#ffebc4' : '#e4eefc';
          ctx.lineWidth = 1.25;
          for (let a = 0; a < 3; a++) {
            ctx.beginPath();
            ctx.moveTo(-f.r, 0);
            ctx.lineTo(f.r, 0);
            ctx.stroke();
            if (f.r > 4.0) {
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
          const rad = f.r * (f.depth > 1.2 ? 1.75 : 1.25);
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
          if (warmInfluence > 0.28) {
            grad.addColorStop(0, 'rgba(255, 248, 228, 0.96)');
            grad.addColorStop(0.55, 'rgba(246, 204, 128, 0.52)');
            grad.addColorStop(1, 'rgba(246, 204, 128, 0)');
          } else {
            grad.addColorStop(0, 'rgba(238, 246, 255, 0.94)');
            grad.addColorStop(0.52, 'rgba(176, 204, 238, 0.44)');
            grad.addColorStop(1, 'rgba(176, 204, 238, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // === 5. RENDER SOFT ORGANIC SNOW PILLOWS ON GARLAND, WINDOW SILL & DESK ===
      relaxHeightMap(garlandDrift, 0.0014);
      relaxHeightMap(sillDrift, 0.0016);
      relaxHeightMap(deskDrift, 0.0015);

      const drawSoftTuftSnow = (
        arr: Float32Array,
        u0: number,
        u1: number,
        vFn: (t: number) => number,
        rRGB: string,
        wRGB: string,
        alphaScale: number
      ) => {
        ctx.save();
        const step = 2;
        for (let i = 1; i < arr.length - 1; i += step) {
          const t = i / (arr.length - 1);
          const env = Math.pow(Math.sin(t * Math.PI), 0.9);
          const h = arr[i] * env;
          if (h < 0.0006) continue;
          const x = tx(u0 + t * (u1 - u0));
          const y = ty(vFn(t) - h * 0.45);
          const rx = cov.dw * ((u1 - u0) / arr.length) * 3.1;
          const ry = Math.max(3, cov.dh * h * 1.45);
          const g = ctx.createRadialGradient(x, y - ry * 0.2, 0.5, x, y, Math.max(rx, ry));
          g.addColorStop(0, `rgba(${litMix > 0.35 ? wRGB : rRGB}, ${Math.min(0.88, alphaScale * env)})`);
          g.addColorStop(0.55, `rgba(${litMix > 0.35 ? wRGB : rRGB}, ${Math.min(0.45, alphaScale * 0.45 * env)})`);
          g.addColorStop(1, `rgba(${litMix > 0.35 ? wRGB : rRGB}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      // Garland snow tufts nestled softly along the pine boughs (zero straight lines or sharp ends!)
      drawSoftTuftSnow(
        garlandDrift,
        ANCHORS.garland.u0,
        ANCHORS.garland.u1,
        (t) => ANCHORS.garland.vLeft + t * (ANCHORS.garland.vRight - ANCHORS.garland.vLeft),
        '212, 228, 248',
        '255, 240, 206',
        0.58
      );

      // Arched window sill snow mound (cool moonlit silver-blue, zero straight cuts!)
      drawSoftTuftSnow(
        sillDrift,
        ANCHORS.sill.u0,
        ANCHORS.sill.u1,
        () => ANCHORS.sill.v,
        '224, 240, 255',
        '226, 242, 255',
        0.72
      );

      // Mahogany desk surface snow drift (continuous full-width smooth bank, feathered bottom!)
      ctx.save();
      ctx.beginPath();
      const featherBot = Math.max(10, 18 * cov.scale);
      ctx.moveTo(tx(ANCHORS.desk.u0), ty(ANCHORS.desk.frontV) + featherBot);
      for (let i = 0; i < deskDrift.length; i++) {
        const t = i / (deskDrift.length - 1);
        const x = tx(ANCHORS.desk.u0 + t * (ANCHORS.desk.u1 - ANCHORS.desk.u0));
        const y = ty(ANCHORS.desk.frontV - deskDrift[i]);
        if (i === 0) ctx.lineTo(x, y);
        else {
          const pt = (i - 1) / (deskDrift.length - 1);
          const px = tx(ANCHORS.desk.u0 + pt * (ANCHORS.desk.u1 - ANCHORS.desk.u0));
          const py = ty(ANCHORS.desk.frontV - deskDrift[i - 1]);
          ctx.quadraticCurveTo(px, py, (px + x) * 0.5, (py + y) * 0.5);
        }
      }
      ctx.lineTo(tx(ANCHORS.desk.u1), ty(ANCHORS.desk.frontV) + featherBot);
      ctx.closePath();

      const dg = ctx.createLinearGradient(
        0,
        ty(ANCHORS.desk.frontV - 0.028),
        0,
        ty(ANCHORS.desk.frontV) + featherBot
      );
      if (litMix > 0.35) {
        dg.addColorStop(0, 'rgba(255, 245, 224, 0.86)');
        dg.addColorStop(0.55, 'rgba(176, 152, 134, 0.42)');
        dg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        dg.addColorStop(0, 'rgba(220, 234, 252, 0.78)');
        dg.addColorStop(0.55, 'rgba(72, 90, 122, 0.38)');
        dg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = dg;
      ctx.fill();

      if (litMix > 0.02) {
        ctx.clip();
        const wg = ctx.createRadialGradient(
          tx(0.34),
          ty(0.89),
          4,
          tx(0.34),
          ty(0.89),
          cov.dw * 0.28
        );
        wg.addColorStop(0, `rgba(255, 206, 120, ${0.46 * litMix})`);
        wg.addColorStop(1, 'rgba(255, 206, 120, 0)');
        ctx.fillStyle = wg;
        ctx.fillRect(cov.ox, cov.oy, cov.dw, cov.dh);
      }
      ctx.restore();

      // Subtle cool moonlit snow highlight along the right half of the desk drift (no horizontal rect edge!)
      ctx.save();
      const moonDesk = ctx.createRadialGradient(
        tx(0.72),
        ty(0.9),
        8,
        tx(0.72),
        ty(0.9),
        cov.dw * 0.22
      );
      moonDesk.addColorStop(0, 'rgba(164, 202, 250, 0.16)');
      moonDesk.addColorStop(1, 'rgba(164, 202, 250, 0)');
      ctx.fillStyle = moonDesk;
      ctx.beginPath();
      ctx.arc(tx(0.72), ty(0.9), cov.dw * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Brushed snow puff particles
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
        const pa = (1 - p.life / p.maxLife) * 0.82;
        ctx.fillStyle = `rgba(238, 244, 255, ${pa})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
      ctx.clearRect(0, 0, width, height);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[5] pointer-events-none overflow-hidden bg-[#05060a]"
    >
      {/* Real same-origin HTML room plates — guaranteed to paint on every mobile browser! */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ROOM_DARK_URL}
        alt=""
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover object-center select-none"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ROOM_LIT_URL}
        alt=""
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover object-center select-none transition-opacity duration-700 ease-out"
        style={{ opacity: candleLit ? 1 : 0 }}
      />
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />
    </div>
  );
}
