import { useId } from 'react';
import './CashDriftLogo.css';

export interface CashDriftLogoProps {
  size?: number;
  variant?: 'color' | 'mono-dark' | 'mono-light';
  /** Automatically uses simplified geometry (no hairline/corner ticks) at <=26px */
  simplified?: boolean;
  className?: string;
}

/**
 * Approved CashDrift Brand Emblem — Concept C ("Crested Reserve").
 * Exact approved design:
 * - Indigo back banknote tilted -11°
 * - Satin teal front banknote tilted +4° with hairline frame & engraved corner ticks
 * - Embossed metallic circular coin seal centered on the front note with balance bars
 */
export function CashDriftLogo({
  size = 48,
  variant = 'color',
  simplified,
  className = '',
}: CashDriftLogoProps) {
  const uid = useId().replace(/:/g, '');
  const isSmall = simplified ?? size <= 26;
  const monoDark = variant === 'mono-dark';
  const isColor = variant === 'color';

  const inkStrong = monoDark ? '#1B1830' : '#F2EFFA';
  const inkSoft = monoDark ? '#585470' : '#B8B3CC';

  const backNoteGrad = `cd-res-back-${uid}`;
  const frontNoteGrad = `cd-res-front-${uid}`;
  const sealGrad = `cd-res-seal-${uid}`;
  const sealFaceGrad = `cd-res-seal-face-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`cd-logo ${className}`}
      aria-hidden="true"
    >
      {isColor ? (
        <defs>
          <linearGradient id={backNoteGrad} x1="8" y1="12" x2="54" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6B65E3" />
            <stop offset="100%" stopColor="#322D8A" />
          </linearGradient>
          <linearGradient id={frontNoteGrad} x1="10" y1="20" x2="56" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1496A1" />
            <stop offset="100%" stopColor="#09565E" />
          </linearGradient>
          <linearGradient id={sealGrad} x1="22" y1="24" x2="44" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5F3FF" />
            <stop offset="52%" stopColor="#C9C3F7" />
            <stop offset="100%" stopColor="#7ADCE2" />
          </linearGradient>
          <radialGradient id={sealFaceGrad} cx="32" cy="32" r="10" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3A349A" />
            <stop offset="100%" stopColor="#181943" />
          </radialGradient>
        </defs>
      ) : null}

      {/* Back banknote layer (indigo) tilted subtly upward */}
      <g transform="rotate(-11 32 32)" className="cd-logo__note-back">
        <rect
          x="8"
          y="15"
          width="46"
          height="28"
          rx="5.5"
          fill={isColor ? `url(#${backNoteGrad})` : inkSoft}
        />
        {!isSmall ? (
          <rect
            x="11.5"
            y="18.5"
            width="39"
            height="21"
            rx="3.2"
            stroke="#E9E4F6"
            strokeOpacity="0.28"
            strokeWidth="0.9"
          />
        ) : null}
      </g>

      {/* Front banknote layer (satin teal) */}
      <g transform="rotate(4 33 35)" className="cd-logo__note-front">
        <rect
          x="9"
          y="21"
          width="47"
          height="29"
          rx="5.5"
          fill={isColor ? `url(#${frontNoteGrad})` : inkStrong}
          stroke={isColor ? '#8AE6EC' : monoDark ? '#FFFFFF' : '#12111D'}
          strokeOpacity={isColor ? 0.35 : 0.3}
          strokeWidth="0.9"
        />
        {!isSmall ? (
          <>
            <rect
              x="12.5"
              y="24.5"
              width="40"
              height="22"
              rx="3.2"
              stroke="#D5F4F6"
              strokeOpacity="0.32"
              strokeWidth="0.85"
            />
            <path d="M16 28.5H19.5M16 28.5V32" stroke="#E9FCFD" strokeOpacity="0.55" strokeWidth="1" strokeLinecap="round" />
            <path d="M49 42.5H45.5M49 42.5V39" stroke="#E9FCFD" strokeOpacity="0.55" strokeWidth="1" strokeLinecap="round" />
          </>
        ) : null}
      </g>

      {/* Embossed circular medallion seal centered on front note */}
      <g className="cd-logo__seal">
        <circle
          cx="32.5"
          cy="35.5"
          r={isSmall ? 10.5 : 10}
          fill={isColor ? `url(#${sealGrad})` : monoDark ? '#FFFFFF' : '#12111D'}
        />
        <circle
          cx="32.5"
          cy="35.5"
          r="7.8"
          fill={isColor ? `url(#${sealFaceGrad})` : inkStrong}
        />
        <path
          d="M28.3 33.4H36.7M28.3 37.3H34.2"
          stroke={isColor ? '#F2EFFA' : monoDark ? '#FFFFFF' : '#12111D'}
          strokeWidth={isSmall ? 2.4 : 2.1}
          strokeLinecap="round"
        />
        {!isSmall ? (
          <circle cx="36.2" cy="37.3" r="1.15" fill={isColor ? '#6EE0E7' : inkSoft} />
        ) : null}
      </g>
    </svg>
  );
}
