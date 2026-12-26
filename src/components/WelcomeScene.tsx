'use client';

import { useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform, AnimatePresence } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { RoyalWaxSeal } from './RoyalWaxSeal';
import { EvergreenCrest, StarCrestDivider } from './OrnamentMarks';
import { soundEngine } from '@/lib/sound';

interface WelcomeSceneProps {
  candleLit: boolean;
  onLightCandle: () => void;
  onEnter: () => void;
  entering: boolean;
}

export function WelcomeScene({
  candleLit,
  onLightCandle,
  onEnter,
  entering,
}: WelcomeSceneProps) {
  const [matchBurst, setMatchBurst] = useState(false);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-12, 12]), {
    stiffness: 120,
    damping: 16,
  });
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [10, -10]), {
    stiffness: 120,
    damping: 16,
  });

  const handleLight = () => {
    if (candleLit) return;
    soundEngine.playCandleStrike();
    setMatchBurst(true);
    onLightCandle();
    window.setTimeout(() => setMatchBurst(false), 1250);
  };

  return (
    <motion.section
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.45 } }}
      className="relative z-10 min-h-dvh w-full flex flex-col items-center justify-center px-5 pt-4 pb-16 text-center"
    >
      {/* Dramatic expanding radial golden wave rolling outward when the candle ignites */}
      <AnimatePresence>
        {matchBurst && (
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0.96, scale: 0.06 }}
            animate={{ opacity: 0, scale: 3.8 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(100vw,780px)] aspect-square rounded-full z-[4]"
            style={{
              background:
                'radial-gradient(circle, rgba(255,232,162,0.85) 0%, rgba(226,154,58,0.42) 38%, transparent 72%)',
              border: '1.5px solid rgba(255,220,140,0.68)',
            }}
          />
        )}
      </AnimatePresence>

      {/* === BEFORE CANDLE IS LIT: Quiet moonlit darkness + single poetic text trigger === */}
      <AnimatePresence mode="wait">
        {!candleLit ? (
          <motion.div
            key="dark-room"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.42 } }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-20 flex flex-col items-center justify-center select-none"
          >
            {/* Delicate unlit taper silhouette catching faint moonlight — also clickable */}
            <button
              type="button"
              onClick={handleLight}
              aria-label="Light the candle"
              className="group relative flex flex-col items-center focus:outline-none cursor-pointer bg-transparent border-0 p-4"
            >
              {/* Subtle moonlit glow around the waiting wick */}
              <div
                aria-hidden="true"
                className="w-10 h-10 rounded-full -mb-5 opacity-45 group-hover:opacity-80 transition-opacity duration-500"
                style={{
                  background:
                    'radial-gradient(circle, rgba(214,228,255,0.42) 0%, transparent 70%)',
                }}
              />
              {/* Wick */}
              <div className="w-[1.5px] h-3.5 bg-[#9ca8bd]/70 group-hover:bg-gold-pale transition-colors duration-300 rounded-full mb-[-1px]" />
              {/* Taper body */}
              <div
                className="w-4 h-16 rounded-t-[3px] rounded-b-[1px] opacity-55 group-hover:opacity-85 transition-opacity duration-500"
                style={{
                  background:
                    'linear-gradient(90deg, #1b1e26 0%, #5b6270 46%, #14171d 100%)',
                  boxShadow: 'inset 1px 0 0 rgba(214,228,255,0.22)',
                }}
              />
              {/* Brass saucer base */}
              <div
                className="w-11 h-2 rounded-full -mt-0.5 opacity-60 group-hover:opacity-90 transition-opacity duration-500"
                style={{
                  background:
                    'linear-gradient(90deg, #1f1b18 0%, #7d7362 50%, #171412 100%)',
                }}
              />

              {/* Pure minimal text trigger — NO pill button, ALWAYS visible, never disappears */}
              <span className="mt-8 block font-royal italic text-[2.15rem] sm:text-[2.65rem] tracking-[0.04em] text-[#e7eef9] group-hover:text-[#fff3d2] transition-colors duration-500 drop-shadow-[0_0_24px_rgba(190,214,250,0.28)]">
                Light the candle.
              </span>
              <span
                aria-hidden="true"
                className="mt-2.5 block h-px w-24 group-hover:w-36 transition-all duration-500 bg-gradient-to-r from-transparent via-[#c8d8f0]/75 to-transparent group-hover:via-gold-pale"
              />
              <span className="mt-4 block font-display text-[10.5px] tracking-[0.28em] uppercase text-[#a8b8d0]/70 group-hover:text-gold-pale/85 transition-colors duration-500">
                Christmas Eve · Aaryan, Manisha &amp; Ganesh
              </span>
            </button>
          </motion.div>
        ) : (
          /* === AFTER CANDLE IS LIT: Warm illuminated royal room springs to life === */
          <motion.div
            key="lit-room"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-20 flex flex-col items-center"
          >
            {/* Warm breathing candle halo */}
            <div
              aria-hidden="true"
              className="pointer-events-none fixed left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-[min(96vw,840px)] h-[min(82vh,660px)] rounded-full animate-candle-breath -z-10"
              style={{
                background:
                  'radial-gradient(circle, rgba(242,190,94,0.42) 0%, rgba(148,30,36,0.18) 46%, transparent 72%)',
              }}
            />

            {/* Tiny living flickering candle flame above the crest */}
            <motion.div
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="mb-1.5 flex flex-col items-center"
            >
              <motion.div
                aria-hidden="true"
                animate={{ scaleY: [1, 1.16, 0.94, 1.1, 1], scaleX: [1, 0.94, 1.04, 0.97, 1] }}
                transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
                className="w-3 h-5 rounded-full origin-bottom"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 72%, #fffbe6 0%, #ffd06b 45%, #d9691e 85%, transparent 100%)',
                  boxShadow: '0 0 24px 8px rgba(255,196,88,0.58)',
                }}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.08, type: 'spring', stiffness: 180, damping: 14 }}
              className="mb-1.5"
            >
              <EvergreenCrest className="w-11 h-12 sm:w-13 sm:h-15 mx-auto drop-shadow-[0_6px_26px_rgba(226,188,112,0.45)]" />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.14 }}
              className="font-display text-[1.08rem] sm:text-[1.4rem] tracking-[0.26em] uppercase text-gold-pale font-medium"
            >
              The Christmas Wish Vault
            </motion.h1>

            <StarCrestDivider tone="light" className="my-2.5" />

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.62, delay: 0.2 }}
              className="font-calligraphy text-[2.65rem] sm:text-[4rem] leading-[1.06] text-ivory max-w-2xl drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)]"
            >
              Some wishes are meant to be discovered.
            </motion.p>

            <p className="mt-1.5 font-royal italic text-[1.1rem] sm:text-[1.28rem] text-gold-pale/90">
              A little Christmas magic, sealed with love.
            </p>

            {/* Floating interactive 3D royal envelope */}
            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.86 }}
              animate={
                entering
                  ? { opacity: 1, y: -18, scale: 1.22 }
                  : { opacity: 1, y: 0, scale: 1 }
              }
              transition={{
                duration: entering ? 0.6 : 0.8,
                type: entering ? 'tween' : 'spring',
                stiffness: 150,
                damping: 14,
              }}
              className="relative my-6 sm:my-7 w-[min(82vw,328px)] stage-3d"
            >
              <motion.button
                type="button"
                onClick={onEnter}
                aria-label="Open the royal envelope to enter the Wish Vault"
                style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
                animate={entering ? undefined : { y: [0, -8, 0] }}
                transition={
                  entering ? undefined : { duration: 4.4, repeat: Infinity, ease: 'easeInOut' }
                }
                className="group relative block w-full h-[196px] sm:h-[208px] rounded-[12px] paper-envelope border border-gold-champagne/75 overflow-visible cursor-pointer shadow-[0_28px_60px_-14px_rgba(0,0,0,0.65)]"
              >
                <div
                  className="env-left absolute inset-0 rounded-l-[12px]"
                  style={{ background: 'linear-gradient(125deg, #f5e9d4 0%, #e6d2b2 100%)' }}
                />
                <div
                  className="env-right absolute inset-0 rounded-r-[12px]"
                  style={{ background: 'linear-gradient(235deg, #f1e3cc 0%, #e2cba7 100%)' }}
                />
                <div
                  className="env-bottom absolute inset-0 rounded-b-[12px]"
                  style={{ background: 'linear-gradient(0deg, #fdf8ee 0%, #f0e0c4 100%)' }}
                />
                <div
                  className="env-flap absolute inset-x-0 top-0 h-[118px] sm:h-[124px] rounded-t-[12px]"
                  style={{ background: 'linear-gradient(180deg, #fdf9f0 0%, #efe0c3 100%)' }}
                />
                <div className="absolute left-1/2 top-[108px] sm:top-[114px] -translate-x-1/2 -translate-y-1/2 z-10 transition-transform duration-300 group-hover:scale-110">
                  <RoyalWaxSeal monogram="W" size="lg" state="idle" />
                </div>
                <span className="absolute inset-x-0 bottom-4 sm:bottom-5 text-center font-royal italic text-[0.98rem] tracking-wide text-bistre">
                  Aaryan · Manisha · Ganesh
                </span>
              </motion.button>
            </motion.div>

            <motion.button
              type="button"
              onClick={onEnter}
              disabled={entering}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              className="group min-h-[50px] px-8 py-3 rounded-full font-display text-[0.82rem] tracking-[0.2em] uppercase font-semibold inline-flex items-center gap-2.5 shadow-[0_14px_38px_-8px_rgba(226,182,104,0.58)] cursor-pointer transition-colors"
              style={{
                backgroundColor: '#d6b676',
                color: '#2b0b12',
              }}
            >
              <span>Enter the Wish Vault</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                strokeWidth={2.2}
              />
            </motion.button>

            <p className="mt-2.5 font-royal text-[0.92rem] italic text-gold-pale/80">
              Family Secret Santa · Budget ₹1,000 per wish
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
