'use client';

import { useId } from 'react';
import { motion } from 'framer-motion';

interface RoyalWaxSealProps {
  monogram: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  state?: 'idle' | 'draft' | 'bloom' | 'split';
  className?: string;
}

const SIZES = {
  sm: 56,
  md: 76,
  lg: 96,
  xl: 118,
} as const;

const WAX_PATH =
  'M50 3 C57 2.2,63.5 7.2,70.5 9.2 C78.5 11.4,86.2 17,89.6 25.4 C93 33.8,97.4 41.2,96.8 50 C96.2 58.8,92.4 66,88.6 73.4 C84.8 80.8,77.6 87.8,69.6 91.2 C61.6 94.6,56.8 97.6,48.8 96.8 C40.8 96,33.2 93.8,25.8 89.6 C18.4 85.4,11.6 79,8.4 70.6 C5.2 62.2,2.6 57.6,3.2 49 C3.8 40.4,7.2 32.8,10.6 25 C14 17.2,21.6 10.6,30.2 7.2 C38.8 3.8,43 3.8,50 3 Z';

function SealSvg({
  uid,
  monogram,
  px,
}: {
  uid: string;
  monogram: string;
  px: number;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={px}
      height={px}
      className="block drop-shadow-[0_10px_18px_rgba(52,8,12,0.5)]"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`wax-body-${uid}`} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#d13b44" />
          <stop offset="44%" stopColor="#941c24" />
          <stop offset="82%" stopColor="#6a1016" />
          <stop offset="100%" stopColor="#46080d" />
        </radialGradient>
        <radialGradient id={`wax-well-${uid}`} cx="60%" cy="64%" r="64%">
          <stop offset="0%" stopColor="#721219" />
          <stop offset="68%" stopColor="#8e1b23" />
          <stop offset="100%" stopColor="#520a10" />
        </radialGradient>
        <linearGradient id={`wax-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,235,212,0.52)" />
          <stop offset="50%" stopColor="rgba(255,220,185,0.06)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
        </linearGradient>
      </defs>

      <path d={WAX_PATH} fill={`url(#wax-body-${uid})`} />
      <circle cx="50" cy="50" r="39.5" fill="none" stroke={`url(#wax-rim-${uid})`} strokeWidth="2.8" />
      <circle cx="50" cy="50" r="33.5" fill={`url(#wax-well-${uid})`} />
      <circle
        cx="50"
        cy="50"
        r="31.5"
        fill="none"
        stroke="#dfb973"
        strokeOpacity="0.72"
        strokeWidth="1.2"
      />
      <circle
        cx="50"
        cy="50"
        r="27.2"
        fill="none"
        stroke="#dfb973"
        strokeOpacity="0.38"
        strokeWidth="0.9"
        strokeDasharray="2.4 2.4"
      />
      {/* Cardinal wax beads */}
      <circle cx="50" cy="20" r="1.4" fill="#efd39a" fillOpacity="0.82" />
      <circle cx="50" cy="80" r="1.4" fill="#efd39a" fillOpacity="0.82" />
      <circle cx="20" cy="50" r="1.3" fill="#efd39a" fillOpacity="0.72" />
      <circle cx="80" cy="50" r="1.3" fill="#efd39a" fillOpacity="0.72" />

      {/* Embossed calligraphic monogram */}
      <text
        x="50.5"
        y="64"
        textAnchor="middle"
        fill="rgba(42, 4, 8, 0.55)"
        fontFamily="var(--font-calligraphy), Georgia, serif"
        fontSize="43"
      >
        {monogram}
      </text>
      <text
        x="49.5"
        y="63"
        textAnchor="middle"
        fill="#f5e1b6"
        fillOpacity="0.96"
        fontFamily="var(--font-calligraphy), Georgia, serif"
        fontSize="43"
      >
        {monogram}
      </text>

      {/* Specular wax dome highlight */}
      <ellipse
        cx="34"
        cy="26"
        rx="12"
        ry="5.2"
        transform="rotate(-28 34 26)"
        fill="rgba(255,240,224,0.26)"
      />
    </svg>
  );
}

export function RoyalWaxSeal({
  monogram,
  size = 'md',
  state = 'idle',
  className = '',
}: RoyalWaxSealProps) {
  const uid = useId().replace(/:/g, '');
  const px = SIZES[size];

  if (state === 'draft') {
    return (
      <div
        className={`relative rounded-full border border-dashed border-gold/75 bg-ivory/85 flex items-center justify-center text-gold select-none ${className}`}
        style={{ width: px, height: px }}
        aria-hidden="true"
      >
        <div
          className="rounded-full border border-gold/30 flex items-center justify-center font-calligraphy"
          style={{ width: px - 12, height: px - 12, fontSize: px * 0.44 }}
        >
          {monogram}
        </div>
      </div>
    );
  }

  if (state === 'split') {
    return (
      <div
        className={`relative select-none pointer-events-none ${className}`}
        style={{ width: px, height: px }}
        aria-hidden="true"
      >
        {/* Left wax half cracking open */}
        <motion.div
          className="absolute inset-0"
          style={{ clipPath: 'polygon(0 0, 52% 0, 44% 48%, 55% 100%, 0 100%)' }}
          initial={{ transform: 'translate3d(0,0,0) rotate(0deg)', opacity: 1 }}
          animate={{ transform: 'translate3d(-32px, -18px, 0) rotate(-22deg)', opacity: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <SealSvg uid={`${uid}-l`} monogram={monogram} px={px} />
        </motion.div>
        {/* Right wax half cracking open */}
        <motion.div
          className="absolute inset-0"
          style={{ clipPath: 'polygon(52% 0, 100% 0, 100% 100%, 55% 100%, 44% 48%)' }}
          initial={{ transform: 'translate3d(0,0,0) rotate(0deg)', opacity: 1 }}
          animate={{ transform: 'translate3d(34px, -12px, 0) rotate(24deg)', opacity: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <SealSvg uid={`${uid}-r`} monogram={monogram} px={px} />
        </motion.div>
      </div>
    );
  }

  if (state === 'bloom') {
    return (
      <div
        className={`relative select-none ${className}`}
        style={{ width: px, height: px }}
        aria-hidden="true"
      >
        {/* Expanding gold halo ripple on seal impact */}
        <motion.span
          className="absolute inset-0 rounded-full border border-gold-champagne pointer-events-none"
          initial={{ opacity: 0, transform: 'scale(0.8)' }}
          animate={{ opacity: [0, 0.85, 0], transform: ['scale(0.85)', 'scale(1.65)', 'scale(2.1)'] }}
          transition={{ duration: 0.85, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.div
          initial={{ opacity: 0, transform: 'scale(1.75) rotate(-14deg)' }}
          animate={{ opacity: 1, transform: 'scale(1) rotate(0deg)' }}
          transition={{
            opacity: { duration: 0.18 },
            transform: { type: 'spring', stiffness: 260, damping: 16, mass: 0.8 },
          }}
        >
          <SealSvg uid={uid} monogram={monogram} px={px} />
        </motion.div>
      </div>
    );
  }

  return (
    <div
      className={`relative select-none overflow-hidden rounded-full ${className}`}
      style={{ width: px, height: px }}
      aria-hidden="true"
    >
      <SealSvg uid={uid} monogram={monogram} px={px} />
      <span className="absolute inset-0 rounded-full wax-shimmer pointer-events-none opacity-65" />
    </div>
  );
}
