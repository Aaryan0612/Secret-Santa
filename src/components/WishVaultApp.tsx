'use client';

import { useCallback, useEffect, useState } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, ArrowLeft, IndianRupee, Loader2 } from 'lucide-react';
import { AtmosphereCanvas } from './AtmosphereCanvas';
import { CastleRoomScene } from './CastleRoomScene';
import { WelcomeScene } from './WelcomeScene';
import { RoyalLetterCard } from './RoyalLetterCard';
import { StationeryWriter } from './StationeryWriter';
import { SantaRevealModal } from './SantaRevealModal';
import { VaultDialog } from './VaultDialog';
import { StarCrestDivider } from './OrnamentMarks';
import {
  claimSantaRecipient,
  clearSantaClaim,
  fetchLetter,
  fetchVaultState,
  resetVault,
} from '@/lib/api';
import { soundEngine } from '@/lib/sound';
import type { LetterDetail, LetterSummary, MemberId } from '@/lib/types';

type Scene = 'welcome' | 'vault';

interface PendingConfirm {
  kind: 'claim-santa' | 'view-sealed-owner' | 'clear-claim' | 'reset-vault';
  letter?: LetterSummary;
}

export function WishVaultApp() {
  const [scene, setScene] = useState<Scene>('welcome');
  const [candleLit, setCandleLit] = useState(false);
  const [entering, setEntering] = useState(false);
  const [lightSweep, setLightSweep] = useState(false);

  const [letters, setLetters] = useState<LetterSummary[]>([]);
  const [claimedSantaFor, setClaimedSantaFor] = useState<MemberId | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [writerLetter, setWriterLetter] = useState<LetterDetail | null>(null);
  const [santaLetter, setSantaLetter] = useState<LetterDetail | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadState = useCallback(async () => {
    try {
      const res = await fetchVaultState();
      setLetters(res.letters);
      setClaimedSantaFor(res.claimedSantaFor);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Could not reach the Christmas Wish Vault right now.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
    return () => soundEngine.dispose();
  }, [loadState]);

  const handleEnterVault = () => {
    if (entering) return;
    setEntering(true);
    setLightSweep(true);
    soundEngine.enterVault();

    window.setTimeout(() => {
      setScene('vault');
      setEntering(false);
    }, 560);

    window.setTimeout(() => {
      setLightSweep(false);
    }, 1250);
  };

  const handleReturnWelcome = () => {
    setLightSweep(true);
    soundEngine.enterWelcome();
    window.setTimeout(() => setScene('welcome'), 260);
    window.setTimeout(() => setLightSweep(false), 820);
  };

  const openOwnerLetter = async (letter: LetterSummary) => {
    soundEngine.enterLetter();
    try {
      const detail = await fetchLetter(letter.id, 'owner');
      setWriterLetter(detail);
    } catch (err) {
      soundEngine.leaveLetter();
      showToast(err instanceof Error ? err.message : 'Could not open stationery.');
    }
  };

  const openSantaLetter = async (letter: LetterSummary) => {
    soundEngine.enterLetter();
    try {
      const detail = await fetchLetter(letter.id, 'santa');
      setSantaLetter(detail);
    } catch (err) {
      soundEngine.leaveLetter();
      showToast(err instanceof Error ? err.message : 'Could not open this sealed letter.');
    }
  };

  const handleWriteOrViewOwner = (letter: LetterSummary) => {
    if (letter.isSealed) {
      setPendingConfirm({ kind: 'view-sealed-owner', letter });
      return;
    }
    void openOwnerLetter(letter);
  };

  const handleConfirmAction = async () => {
    const current = pendingConfirm;
    setPendingConfirm(null);
    if (!current) return;

    if (current.kind === 'view-sealed-owner' && current.letter) {
      await openOwnerLetter(current.letter);
      return;
    }

    if (current.kind === 'claim-santa' && current.letter) {
      try {
        const res = await claimSantaRecipient(current.letter.id);
        setClaimedSantaFor(res.claimedSantaFor);
        await openSantaLetter(current.letter);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not confirm recipient.');
      }
      return;
    }

    if (current.kind === 'clear-claim') {
      try {
        await clearSantaClaim();
        setClaimedSantaFor(null);
        showToast('Recipient confirmation cleared for this browser.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not clear confirmation.');
      }
      return;
    }

    if (current.kind === 'reset-vault') {
      try {
        await resetVault();
        await loadState();
        showToast('All three envelopes have been freshly cleared.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not reset the vault.');
      }
    }
  };

  const claimedSantaName =
    letters.find((l) => l.id === claimedSantaFor)?.name ?? null;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative min-h-dvh transition-colors duration-1000 ${
          scene === 'vault'
            ? 'scene-desk-room text-espresso'
            : candleLit
            ? 'bg-[#120806] text-ivory'
            : 'bg-[#05060a] text-[#e7eef9]'
        }`}
      >
        {scene === 'welcome' ? (
          <CastleRoomScene candleLit={candleLit} />
        ) : (
          <AtmosphereCanvas variant="desk" />
        )}

        {/* Dramatic golden light sweep when entering the vault */}
        <AnimatePresence>
          {lightSweep && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.96, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.98, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-0 z-50 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse 85% 75% at 50% 50%, rgba(255,242,208,0.98) 0%, rgba(226,184,104,0.62) 48%, rgba(43,11,18,0.28) 100%)',
              }}
            />
          )}
        </AnimatePresence>

        {/* Minimal header — sound & snow controls removed (always ON!) */}
        {scene === 'vault' && (
          <header className="relative z-20 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-5 min-h-[44px] flex items-center justify-start">
            <button
              type="button"
              onClick={handleReturnWelcome}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-gold/45 bg-ivory/85 text-bistre hover:text-espresso hover:border-gold font-display text-[10.5px] tracking-[0.16em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.7} />
              <span>Entrance</span>
            </button>
          </header>
        )}

        <AnimatePresence mode="wait">
          {scene === 'welcome' ? (
            <WelcomeScene
              key="welcome"
              candleLit={candleLit}
              onLightCandle={() => setCandleLit(true)}
              onPutOutCandle={() => setCandleLit(false)}
              onEnter={handleEnterVault}
              entering={entering}
            />
          ) : (
            <motion.main
              key="vault"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
              className="relative z-10 w-full max-w-5xl mx-auto px-5 sm:px-8 pt-3 pb-16 min-h-[calc(100vh-64px)] flex flex-col"
            >
              <div className="max-w-2xl mx-auto text-center pt-2 pb-10 sm:pb-12">
                <p className="font-display text-[11px] uppercase tracking-[0.26em] text-burgundy/90 font-medium">
                  Royal Correspondence Room
                </p>
                <h1 className="font-calligraphy text-[3.2rem] sm:text-[4.4rem] leading-[1.06] text-espresso mt-1">
                  The Christmas Wish Vault
                </h1>
                <StarCrestDivider className="mt-2.5 mb-4" />
                <p className="font-royal text-[1.14rem] sm:text-[1.24rem] text-bistre leading-relaxed">
                  Three personalised letters rest on the desk — inscribe your three wishes, seal them in crimson wax, and break only the seal meant for you.
                </p>
                <div className="mt-4 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-gold/55 bg-ivory/85 font-royal text-[0.95rem] text-burgundy font-medium">
                  <IndianRupee className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Your Secret Santa has ₹1,000 to spend.</span>
                </div>
              </div>

              <div className="flex-1">
                {loading ? (
                  <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted">
                    <Loader2 className="w-6 h-6 animate-spin text-gold" />
                    <p className="font-royal italic text-lg">Arranging the correspondence desk…</p>
                  </div>
                ) : loadError ? (
                  <div className="max-w-md mx-auto paper-stationery rounded-[12px] p-8 text-center border border-wax/35">
                    <p className="font-royal text-xl text-espresso">{loadError}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setLoading(true);
                        void loadState();
                      }}
                      className="mt-5 min-h-[44px] px-5 py-2 rounded-[9px] bg-wax text-ivory font-display text-[11px] tracking-[0.16em] uppercase cursor-pointer"
                    >
                      Try Again
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8 items-stretch">
                    {letters.map((letter, index) => (
                      <RoyalLetterCard
                        key={letter.id}
                        letter={letter}
                        index={index}
                        claimedSantaFor={claimedSantaFor}
                        claimedSantaName={claimedSantaName}
                        onWriteOrViewOwner={handleWriteOrViewOwner}
                        onConfirmSantaYes={(l) =>
                          setPendingConfirm({ kind: 'claim-santa', letter: l })
                        }
                        onOpenAsSanta={(l) => void openSantaLetter(l)}
                      />
                    ))}
                  </div>
                )}
              </div>

              <footer className="mt-14 pt-6 border-t border-gold/35 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted">
                <p className="font-royal italic text-[0.98rem] text-bistre text-center sm:text-left">
                  Trust-based family confirmation · Physical paper chits decide who opens each letter.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-5 font-letter">
                  {claimedSantaFor && (
                    <button
                      type="button"
                      onClick={() => setPendingConfirm({ kind: 'clear-claim' })}
                      className="underline decoration-gold/60 underline-offset-4 hover:text-espresso transition-colors cursor-pointer py-1"
                    >
                      Change Secret Santa confirmation
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPendingConfirm({ kind: 'reset-vault' })}
                    className="inline-flex items-center gap-1.5 text-muted hover:text-wax transition-colors cursor-pointer py-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Reset Vault</span>
                  </button>
                </div>
              </footer>
            </motion.main>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {writerLetter && (
            <StationeryWriter
              key="writer-modal"
              letter={writerLetter}
              onClose={() => {
                soundEngine.leaveLetter();
                setWriterLetter(null);
              }}
              onSaved={loadState}
              onToast={showToast}
            />
          )}

          {santaLetter && (
            <SantaRevealModal
              key="santa-modal"
              letter={santaLetter}
              onClose={() => {
                soundEngine.leaveLetter();
                setSantaLetter(null);
              }}
              onToast={showToast}
            />
          )}

          {pendingConfirm?.kind === 'claim-santa' && pendingConfirm.letter && (
            <VaultDialog
              key="confirm-claim"
              title={`Confirm you are ${pendingConfirm.letter.name}’s Secret Santa`}
              body={`This trust-based confirmation unlocks only ${pendingConfirm.letter.name}’s letter in your browser session. Please answer honestly according to your physical paper chit.`}
              confirmLabel="Yes, break the seal"
              cancelLabel="No, keep it sealed"
              tone="crimson"
              onConfirm={() => void handleConfirmAction()}
              onCancel={() => setPendingConfirm(null)}
            />
          )}

          {pendingConfirm?.kind === 'view-sealed-owner' && pendingConfirm.letter && (
            <VaultDialog
              key="confirm-owner"
              title={`Are you ${pendingConfirm.letter.name}?`}
              body={
                (pendingConfirm.letter.editCount ?? 0) < 1
                  ? `Only open this if you are ${pendingConfirm.letter.name}. You have 1 chance left to edit or update your wishes before it is permanently sealed. Your Secret Santa’s gift choice stays completely hidden.`
                  : `This letter is permanently sealed (one-time edit already used). Only open it if you are ${pendingConfirm.letter.name}. Your Secret Santa’s gift choice stays completely hidden.`
              }
              confirmLabel={
                (pendingConfirm.letter.editCount ?? 0) < 1
                  ? 'Yes, open my letter'
                  : 'Yes, view my letter'
              }
              cancelLabel="Keep it closed"
              tone="forest"
              onConfirm={() => void handleConfirmAction()}
              onCancel={() => setPendingConfirm(null)}
            />
          )}

          {pendingConfirm?.kind === 'clear-claim' && (
            <VaultDialog
              key="confirm-clear"
              title="Reset your Secret Santa confirmation?"
              body="This only clears the recipient lock for this browser session so you can select the correct letter. All sealed wishes remain safely stored."
              confirmLabel="Reset confirmation"
              tone="crimson"
              onConfirm={() => void handleConfirmAction()}
              onCancel={() => setPendingConfirm(null)}
            />
          )}

          {pendingConfirm?.kind === 'reset-vault' && (
            <VaultDialog
              key="confirm-reset"
              title="Clear the entire Wish Vault?"
              body="This erases all inscribed wishes, wax seals, and Secret Santa gift choices for Aaryan, Manisha, and Ganesh so you can begin a fresh Christmas game."
              confirmLabel="Erase Everything"
              cancelLabel="Keep Our Letters"
              tone="crimson"
              onConfirm={() => void handleConfirmAction()}
              onCancel={() => setPendingConfirm(null)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, transform: 'translate(-50%, 14px) scale(0.96)' }}
              animate={{ opacity: 1, transform: 'translate(-50%, 0px) scale(1)' }}
              exit={{ opacity: 0, transform: 'translate(-50%, 8px) scale(0.97)' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="fixed bottom-6 left-1/2 z-50 pointer-events-none"
            >
              <div className="px-5 py-2.5 rounded-full bg-burgundy-deep text-ivory border border-gold-champagne/55 shadow-[0_14px_32px_-10px_rgba(20,6,8,0.65)] font-royal text-[1rem] tracking-wide flex items-center gap-2 whitespace-nowrap">
                <span className="text-gold-champagne" aria-hidden="true">✦</span>
                <span>{toast}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
