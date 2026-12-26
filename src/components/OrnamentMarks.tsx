export function CornerBracket({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={`w-8 h-8 pointer-events-none select-none ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.15"
      aria-hidden="true"
    >
      <path d="M2 38V11C2 6.03 6.03 2 11 2h27" />
      <path d="M7 38V13C7 9.69 9.69 7 13 7h25" strokeOpacity="0.48" />
      <circle cx="11" cy="11" r="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function StarCrestDivider({
  tone = 'dark',
  className = '',
}: {
  tone?: 'dark' | 'light';
  className?: string;
}) {
  const starColor = tone === 'light' ? 'text-gold-champagne' : 'text-wax';
  const lineGrad =
    tone === 'light'
      ? 'from-transparent to-gold-champagne/65'
      : 'from-transparent to-gold/60';
  const lineGradR =
    tone === 'light'
      ? 'from-gold-champagne/65 to-transparent'
      : 'from-gold/60 to-transparent';

  return (
    <div
      className={`flex items-center justify-center gap-4 ${className}`}
      aria-hidden="true"
    >
      <span className={`h-px w-16 sm:w-24 bg-gradient-to-r ${lineGrad}`} />
      <svg viewBox="0 0 24 24" className={`w-4 h-4 ${starColor}`} fill="currentColor">
        <path d="M12 1.5L14.2 9.4L22.5 12L14.2 14.6L12 22.5L9.8 14.6L1.5 12L9.8 9.4L12 1.5Z" />
      </svg>
      <span className={`h-px w-16 sm:w-24 bg-gradient-to-r ${lineGradR}`} />
    </div>
  );
}

export function EvergreenCrest({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 86"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* Guiding Bethlehem star */}
      <path
        d="M40 3L42.2 10.6L50 13L42.2 15.4L40 23L37.8 15.4L30 13L37.8 10.6L40 3Z"
        fill="#d6b676"
      />
      {/* Refined geometric layered evergreen silhouettes */}
      <path
        d="M40 25L56 44H24L40 25Z"
        stroke="#d6b676"
        strokeOpacity="0.82"
        strokeWidth="1.2"
        fill="rgba(30, 63, 49, 0.52)"
      />
      <path
        d="M40 38L62 60H18L40 38Z"
        stroke="#d6b676"
        strokeOpacity="0.72"
        strokeWidth="1.2"
        fill="rgba(30, 63, 49, 0.58)"
      />
      <path
        d="M40 52L68 75H12L40 52Z"
        stroke="#d6b676"
        strokeOpacity="0.62"
        strokeWidth="1.2"
        fill="rgba(30, 63, 49, 0.64)"
      />
      <rect x="36.5" y="75" width="7" height="8" rx="1" fill="#b0883b" fillOpacity="0.85" />
      <circle cx="40" cy="49" r="1.7" fill="#c4323b" />
      <circle cx="31" cy="64" r="1.6" fill="#d6b676" />
      <circle cx="50" cy="65" r="1.6" fill="#c4323b" />
    </svg>
  );
}
