'use client';

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { StarCrestDivider } from './OrnamentMarks';

interface VaultDialogProps {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'crimson' | 'forest';
  onConfirm: () => void;
  onCancel: () => void;
}

export function VaultDialog({
  title,
  body,
  confirmLabel,
  cancelLabel = 'Go back',
  tone = 'crimson',
  onConfirm,
  onCancel,
}: VaultDialogProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(26, 9, 13, 0.66)', backdropFilter: 'blur(4px)' }}
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onCancel} aria-hidden="true" />
      <motion.div
        initial={{ opacity: 0, transform: 'scale(0.94) translateY(14px)' }}
        animate={{ opacity: 1, transform: 'scale(1) translateY(0px)' }}
        exit={{ opacity: 0, transform: 'scale(0.96) translateY(8px)' }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-md paper-stationery rounded-[14px] p-3"
      >
        <div className="border border-gold/55 rounded-[10px] px-6 py-7 text-center">
          <h3 className="font-royal text-[1.68rem] leading-tight text-espresso font-semibold">
            {title}
          </h3>
          <StarCrestDivider className="my-4" />
          <p className="font-letter text-[0.98rem] text-bistre leading-relaxed">{body}</p>
          <div className="mt-7 flex flex-col-reverse sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-5 py-2.5 rounded-[9px] border border-gold/55 text-bistre hover:text-espresso hover:border-gold font-display text-[11px] tracking-[0.15em] uppercase cursor-pointer"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`min-h-[44px] px-6 py-2.5 rounded-[9px] text-ivory font-display text-[11px] tracking-[0.15em] uppercase font-semibold cursor-pointer ${
                tone === 'forest'
                  ? 'bg-forest hover:bg-forest-deep border border-forest-deep'
                  : 'bg-wax hover:bg-wax-bright border border-wax-dark'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
