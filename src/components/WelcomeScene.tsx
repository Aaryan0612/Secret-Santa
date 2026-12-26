'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { soundEngine } from '@/lib/sound';

interface WelcomeSceneProps {
  candleLit: boolean;
  onLightCandle: () => void;
  onPutOutCandle: () => void;
  onEnter: () => void;
  entering: boolean;
}

/**
 * Unobstructed arrival framing over the living CastleRoomScene plates:
 * - Never covers the central candlestick, flame, fireplace, garland, arched window, or Christmas tree.
 * - Dark state: single poetic clickable "Light the candle." text near the lower desk edge.
 * - Lit state: quiet title floating in the top margin + "Enter the Wish Vault →" & subtle "Put out the candle" along the bottom.
 */
export function WelcomeScene({
  candleLit,
  onLightCandle,
  onPutOutCandle,
  onEnter,
  entering,
}: WelcomeSceneProps) {
  const handleLight = () => {
    if (candleLit) return;
    soundEngine.playCandleStrike();
    onLightCandle();
  };

  const handlePutOut = () => {
    if (!candleLit) return;
    soundEngine.playCandleSnuff();
    onPutOutCandle();
  };

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.45 } }}
      className="relative z-10 min-h-dvh w-full flex flex-col justify-between items-center px-5 pt-7 pb-6 text-center select-none pointer-events-none"
    >
      {/* Invisible accessible click target over the central candlestick wick to toggle light / snuff */}
      <button
        type="button"
        onClick={candleLit ? handlePutOut : handleLight}
        aria-label={candleLit ? 'Put out the candle' : 'Light the candle'}
        className="pointer-events-auto fixed left-1/2 top-[49%] -translate-x-1/2 -translate-y-1/2 w-24 h-28 rounded-full bg-transparent border-0 cursor-pointer z-20 focus:outline-none"
      />

      {/* === TOP TITLE (kept high & soft so the whole castle room stays visible!) === */}
      <div className="relative z-20 max-w-2xl">
        <AnimatePresence mode="wait">
          {candleLit ? (
            <motion.div
              key="lit-header"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            >
              <p
                className="font-display text-[11px] sm:text-[12.5px] tracking-[0.28em] uppercase text-[#f6e5bf]"
                style={{ textShadow: '0 2px 18px rgba(10,4,4,0.85)' }}
              >
                The Christmas Wish Vault
              </p>
              <h1
                className="mt-1 font-calligraphy text-[2.35rem] sm:text-[3.35rem] leading-[1.06] text-[#fff6e2]"
                style={{ textShadow: '0 3px 22px rgba(12,5,4,0.9)' }}
              >
                Some wishes are meant to be discovered.
              </h1>
            </motion.div>
          ) : (
            <motion.p
              key="dark-header"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.9 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8 }}
              className="font-display text-[11px] sm:text-[12px] tracking-[0.28em] uppercase text-[#d8e5f7]"
              style={{ textShadow: '0 2px 16px rgba(0,0,0,0.95), 0 0 12px rgba(0,0,0,0.85)' }}
            >
              Christmas Eve · Aaryan, Manisha &amp; Ganesh
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* === BOTTOM MARGIN (below the candlestick & desk!) === */}
      <div className="relative z-20 flex flex-col items-center pointer-events-auto pb-0">
        <AnimatePresence mode="wait">
          {!candleLit ? (
            <motion.button
              key="light-trigger"
              type="button"
              onClick={handleLight}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="group flex flex-col items-center bg-transparent border-0 cursor-pointer px-4 py-2 focus:outline-none"
            >
              <span
                className="font-royal italic text-[2rem] sm:text-[2.45rem] tracking-[0.04em] text-[#eef4fc] group-hover:text-[#ffe9b8] transition-colors duration-400"
                style={{ textShadow: '0 2px 24px rgba(0,0,0,0.95), 0 0 18px rgba(176,204,242,0.32)' }}
              >
                Light the candle.
              </span>
              <span
                aria-hidden="true"
                className="mt-1.5 block h-px w-24 group-hover:w-36 transition-all duration-400 bg-gradient-to-r from-transparent via-[#c8daf2]/80 to-transparent group-hover:via-[#f0d594]"
              />
            </motion.button>
          ) : (
            <motion.div
              key="lit-actions"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.65, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center gap-2.5"
            >
              <motion.button
                type="button"
                onClick={onEnter}
                disabled={entering}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                className="group min-h-[48px] px-8 py-2.5 rounded-full font-display text-[0.8rem] tracking-[0.2em] uppercase font-semibold inline-flex items-center gap-2.5 shadow-[0_12px_34px_-8px_rgba(0,0,0,0.85)] cursor-pointer transition-colors"
                style={{ backgroundColor: '#d6b676', color: '#2b0b12' }}
              >
                <span>Enter the Wish Vault</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                  strokeWidth={2.2}
                />
              </motion.button>

              <button
                type="button"
                onClick={handlePutOut}
                className="font-royal italic text-[0.98rem] text-[#efe0be]/85 hover:text-[#fff6dc] bg-transparent border-0 cursor-pointer underline decoration-[#d6b676]/45 underline-offset-4 transition-colors"
                style={{ textShadow: '0 2px 12px rgba(0,0,0,0.9)' }}
              >
                Put out the candle
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
