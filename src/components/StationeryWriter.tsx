'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Stamp, Loader2, ExternalLink, Lock, IndianRupee, Image as ImageIcon } from 'lucide-react';
import { RoyalWaxSeal } from './RoyalWaxSeal';
import { CornerBracket, StarCrestDivider } from './OrnamentMarks';
import { BUDGET_LIMIT_INR, type LetterDetail, type WishItem } from '@/lib/types';
import { formatINR, isLikelyImageUrl, sanitizeSafeUrl } from '@/lib/validation';
import { saveWishes } from '@/lib/api';
import { soundEngine } from '@/lib/sound';

interface StationeryWriterProps {
  letter: LetterDetail;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (message: string) => void;
}

type Phase = 'unfolding' | 'writing' | 'folding' | 'stamping' | 'sealed';

const ROMAN = ['I', 'II', 'III'] as const;

export function StationeryWriter({
  letter,
  onClose,
  onSaved,
  onToast,
}: StationeryWriterProps) {
  const [phase, setPhase] = useState<Phase>('unfolding');
  const [wishes, setWishes] = useState<WishItem[]>(() =>
    [0, 1, 2].map((i) => ({
      title: letter.wishes[i]?.title ?? '',
      description: letter.wishes[i]?.description ?? '',
      price: letter.wishes[i]?.price ?? null,
      imageUrl: letter.wishes[i]?.imageUrl ?? '',
    }))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usingOneTimeEdit, setUsingOneTimeEdit] = useState(false);

  const editCount = letter.editCount ?? 0;
  const canUseOneTimeEdit = letter.isSealed && editCount < 1;
  const isReadOnly = letter.isSealed && !usingOneTimeEdit;

  useEffect(() => {
    soundEngine.playPaperRustle();
    const t = window.setTimeout(() => setPhase('writing'), 520);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy && phase === 'writing') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose, phase]);

  const updateWish = (idx: number, patch: Partial<WishItem>) => {
    setError(null);
    setWishes((prev) => prev.map((w, i) => (i === idx ? { ...w, ...patch } : w)));
  };

  const filledCount = wishes.filter((w) => w.title.trim().length > 0).length;
  const overBudgetIdx = wishes.findIndex(
    (w) => w.price !== null && w.price > BUDGET_LIMIT_INR
  );

  const handleSaveDraft = async () => {
    if (isReadOnly) return;
    if (overBudgetIdx !== -1) {
      setError(`Wish ${ROMAN[overBudgetIdx]} must be within the ₹1,000 Secret Santa budget.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await saveWishes(letter.id, wishes, false);
      await onSaved();
      onToast('Your draft parchment has been saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your wishes.');
    } finally {
      setBusy(false);
    }
  };

  const handleSeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;

    if (filledCount < 3) {
      setError('Please inscribe all three wishes before sealing your royal letter.');
      return;
    }
    if (overBudgetIdx !== -1) {
      setError(`Wish ${ROMAN[overBudgetIdx]} exceeds the ₹1,000 Secret Santa budget.`);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await saveWishes(letter.id, wishes, true);
      await onSaved();

      // Cinematic Scene 5: Royal Wax-Sealing Sequence
      setPhase('folding');
      soundEngine.playPaperRustle();

      window.setTimeout(() => {
        soundEngine.playWaxDrop();
      }, 360);

      window.setTimeout(() => {
        setPhase('stamping');
        soundEngine.playWaxStamp();
      }, 720);

      window.setTimeout(() => {
        setPhase('sealed');
      }, 1780);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not seal your letter.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      style={{ backgroundColor: 'rgba(30, 12, 16, 0.72)', backdropFilter: 'blur(5px)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`${letter.name}'s stationery`}
    >
      <div
        className="fixed inset-0"
        onClick={() => {
          if (!busy && (phase === 'writing' || phase === 'sealed')) onClose();
        }}
        aria-hidden="true"
      />

      <AnimatePresence mode="wait">
        {/* === OPENING / FOLDING / STAMPING / SEALED CONFIRMATION === */}
        {phase !== 'writing' && (
          <motion.div
            key={phase === 'unfolding' ? 'unfold' : 'seal-stage'}
            initial={{ opacity: 0, transform: 'scale(0.92) translateY(20px)' }}
            animate={{ opacity: 1, transform: 'scale(1) translateY(0px)' }}
            exit={{ opacity: 0, transform: 'scale(0.96) translateY(-10px)' }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-[440px] flex flex-col items-center text-center"
          >
            {/* Warm golden spotlight illuminating the sealing envelope */}
            {(phase === 'stamping' || phase === 'sealed') && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[130px] -translate-x-1/2 -translate-y-1/2 w-[420px] h-[340px] rounded-full -z-10"
                style={{
                  background:
                    'radial-gradient(circle, rgba(232,190,112,0.42) 0%, rgba(148,28,36,0.14) 50%, transparent 72%)',
                }}
              />
            )}

            <div className="paper-envelope relative w-full h-[264px] rounded-[14px] border border-gold-champagne/65 overflow-visible stage-3d">
              {/* Inner backing */}
              <div
                className="absolute inset-0 rounded-[14px]"
                style={{ background: 'linear-gradient(180deg, #e7d4b3 0%, #f5e9d4 100%)' }}
              />
              {/* Peeking parchment */}
              <motion.div
                className="absolute left-6 right-6 top-7 h-[170px] rounded-t-[8px] border border-gold/35 flex items-start justify-center pt-7"
                style={{ background: 'linear-gradient(180deg, #fffdf7 0%, #f3e6cf 100%)' }}
                animate={{
                  transform: phase === 'unfolding' ? 'translateY(-30px)' : 'translateY(14px)',
                }}
                transition={{ duration: 0.65, ease: [0.76, 0, 0.24, 1] }}
              >
                <span className="font-calligraphy text-3xl text-espresso/75">
                  {letter.name}
                </span>
              </motion.div>

              {/* Envelope pocket folds */}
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

              {/* Animated 3D flap */}
              <motion.div
                className="flap-hinge absolute inset-x-0 top-0 h-[152px] z-20"
                initial={{ transform: phase === 'folding' ? 'rotateX(176deg)' : 'rotateX(0deg)' }}
                animate={{
                  transform: phase === 'unfolding' ? 'rotateX(176deg)' : 'rotateX(0deg)',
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

              {/* Wax Seal Bloom Stamp */}
              {(phase === 'stamping' || phase === 'sealed') && (
                <div className="absolute left-1/2 top-[150px] -translate-x-1/2 -translate-y-1/2 z-30">
                  <RoyalWaxSeal
                    monogram={letter.initial}
                    size="xl"
                    state={phase === 'stamping' ? 'bloom' : 'idle'}
                  />
                </div>
              )}
            </div>

            {phase === 'sealed' ? (
              <motion.div
                initial={{ opacity: 0, transform: 'translateY(14px)' }}
                animate={{ opacity: 1, transform: 'translateY(0px)' }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                className="mt-7 space-y-2.5"
              >
                <h3 className="font-calligraphy text-[2.9rem] leading-tight text-ivory">
                  {usingOneTimeEdit ? 'Updated & permanently sealed.' : 'Your letter is sealed.'}
                </h3>
                <p className="font-royal italic text-[1.16rem] text-gold-pale/90">
                  {usingOneTimeEdit
                    ? 'Your one-time edit is complete. Your wishes are safely locked.'
                    : 'Your wishes are safe. You may still edit them once if needed.'}
                </p>
                <div className="pt-4">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[48px] px-7 py-2.5 rounded-full bg-gold-champagne text-burgundy-deep hover:bg-gold-pale font-display text-[11.5px] tracking-[0.2em] uppercase font-semibold transition-all duration-200 active:scale-[0.97] cursor-pointer"
                  >
                    Return to the Wish Vault
                  </button>
                </div>
              </motion.div>
            ) : (
              <p className="mt-6 font-royal italic text-[1.18rem] text-gold-pale">
                {phase === 'unfolding'
                  ? `Unfolding ${letter.name}’s antique stationery…`
                  : phase === 'folding'
                  ? 'Folding your three wishes with care…'
                  : 'Pressing the royal crimson seal…'}
              </p>
            )}
          </motion.div>
        )}

        {/* === SCENE 4: FULL-SCREEN ANTIQUE STATIONERY === */}
        {phase === 'writing' && (
          <motion.div
            key="stationery"
            initial={{ opacity: 0, transform: 'translateY(26px) scale(0.96)' }}
            animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }}
            exit={{ opacity: 0, transform: 'scale(0.94) translateY(16px)' }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-3xl paper-stationery rounded-[14px] p-3 sm:p-4 my-auto max-h-[92vh] overflow-y-auto"
          >
            <div className="relative border border-gold/55 rounded-[10px] px-5 py-6 sm:px-10 sm:py-8">
              <CornerBracket className="absolute top-2.5 left-2.5 text-gold/70" />
              <CornerBracket className="absolute top-2.5 right-2.5 -scale-x-100 text-gold/70" />
              <CornerBracket className="absolute bottom-2.5 left-2.5 -scale-y-100 text-gold/70" />
              <CornerBracket className="absolute bottom-2.5 right-2.5 -scale-x-100 -scale-y-100 text-gold/70" />

              {/* Top Letterhead */}
              <div className="flex items-start justify-between gap-4">
                <div className="w-9" aria-hidden="true" />
                <div className="text-center">
                  <p className="font-display text-[11px] uppercase tracking-[0.24em] text-muted">
                    {isReadOnly ? 'Sealed Royal Correspondence' : 'Private Christmas Letter'}
                  </p>
                  <p className="font-royal italic text-sm text-bistre mt-0.5">
                    Christmas Eve · December 2026
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  aria-label="Close letter"
                  className="p-2 -mr-2 -mt-2 rounded-full text-muted hover:text-espresso hover:bg-parchment-deep/60 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.6} />
                </button>
              </div>

              <div className="mt-2 text-center">
                <h2 className="font-calligraphy text-[3rem] sm:text-[3.7rem] leading-[1.06] text-espresso">
                  My Dearest Santa,
                </h2>
                <p className="mt-1.5 font-royal italic text-[1.08rem] text-bistre max-w-lg mx-auto">
                  {usingOneTimeEdit
                    ? 'One-time edit unlocked: update your wishes carefully — saving re-seals this letter permanently.'
                    : isReadOnly
                    ? canUseOneTimeEdit
                      ? 'This letter is sealed in crimson wax. You have one chance left to edit or update your wishes.'
                      : 'This letter is permanently sealed. You have already used your one-time edit.'
                    : letter.greeting}
                </p>

                {/* Clear ₹1,000 budget indicator */}
                <div className="mt-3.5 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-gold/50 bg-ivory/80 font-royal text-[0.96rem] text-burgundy font-medium">
                  <IndianRupee className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Your Secret Santa has ₹1,000 to spend.</span>
                </div>
              </div>

              <StarCrestDivider className="my-5" />

              {error && (
                <div
                  role="alert"
                  className="mb-5 px-4 py-2.5 rounded-[8px] border border-wax/45 bg-wax/8 text-wax text-sm text-center font-letter"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSeal} className="space-y-6">
                {[0, 1, 2].map((idx) => {
                  const wish = wishes[idx];
                  const overBudget = wish.price !== null && wish.price > BUDGET_LIMIT_INR;
                  const safeUrl = sanitizeSafeUrl(wish.imageUrl);
                  const showPreview = isLikelyImageUrl(safeUrl);

                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, transform: 'translateY(10px)' }}
                      animate={{ opacity: 1, transform: 'translateY(0px)' }}
                      transition={{ duration: 0.4, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                      className={`pb-5 ${idx < 2 ? 'border-b border-gold/25' : ''}`}
                    >
                      <div className="flex items-start gap-3.5 sm:gap-5">
                        <span className="font-display text-lg text-wax font-medium w-7 pt-1.5 text-center shrink-0">
                          {ROMAN[idx]}
                        </span>

                        <div className="flex-1 space-y-3 min-w-0">
                          {/* Row 1: Gift name + Estimated ₹ price */}
                          <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3 sm:gap-5">
                            <div>
                              <label
                                htmlFor={`title-${idx}`}
                                className="block font-display text-[10.5px] uppercase tracking-[0.16em] text-muted mb-1"
                              >
                                Wish {ROMAN[idx]} · Gift Name
                              </label>
                              <input
                                id={`title-${idx}`}
                                type="text"
                                readOnly={isReadOnly}
                                maxLength={120}
                                value={wish.title}
                                onChange={(e) => updateWish(idx, { title: e.target.value })}
                                placeholder={
                                  idx === 0
                                    ? 'A leather-bound notebook…'
                                    : idx === 1
                                    ? 'A cosy winter scarf…'
                                    : 'Warm brass table lamp…'
                                }
                                className="ink-rule-input w-full py-1.5 font-royal italic text-[1.28rem] text-espresso placeholder:text-muted/50"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`price-${idx}`}
                                className="block font-display text-[10.5px] uppercase tracking-[0.16em] text-muted mb-1"
                              >
                                Est. Price (₹)
                              </label>
                              <input
                                id={`price-${idx}`}
                                type="number"
                                min={0}
                                max={BUDGET_LIMIT_INR}
                                readOnly={isReadOnly}
                                value={wish.price ?? ''}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  updateWish(idx, {
                                    price: raw === '' ? null : Number(raw),
                                  });
                                }}
                                placeholder="e.g. 750"
                                className={`ink-rule-input w-full py-1.5 font-royal text-[1.16rem] tabular-nums placeholder:text-muted/50 ${
                                  overBudget ? 'text-wax border-wax' : 'text-espresso'
                                }`}
                              />
                              {overBudget && (
                                <p className="mt-1 text-xs text-wax font-letter">
                                  Max ₹1,000 please.
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Row 2: Optional description */}
                          <div>
                            <label
                              htmlFor={`desc-${idx}`}
                              className="block font-display text-[10px] uppercase tracking-[0.15em] text-muted/90 mb-0.5"
                            >
                              Details (optional)
                            </label>
                            <input
                              id={`desc-${idx}`}
                              type="text"
                              readOnly={isReadOnly}
                              maxLength={360}
                              value={wish.description}
                              onChange={(e) =>
                                updateWish(idx, { description: e.target.value })
                              }
                              placeholder="Colour, size, brand, or why it would make you smile"
                              className="ink-rule-input w-full py-1 font-letter text-[0.96rem] text-bistre placeholder:text-muted/45"
                            />
                          </div>

                          {/* Row 3: Optional reference image or link URL */}
                          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                            <div className="flex-1 min-w-0">
                              <label
                                htmlFor={`img-${idx}`}
                                className="inline-flex items-center gap-1 font-display text-[10px] uppercase tracking-[0.15em] text-muted/90 mb-0.5"
                              >
                                <ImageIcon className="w-3 h-3" strokeWidth={1.6} />
                                <span>Reference image or link (optional)</span>
                              </label>
                              <input
                                id={`img-${idx}`}
                                type="url"
                                readOnly={isReadOnly}
                                maxLength={500}
                                value={wish.imageUrl}
                                onChange={(e) =>
                                  updateWish(idx, { imageUrl: e.target.value })
                                }
                                placeholder="https://…"
                                className="ink-rule-input w-full py-1 font-letter text-[0.9rem] text-bistre placeholder:text-muted/45"
                              />
                            </div>
                            {safeUrl && (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 inline-flex items-center gap-1.5 font-royal italic text-sm text-burgundy underline decoration-gold/60 underline-offset-4 hover:text-wax"
                              >
                                <span>Preview link</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>

                          {/* Tiny framed parchment preview when URL is an image */}
                          {showPreview && (
                            <div className="pt-1 flex items-center gap-3">
                              <div className="w-16 h-16 rounded-[6px] border border-gold/50 bg-ivory p-1 overflow-hidden shadow-sm">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={safeUrl}
                                  alt={wish.title || `Wish ${ROMAN[idx]} reference`}
                                  className="w-full h-full object-cover rounded-[4px]"
                                />
                              </div>
                              {wish.price !== null && (
                                <span className="font-royal text-sm italic text-muted">
                                  Estimated {formatINR(wish.price)}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}

                {/* Signature */}
                <div className="pt-2 text-right">
                  <p className="font-royal italic text-sm text-muted">With warmth &amp; love,</p>
                  <p className="font-calligraphy text-[2.45rem] text-espresso leading-tight">
                    {letter.name}
                  </p>
                </div>

                {/* Footer Controls */}
                <div className="pt-4 border-t border-gold/35 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  {isReadOnly ? (
                    <>
                      <p className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-sm italic text-muted font-royal">
                        <Lock className="w-3.5 h-3.5 text-wax" strokeWidth={1.7} />
                        <span>
                          {canUseOneTimeEdit
                            ? 'Sealed — 1 edit remaining. Santa’s pick stays secret.'
                            : 'Permanently sealed — your one-time edit has been used.'}
                        </span>
                      </p>
                      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5">
                        {canUseOneTimeEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setUsingOneTimeEdit(true);
                              onToast('One-time edit unlocked — save to permanently re-seal.');
                            }}
                            className="min-h-[46px] px-5 py-2.5 rounded-[9px] bg-wax text-ivory border border-wax-dark hover:bg-wax-bright font-display text-[11px] tracking-[0.16em] uppercase font-semibold transition-colors cursor-pointer"
                          >
                            Edit Wishes (1 left)
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onClose}
                          className="min-h-[46px] px-6 py-2.5 rounded-[9px] bg-espresso text-ivory hover:bg-burgundy font-display text-[11px] tracking-[0.18em] uppercase font-medium transition-colors cursor-pointer"
                        >
                          Return to Vault
                        </button>
                      </div>
                    </>
                  ) : usingOneTimeEdit ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setWishes(
                            [0, 1, 2].map((i) => ({
                              title: letter.wishes[i]?.title ?? '',
                              description: letter.wishes[i]?.description ?? '',
                              price: letter.wishes[i]?.price ?? null,
                              imageUrl: letter.wishes[i]?.imageUrl ?? '',
                            }))
                          );
                          setUsingOneTimeEdit(false);
                        }}
                        disabled={busy}
                        className="min-h-[46px] px-5 py-2.5 rounded-[9px] border border-gold/55 text-bistre hover:text-espresso hover:border-gold font-display text-[11px] tracking-[0.16em] uppercase font-medium transition-colors cursor-pointer"
                      >
                        Cancel Edit
                      </button>

                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[48px] px-7 py-2.5 rounded-[9px] bg-wax text-ivory border border-wax-dark hover:bg-wax-bright font-display text-[11.5px] tracking-[0.18em] uppercase font-semibold inline-flex items-center justify-center gap-2.5 shadow-[0_14px_26px_-12px_rgba(148,28,36,0.68)] transition-all duration-200 active:scale-[0.97] disabled:opacity-65 cursor-pointer"
                      >
                        {busy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Stamp className="w-4 h-4 text-gold-pale" strokeWidth={1.7} />
                        )}
                        <span>Save &amp; Re-Seal (Final)</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleSaveDraft()}
                        disabled={busy}
                        className="min-h-[46px] px-5 py-2.5 rounded-[9px] border border-gold/55 text-bistre hover:text-espresso hover:border-gold font-display text-[11px] tracking-[0.16em] uppercase font-medium transition-colors cursor-pointer"
                      >
                        Save Draft
                      </button>

                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[48px] px-7 py-2.5 rounded-[9px] bg-wax text-ivory border border-wax-dark hover:bg-wax-bright font-display text-[11.5px] tracking-[0.18em] uppercase font-semibold inline-flex items-center justify-center gap-2.5 shadow-[0_14px_26px_-12px_rgba(148,28,36,0.68)] transition-all duration-200 active:scale-[0.97] disabled:opacity-65 cursor-pointer"
                      >
                        {busy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Stamp className="w-4 h-4 text-gold-pale" strokeWidth={1.7} />
                        )}
                        <span>Seal My Letter</span>
                      </button>
                    </>
                  )}
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
