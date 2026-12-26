'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, ExternalLink, Gift, Sparkles } from 'lucide-react';
import { RoyalWaxSeal } from './RoyalWaxSeal';
import { CornerBracket, StarCrestDivider } from './OrnamentMarks';
import type { LetterDetail } from '@/lib/types';
import { formatINR, isLikelyImageUrl, sanitizeSafeUrl } from '@/lib/validation';
import { pickWish } from '@/lib/api';
import { soundEngine } from '@/lib/sound';

interface SantaRevealModalProps {
  letter: LetterDetail;
  onClose: () => void;
  onToast: (message: string) => void;
}

type Stage = 'focus' | 'breaking' | 'opening' | 'revealed';

const ROMAN = ['I', 'II', 'III'] as const;

const SPARKS = [
  { x: -64, y: -42, c: '#d6b676' },
  { x: 66, y: -36, c: '#c4323b' },
  { x: -72, y: 20, c: '#c4323b' },
  { x: 74, y: 22, c: '#f0e1be' },
  { x: -32, y: 64, c: '#d6b676' },
  { x: 34, y: 60, c: '#941c24' },
  { x: 0, y: -68, c: '#f0e1be' },
];

export function SantaRevealModal({ letter, onClose, onToast }: SantaRevealModalProps) {
  const [stage, setStage] = useState<Stage>(letter.isSealed ? 'focus' : 'opening');
  const [chosenIndex, setChosenIndex] = useState<number | null>(
    letter.chosenWishIndex ?? null
  );
  const [busy, setBusy] = useState(false);
  const [justChose, setJustChose] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timers: number[] = [];

    if (letter.isSealed) {
      timers.push(
        window.setTimeout(() => {
          setStage('breaking');
          soundEngine.playSealCrack();
        }, 420)
      );
      timers.push(
        window.setTimeout(() => {
          setStage('opening');
          soundEngine.playPaperRustle();
        }, 980)
      );
      timers.push(
        window.setTimeout(() => {
          setStage('revealed');
        }, 1640)
      );
    } else {
      timers.push(
        window.setTimeout(() => {
          setStage('revealed');
          soundEngine.playPaperRustle();
        }, 620)
      );
    }

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [letter.isSealed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy && stage === 'revealed') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose, stage]);

  const handleChoose = async (idx: 0 | 1 | 2) => {
    if (busy) return;
    const next = chosenIndex === idx ? null : idx;
    setBusy(true);
    setError(null);
    try {
      await pickWish(letter.id, next);
      setChosenIndex(next);
      if (next !== null) {
        setJustChose(true);
        soundEngine.playWishSelected();
        onToast('One little wish is about to become a Christmas surprise.');
      } else {
        setJustChose(false);
        onToast('Selection cleared.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your choice.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      style={{ backgroundColor: 'rgba(26, 9, 13, 0.78)', backdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`Secret Santa letter from ${letter.name}`}
    >
      <div
        className="fixed inset-0"
        onClick={() => {
          if (!busy && stage === 'revealed') onClose();
        }}
        aria-hidden="true"
      />

      <AnimatePresence mode="wait">
        {stage !== 'revealed' ? (
          <motion.div
            key="breaking-envelope"
            initial={{ opacity: 0, transform: 'scale(0.88) translateY(20px)' }}
            animate={{ opacity: 1, transform: 'scale(1) translateY(0px)' }}
            exit={{ opacity: 0, transform: 'scale(1.04) translateY(-16px)' }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-[440px] flex flex-col items-center text-center"
          >
            {/* Spotlight halo focusing on the wax seal */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-[130px] -translate-x-1/2 -translate-y-1/2 w-[380px] h-[300px] rounded-full -z-10"
              style={{
                background:
                  'radial-gradient(circle, rgba(226,184,104,0.38) 0%, rgba(148,28,36,0.14) 55%, transparent 72%)',
              }}
            />

            <div className="paper-envelope relative w-full h-[264px] rounded-[14px] border border-gold-champagne/65 overflow-visible stage-3d">
              <div
                className="absolute inset-0 rounded-[14px]"
                style={{ background: 'linear-gradient(180deg, #e7d4b3 0%, #f5e9d4 100%)' }}
              />

              {/* Parchment rising out as flap opens */}
              <motion.div
                className="absolute left-6 right-6 top-7 h-[176px] rounded-t-[8px] border border-gold/35 flex items-start justify-center pt-8"
                style={{ background: 'linear-gradient(180deg, #fffdf7 0%, #f4e7d0 100%)' }}
                animate={{
                  transform: stage === 'opening' ? 'translateY(-44px)' : 'translateY(10px)',
                }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
              >
                <span className="font-calligraphy text-3xl text-espresso/80">
                  For {letter.name}&apos;s Santa
                </span>
              </motion.div>

              <div
                className="env-left absolute inset-0 rounded-l-[14px] pointer-events-none"
                style={{ background: 'linear-gradient(130deg, #f5e9d4 0%, #e8d6b7 100%)' }}
              />
              <div
                className="env-right absolute inset-0 rounded-r-[14px] pointer-events-none"
                style={{ background: 'linear-gradient(230deg, #f2e5ce 0%, #e4d1b1 100%)' }}
              />
              <div
                className="env-bottom absolute inset-0 rounded-b-[14px] pointer-events-none"
                style={{
                  background: 'linear-gradient(0deg, #fefaf1 0%, #efe0c4 100%)',
                  boxShadow: 'inset 0 1px 0 rgba(176,136,59,0.38)',
                }}
              />

              {/* 3D opening top flap */}
              <motion.div
                className="flap-hinge absolute inset-x-0 top-0 h-[152px] z-20"
                animate={{
                  transform: stage === 'opening' ? 'rotateX(176deg)' : 'rotateX(0deg)',
                }}
                transition={{ duration: 0.68, ease: [0.76, 0, 0.24, 1] }}
              >
                <div
                  className="env-flap w-full h-full rounded-t-[14px]"
                  style={{
                    background: 'linear-gradient(180deg, #fdf9f0 0%, #eedebe 100%)',
                    boxShadow: 'inset 0 -1px 0 rgba(176,136,59,0.48)',
                  }}
                />
              </motion.div>

              {/* Breaking crimson wax seal & sparks */}
              {letter.isSealed && (
                <div className="absolute left-1/2 top-[150px] -translate-x-1/2 -translate-y-1/2 z-30">
                  <RoyalWaxSeal
                    monogram={letter.initial}
                    size="xl"
                    state={stage === 'focus' ? 'idle' : 'split'}
                  />
                  {stage === 'breaking' &&
                    SPARKS.map((s, i) => (
                      <motion.span
                        key={i}
                        className="absolute left-1/2 top-1/2 w-2 h-2 rounded-full pointer-events-none"
                        style={{ backgroundColor: s.c }}
                        initial={{ opacity: 1, transform: 'translate(-50%, -50%) scale(1)' }}
                        animate={{
                          opacity: 0,
                          transform: `translate(calc(-50% + ${s.x}px), calc(-50% + ${s.y}px)) scale(0.25)`,
                        }}
                        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                      />
                    ))}
                </div>
              )}
            </div>

            <p className="mt-6 font-royal italic text-[1.2rem] text-gold-pale">
              {stage === 'focus'
                ? `${letter.name}’s royal seal awaits…`
                : stage === 'breaking'
                ? 'Breaking the crimson wax seal…'
                : 'Unfolding the parchment letter…'}
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="revealed-parchment"
            initial={{ opacity: 0, transform: 'translateY(28px) scale(0.95)' }}
            animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }}
            exit={{ opacity: 0, transform: 'translateY(16px) scale(0.96)' }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-2xl paper-stationery rounded-[14px] p-3 sm:p-4 my-auto max-h-[92vh] overflow-y-auto"
          >
            <div className="relative border border-gold/55 rounded-[10px] px-5 py-6 sm:px-9 sm:py-7">
              <CornerBracket className="absolute top-2.5 left-2.5 text-gold/70" />
              <CornerBracket className="absolute top-2.5 right-2.5 -scale-x-100 text-gold/70" />
              <CornerBracket className="absolute bottom-2.5 left-2.5 -scale-y-100 text-gold/70" />
              <CornerBracket className="absolute bottom-2.5 right-2.5 -scale-x-100 -scale-y-100 text-gold/70" />

              <div className="flex items-start justify-between gap-4">
                <div className="w-9" aria-hidden="true" />
                <div className="text-center">
                  <p className="font-display text-[11px] uppercase tracking-[0.22em] text-muted">
                    For the Eyes of {letter.name}&apos;s Secret Santa
                  </p>
                  <p className="font-royal italic text-sm text-bistre mt-0.5">
                    Budget · ₹1,000 maximum
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close letter"
                  className="p-2 -mr-2 -mt-2 rounded-full text-muted hover:text-espresso hover:bg-parchment-deep/60 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.6} />
                </button>
              </div>

              <div className="mt-2 text-center">
                <h2 className="font-calligraphy text-[2.85rem] sm:text-[3.45rem] leading-[1.06] text-espresso">
                  Dearest Secret Santa,
                </h2>
                <p className="mt-1 font-royal italic text-[1.04rem] text-bistre">
                  Here are the three wishes penned by {letter.name}. Choose one to turn into a Christmas surprise.
                </p>
              </div>

              <StarCrestDivider className="my-4" />

              {error && (
                <div
                  role="alert"
                  className="mb-4 px-4 py-2 rounded-[8px] border border-wax/40 bg-wax/8 text-wax text-sm text-center"
                >
                  {error}
                </div>
              )}

              {/* Three Wishes Reveal */}
              {letter.wishes.every((w) => !w.title.trim()) ? (
                <div className="py-10 text-center space-y-2">
                  <Gift className="w-7 h-7 mx-auto text-gold" strokeWidth={1.5} />
                  <p className="font-royal italic text-xl text-espresso">
                    {letter.name} has not inscribed any wishes yet.
                  </p>
                  <p className="text-sm text-muted">
                    Return once their envelope is sealed in crimson wax.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {letter.wishes.map((wish, idx) => {
                    const isEmpty = !wish.title.trim();
                    const isChosen = chosenIndex === idx;
                    const safeUrl = sanitizeSafeUrl(wish.imageUrl);
                    const hasImage = isLikelyImageUrl(safeUrl);

                    return (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, transform: 'translateY(12px)' }}
                        animate={{ opacity: 1, transform: 'translateY(0px)' }}
                        transition={{
                          duration: 0.45,
                          delay: 0.1 + idx * 0.11,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className={`rounded-[11px] border p-4 transition-colors duration-250 ${
                          isChosen
                            ? 'border-forest bg-forest/[0.07] shadow-[0_8px_20px_-14px_rgba(30,63,49,0.5)]'
                            : isEmpty
                            ? 'border-gold/25 opacity-55'
                            : 'border-gold/45 bg-ivory/65'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                          <div className="flex items-start gap-3.5 min-w-0">
                            <span className="font-display text-base font-medium text-wax w-6 pt-1 text-center shrink-0">
                              {ROMAN[idx]}
                            </span>

                            {hasImage && (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 w-16 h-16 rounded-[7px] border border-gold/55 bg-ivory p-1 overflow-hidden shadow-sm"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={safeUrl}
                                  alt={wish.title}
                                  className="w-full h-full object-cover rounded-[4px]"
                                />
                              </a>
                            )}

                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <p className="font-royal italic text-[1.32rem] sm:text-[1.4rem] leading-snug text-espresso font-medium">
                                  {isEmpty ? 'No wish written here' : wish.title}
                                </p>
                                {wish.price !== null && (
                                  <span className="font-royal text-[0.95rem] font-semibold text-burgundy tabular-nums">
                                    {formatINR(wish.price)}
                                  </span>
                                )}
                              </div>
                              {wish.description && (
                                <p className="font-letter text-[0.95rem] text-bistre leading-relaxed break-words">
                                  {wish.description}
                                </p>
                              )}
                              {safeUrl && !hasImage && (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-royal italic text-sm text-burgundy underline decoration-gold/60 underline-offset-4 hover:text-wax"
                                >
                                  <span>View reference link</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          </div>

                          {!isEmpty && (
                            <button
                              type="button"
                              onClick={() => void handleChoose(idx as 0 | 1 | 2)}
                              disabled={busy}
                              className={`shrink-0 min-h-[42px] px-4 py-2 rounded-[9px] font-display text-[10.5px] tracking-[0.15em] uppercase font-semibold inline-flex items-center justify-center gap-1.5 transition-all duration-200 active:scale-[0.97] cursor-pointer ${
                                isChosen
                                  ? 'bg-forest text-ivory border border-forest-deep hover:bg-forest-deep'
                                  : 'bg-transparent border border-gold/60 text-espresso hover:border-forest hover:text-forest'
                              }`}
                            >
                              {isChosen && <Check className="w-3.5 h-3.5" strokeWidth={2.4} />}
                              <span>{isChosen ? 'Chosen' : 'Choose this wish'}</span>
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* Loving confirmation whisper once a wish is selected */}
              <AnimatePresence>
                {(justChose || chosenIndex !== null) && (
                  <motion.div
                    initial={{ opacity: 0, transform: 'translateY(8px)' }}
                    animate={{ opacity: 1, transform: 'translateY(0px)' }}
                    exit={{ opacity: 0 }}
                    className="mt-4 py-2.5 px-4 rounded-[9px] border border-forest/35 bg-forest/[0.06] text-center"
                  >
                    <p className="font-royal italic text-[1.06rem] text-forest font-medium inline-flex items-center justify-center gap-2">
                      <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.7} />
                      <span>One little wish is about to become a Christmas surprise.</span>
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mt-4 text-right">
                <p className="font-royal italic text-sm text-muted">Forever yours,</p>
                <p className="font-calligraphy text-[2.3rem] text-espresso leading-tight">
                  {letter.name}
                </p>
              </div>

              <div className="mt-4 pt-4 border-t border-gold/35 flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-xs italic text-muted text-center sm:text-left">
                  Your selection stays strictly private — {letter.name} will never see which gift you picked.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2 rounded-[9px] bg-espresso text-ivory hover:bg-burgundy font-display text-[11px] tracking-[0.18em] uppercase font-medium transition-colors cursor-pointer shrink-0"
                >
                  Return to Vault
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
