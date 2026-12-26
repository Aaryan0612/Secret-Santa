'use client';

import { useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Feather, Lock, MailOpen, Sparkles, Eye } from 'lucide-react';
import { RoyalWaxSeal } from './RoyalWaxSeal';
import type { AccentTheme, LetterSummary, MemberId } from '@/lib/types';

interface RoyalLetterCardProps {
  letter: LetterSummary;
  index: number;
  claimedSantaFor: MemberId | null;
  claimedSantaName: string | null;
  onWriteOrViewOwner: (letter: LetterSummary) => void;
  onConfirmSantaYes: (letter: LetterSummary) => void;
  onOpenAsSanta: (letter: LetterSummary) => void;
}

const ACCENT_MAP: Record<
  AccentTheme,
  { border: string; ribbon: string; lining: string; tilt: number; tag: string }
> = {
  burgundy: {
    border: 'rgba(148, 28, 36, 0.32)',
    ribbon: '#7c1a22',
    lining: 'linear-gradient(180deg, #f9efe4 0%, #ead6be 100%)',
    tilt: -1.1,
    tag: 'text-burgundy',
  },
  champagne: {
    border: 'rgba(176, 136, 59, 0.48)',
    ribbon: '#a67f34',
    lining: 'linear-gradient(180deg, #fbf5e7 0%, #ece0c2 100%)',
    tilt: 0.3,
    tag: 'text-gold',
  },
  forest: {
    border: 'rgba(30, 63, 49, 0.34)',
    ribbon: '#1e3f31',
    lining: 'linear-gradient(180deg, #f3f0e5 0%, #dfd9c3 100%)',
    tilt: 1.15,
    tag: 'text-forest',
  },
};

export function RoyalLetterCard({
  letter,
  index,
  claimedSantaFor,
  claimedSantaName,
  onWriteOrViewOwner,
  onConfirmSantaYes,
  onOpenAsSanta,
}: RoyalLetterCardProps) {
  const accent = ACCENT_MAP[letter.accentTheme] ?? ACCENT_MAP.burgundy;
  const [saidNo, setSaidNo] = useState(false);

  const isMyRecipient = claimedSantaFor === letter.id;
  const isLockedOther = claimedSantaFor !== null && !isMyRecipient;

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotY = useSpring(useTransform(mx, [-0.5, 0.5], [-5, 5]), { stiffness: 160, damping: 20 });
  const rotX = useSpring(useTransform(my, [-0.5, 0.5], [4, -4]), { stiffness: 160, damping: 20 });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleLeave = () => {
    mx.set(0);
    my.set(0);
  };

  const canEditOnce = letter.isSealed && (letter.editCount ?? 0) < 1;
  const statusLabel = letter.isSealed
    ? canEditOnce
      ? 'Sealed · 1 edit remaining'
      : 'Permanently sealed'
    : letter.filledCount > 0
    ? `${letter.filledCount} of 3 wishes inscribed`
    : 'Awaiting three wishes';

  return (
    <motion.article
      initial={{ opacity: 0, transform: `translateY(24px) rotate(${accent.tilt}deg)` }}
      animate={{ opacity: 1, transform: `translateY(0px) rotate(${accent.tilt}deg)` }}
      transition={{ duration: 0.65, delay: 0.1 + index * 0.1, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ transform: 'translateY(-6px) rotate(0deg)', transition: { duration: 0.25 } }}
      className="flex flex-col stage-3d"
    >
      {/* Envelope Physical Object */}
      <motion.div
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        style={{
          rotateX: rotX,
          rotateY: rotY,
          borderColor: isMyRecipient ? 'rgba(148, 28, 36, 0.62)' : accent.border,
          transformStyle: 'preserve-3d',
        }}
        className={`paper-envelope relative rounded-[14px] border overflow-hidden ${
          isMyRecipient ? 'ring-1 ring-wax/25' : ''
        }`}
      >
        {/* Top subtle silk accent stripe */}
        <div
          aria-hidden="true"
          className="h-[3px] w-full opacity-80"
          style={{ backgroundColor: accent.ribbon }}
        />

        {/* Folded triangular top flap */}
        <div className="relative h-28 w-full overflow-hidden">
          <div
            className="env-left absolute inset-0"
            style={{ background: 'linear-gradient(125deg, #f2e5ce 0%, #e6d1b1 100%)' }}
          />
          <div
            className="env-right absolute inset-0"
            style={{ background: 'linear-gradient(235deg, #efe1ca 0%, #e1caa6 100%)' }}
          />
          <div
            className="env-flap absolute inset-x-0 top-0 h-[96%]"
            style={{
              background: accent.lining,
              boxShadow: 'inset 0 -1px 0 rgba(176,136,59,0.42)',
            }}
          />
          <svg
            viewBox="0 0 320 112"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M0 0 L160 105 L320 0"
              fill="none"
              stroke="rgba(176, 136, 59, 0.48)"
              strokeWidth="1.2"
            />
            <path
              d="M16 0 L160 93 L304 0"
              fill="none"
              stroke="rgba(176, 136, 59, 0.24)"
              strokeWidth="0.9"
            />
          </svg>
        </div>

        {/* Center Wax Seal */}
        <div className="relative flex justify-center -mt-10 z-10 pointer-events-none">
          <RoyalWaxSeal
            monogram={letter.initial}
            size="md"
            state={letter.isSealed ? 'idle' : 'draft'}
          />
        </div>

        {/* Envelope Address & Actions */}
        <div className="px-6 pt-3 pb-6 text-center">
          <p className={`font-display text-[11px] tracking-[0.22em] uppercase font-medium ${accent.tag}`}>
            {letter.role}
          </p>
          <h2 className="font-calligraphy text-[3.3rem] leading-[1.06] text-espresso mt-1">
            {letter.name}
          </h2>

          <p className="mt-1.5 font-royal italic text-[0.98rem] text-muted flex items-center justify-center gap-1.5">
            <span
              className={`inline-block w-1.5 h-1.5 rounded-full ${
                letter.isSealed ? 'bg-wax' : 'bg-gold'
              }`}
              aria-hidden="true"
            />
            <span>{statusLabel}</span>
          </p>

          <div className="mx-auto my-5 h-px w-20 bg-gold/35" />

          {/* Owner action: Write wishes (if unsealed) or View own sealed letter (read-only) */}
          <button
            type="button"
            onClick={() => onWriteOrViewOwner(letter)}
            className={`w-full min-h-[45px] px-4 py-2.5 rounded-[9px] font-letter text-[0.96rem] font-medium flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.97] cursor-pointer ${
              letter.isSealed
                ? 'bg-transparent border border-gold/50 text-bistre hover:border-gold hover:bg-parchment/70 hover:text-espresso'
                : 'bg-forest text-ivory border border-forest-deep hover:bg-forest-deep shadow-[0_10px_20px_-12px_rgba(30,63,49,0.55)]'
            }`}
          >
            {letter.isSealed ? (
              <>
                <Eye className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                <span>{canEditOnce ? 'View or edit once' : 'View my sealed letter'}</span>
              </>
            ) : (
              <>
                <Feather className="w-4 h-4 shrink-0" strokeWidth={1.6} />
                <span>Write my three wishes</span>
              </>
            )}
          </button>
        </div>
      </motion.div>

      {/* Secret Santa Assignment Prompt Below Each Envelope */}
      <div className="mt-4 pt-4 px-2 pb-1 text-center border-t border-gold/35 flex-1 flex flex-col justify-between">
        {isMyRecipient ? (
          <div className="space-y-2.5">
            <p className="font-royal italic text-[1.04rem] text-wax font-medium flex items-center justify-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.7} />
              <span>Your Secret Santa recipient</span>
            </p>
            <button
              type="button"
              onClick={() => onOpenAsSanta(letter)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-[9px] bg-wax text-ivory border border-wax-dark hover:bg-wax-bright font-letter text-[0.96rem] font-medium flex items-center justify-center gap-2 shadow-[0_12px_24px_-12px_rgba(148,28,36,0.62)] transition-all duration-200 active:scale-[0.97] cursor-pointer"
            >
              <MailOpen className="w-4 h-4 shrink-0" strokeWidth={1.6} />
              <span>{letter.isSealed ? 'Break Seal & Open Letter' : 'Open Draft Letter'}</span>
            </button>
          </div>
        ) : isLockedOther ? (
          <div className="py-2 flex flex-col items-center justify-center gap-1 text-muted">
            <div className="inline-flex items-center gap-1.5 font-display text-[10.5px] uppercase tracking-[0.16em]">
              <Lock className="w-3.5 h-3.5 text-gold" strokeWidth={1.7} />
              <span>Kept Sealed</span>
            </div>
            <p className="font-royal italic text-[0.95rem] text-bistre/85">
              You are Secret Santa for {claimedSantaName ?? 'another member'}.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="font-royal text-[1.06rem] text-espresso font-medium leading-snug">
              Are you the Secret Santa for{' '}
              <span className="italic font-semibold">{letter.name}</span>?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSaidNo(false);
                  onConfirmSantaYes(letter);
                }}
                className="min-h-[42px] px-3 py-2 rounded-[9px] bg-ivory border border-wax/50 text-wax hover:bg-wax hover:text-ivory hover:border-wax font-display text-[11px] tracking-[0.16em] uppercase font-semibold transition-all duration-200 active:scale-[0.97] cursor-pointer"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setSaidNo(true)}
                className="min-h-[42px] px-3 py-2 rounded-[9px] bg-transparent border border-gold/45 text-muted hover:text-espresso hover:border-gold font-display text-[11px] tracking-[0.16em] uppercase font-medium transition-all duration-200 active:scale-[0.97] cursor-pointer"
              >
                No
              </button>
            </div>
            {saidNo && (
              <p className="font-royal italic text-[0.88rem] text-muted">
                This envelope remains safely sealed for {letter.name}&apos;s Secret Santa.
              </p>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
}
