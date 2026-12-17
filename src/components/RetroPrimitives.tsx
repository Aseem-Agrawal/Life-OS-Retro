import React from 'react';
import { playClick } from '../utils/sound';

export const RETRO_COLORS = {
  bgPage: '#14151B',
  bgCard: '#1B1F2B',
  ink: '#090A0F',
  divider: '#2D324D',
  textPrimary: '#F4EFE6',
  textSecondary: '#A3A09A',
  red: '#E7363C',
  orange: '#F56438',
  yellow: '#FCAB20',
  teal: '#59AC99',
  blue: '#3E446E',
} as const;

export function RetroStripe({ className = '' }: { className?: string }) {
  return (
    <div className={`flex h-1 w-full overflow-hidden ${className}`} aria-hidden="true">
      <div className="flex-1 bg-[#E7363C]" />
      <div className="flex-1 bg-[#F56438]" />
      <div className="flex-1 bg-[#FCAB20]" />
      <div className="flex-1 bg-[#59AC99]" />
      <div className="flex-1 bg-[#3E446E]" />
    </div>
  );
}

interface RetroCardProps {
  children: React.ReactNode;
  featured?: boolean;
  className?: string;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  accentColor?: string;
  noPadding?: boolean;
}

export function RetroCard({
  children,
  featured = false,
  className = '',
  headerLeft,
  headerRight,
  accentColor,
  noPadding = false,
}: RetroCardProps) {
  return (
    <section className={`retro-box overflow-hidden ${className}`}>
      {featured && <RetroStripe />}
      {!featured && accentColor && (
        <div className="h-1 w-full" style={{ backgroundColor: accentColor }} />
      )}
      {(headerLeft || headerRight) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#090A0F] bg-[#161924] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">{headerLeft}</div>
          <div className="flex items-center gap-2">{headerRight}</div>
        </div>
      )}
      <div className={noPadding ? '' : 'p-4 sm:p-5'}>{children}</div>
    </section>
  );
}

interface RetroButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'orange' | 'yellow' | 'teal' | 'red' | 'blue' | 'surface';
  size?: 'sm' | 'md' | 'lg';
}

const VARIANT_CLASSES: Record<NonNullable<RetroButtonProps['variant']>, string> = {
  orange: 'bg-[#F56438] text-[#090A0F] hover:bg-[#ff744b]',
  yellow: 'bg-[#FCAB20] text-[#090A0F] hover:bg-[#ffba42]',
  teal: 'bg-[#59AC99] text-[#090A0F] hover:bg-[#6bc0ad]',
  red: 'bg-[#E7363C] text-[#F4EFE6] hover:bg-[#f1484e]',
  blue: 'bg-[#3E446E] text-[#F4EFE6] hover:bg-[#4d5485]',
  surface: 'bg-[#1B1F2B] text-[#F4EFE6] hover:bg-[#232838]',
};

const SIZE_CLASSES: Record<NonNullable<RetroButtonProps['size']>, string> = {
  sm: 'px-2.5 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
};

export function RetroButton({
  variant = 'orange',
  size = 'md',
  type = 'button',
  className = '',
  children,
  onClick,
  ...props
}: RetroButtonProps) {
  return (
    <button
      type={type}
      onClick={(e) => {
        playClick();
        onClick?.(e);
      }}
      className={`retro-btn inline-flex items-center justify-center gap-2 font-bold tracking-tight cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function RubberStamp({
  label,
  color = '#59AC99',
  tilt = '-3deg',
  className = '',
}: {
  label: string;
  color?: string;
  tilt?: string;
  className?: string;
}) {
  return (
    <span
      className={`retro-stamp px-2 py-0.5 text-[10px] font-bold leading-none select-none ${className}`}
      style={{ color, borderColor: color, transform: `rotate(${tilt})` }}
    >
      {label}
    </span>
  );
}

export function MicroLabel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`font-mono-retro text-[11px] font-bold uppercase tracking-[0.14em] text-[#A3A09A] ${className}`}
    >
      {children}
    </span>
  );
}

export function SegmentedRetroMeter({
  value,
  max,
  color = '#FCAB20',
  segments = 12,
}: {
  value: number;
  max: number;
  color?: string;
  segments?: number;
}) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const filledCount = Math.round(ratio * segments);
  return (
    <div className="flex gap-1" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      {Array.from({ length: segments }).map((_, i) => {
        const active = i < filledCount;
        return (
          <div
            key={i}
            className="h-3 flex-1 border-2 border-[#090A0F] transition-colors"
            style={{ backgroundColor: active ? color : '#14151B' }}
          />
        );
      })}
    </div>
  );
}

/* ==========================================================================
   FLAT CEL-SHADED CARTOON SVG ILLUSTRATIONS (stroke="#090A0F", strokeWidth=2.2)
   ========================================================================== */

export function RetroTvSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <line x1="22" y1="8" x2="31" y2="18" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="44" y1="6" x2="34" y2="18" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="21" cy="7" r="2.5" fill="#E7363C" stroke="#090A0F" strokeWidth="2.2" />
      <circle cx="45" cy="6" r="2.5" fill="#FCAB20" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="8" y="18" width="48" height="36" rx="4" fill="#F56438" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="13" y="23" width="29" height="26" rx="2" fill="#14151B" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="17" y="27" width="4" height="18" fill="#E7363C" />
      <rect x="21" y="27" width="4" height="18" fill="#F56438" />
      <rect x="25" y="27" width="4" height="18" fill="#FCAB20" />
      <rect x="29" y="27" width="4" height="18" fill="#59AC99" />
      <rect x="33" y="27" width="5" height="18" fill="#3E446E" />
      <circle cx="48.5" cy="28" r="3.5" fill="#FCAB20" stroke="#090A0F" strokeWidth="2.2" />
      <circle cx="48.5" cy="38" r="3.5" fill="#59AC99" stroke="#090A0F" strokeWidth="2.2" />
      <line x1="16" y1="54" x2="14" y2="59" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="48" y1="54" x2="50" y2="59" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function MemoPadSvg({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect x="12" y="10" width="36" height="44" rx="2" fill="#FCAB20" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="12" y="10" width="36" height="9" rx="1" fill="#F56438" stroke="#090A0F" strokeWidth="2.2" />
      <circle cx="19" cy="10" r="2.2" fill="#14151B" stroke="#090A0F" strokeWidth="1.8" />
      <circle cx="30" cy="10" r="2.2" fill="#14151B" stroke="#090A0F" strokeWidth="1.8" />
      <circle cx="41" cy="10" r="2.2" fill="#14151B" stroke="#090A0F" strokeWidth="1.8" />
      <line x1="18" y1="27" x2="36" y2="27" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="18" y1="35" x2="34" y2="35" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="18" y1="43" x2="30" y2="43" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" />
      {/* Retro pencil */}
      <path d="M38 46 L52 32 L56 36 L42 50 L36 52 Z" fill="#59AC99" stroke="#090A0F" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

export function StudyCassetteSvg({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="14" width="52" height="36" rx="3" fill="#3E446E" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="12" y="19" width="40" height="19" rx="1.5" fill="#F4EFE6" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="12" y="19" width="40" height="5" fill="#F56438" stroke="#090A0F" strokeWidth="2.2" />
      <circle cx="22" cy="31" r="4.5" fill="#1B1F2B" stroke="#090A0F" strokeWidth="2.2" />
      <circle cx="42" cy="31" r="4.5" fill="#1B1F2B" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="27" y="28.5" width="10" height="5" fill="#FCAB20" stroke="#090A0F" strokeWidth="2.2" />
      <path d="M16 50 L20 42 H44 L48 50 Z" fill="#2D324D" stroke="#090A0F" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

export function BarbellGaugeSvg({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="24" width="7" height="16" rx="1.5" fill="#E7363C" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="13" y="19" width="8" height="26" rx="1.5" fill="#FCAB20" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="21" y="29" width="22" height="6" fill="#F4EFE6" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="43" y="19" width="8" height="26" rx="1.5" fill="#FCAB20" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="51" y="24" width="7" height="16" rx="1.5" fill="#E7363C" stroke="#090A0F" strokeWidth="2.2" />
    </svg>
  );
}

export function EmptyLedgerSvg({ className = 'w-16 h-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect x="14" y="10" width="36" height="44" rx="2" fill="#F4EFE6" stroke="#090A0F" strokeWidth="2.2" />
      <rect x="22" y="6" width="20" height="8" rx="1.5" fill="#59AC99" stroke="#090A0F" strokeWidth="2.2" />
      <line x1="21" y1="23" x2="43" y2="23" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="21" y1="31" x2="38" y2="31" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="21" y1="39" x2="34" y2="39" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="44" cy="44" r="9" fill="#FCAB20" stroke="#090A0F" strokeWidth="2.2" />
      <path d="M40 44 L43 47 L49 41" stroke="#090A0F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AnalogVuGauge({ score, label = 'LIFE SCORE' }: { score: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const angleDeg = -70 + (clamped / 100) * 140;
  const bandColor =
    clamped >= 75 ? '#59AC99' : clamped >= 45 ? '#FCAB20' : '#E7363C';

  return (
    <div className="border-2 border-[#090A0F] bg-[#14151B] px-3 py-2 flex flex-col items-center">
      <svg viewBox="0 0 120 72" className="w-28 h-16" aria-label={`${label}: ${clamped}%`}>
        {/* Dial housing */}
        <rect x="4" y="4" width="112" height="64" rx="4" fill="#F4EFE6" stroke="#090A0F" strokeWidth="2.4" />
        {/* Colored arc bands */}
        <path d="M 20 54 A 40 40 0 0 1 45 19" fill="none" stroke="#E7363C" strokeWidth="6" />
        <path d="M 45 19 A 40 40 0 0 1 75 19" fill="none" stroke="#FCAB20" strokeWidth="6" />
        <path d="M 75 19 A 40 40 0 0 1 100 54" fill="none" stroke="#59AC99" strokeWidth="6" />
        {/* Needle */}
        <g transform={`translate(60, 56) rotate(${angleDeg})`}>
          <line x1="0" y1="0" x2="0" y2="-36" stroke="#090A0F" strokeWidth="3" strokeLinecap="round" />
          <line x1="0" y1="-10" x2="0" y2="-36" stroke="#E7363C" strokeWidth="1.6" strokeLinecap="round" />
        </g>
        <circle cx="60" cy="56" r="5" fill="#090A0F" />
        <text
          x="60"
          y="46"
          textAnchor="middle"
          fill="#090A0F"
          fontSize="10"
          fontWeight="bold"
          fontFamily="Space Mono, monospace"
        >
          {clamped}%
        </text>
      </svg>
      <div className="flex items-center gap-1.5 mt-1">
        <span className="w-2 h-2 border border-[#090A0F]" style={{ backgroundColor: bandColor }} />
        <MicroLabel className="text-[10px]">{label}</MicroLabel>
      </div>
    </div>
  );
}

export function RetroBarChart({
  data,
  unit = '',
  barColor = '#F56438',
  maxOverride,
}: {
  data: Array<{ label: string; value: number; highlight?: boolean }>;
  unit?: string;
  barColor?: string;
  maxOverride?: number;
}) {
  const maxVal = Math.max(maxOverride || 1, ...data.map((d) => d.value), 1);
  return (
    <div className="border-2 border-[#090A0F] bg-[#14151B] p-3">
      <div className="grid grid-cols-7 gap-2 items-end h-28 pt-4">
        {data.map((d, i) => {
          const pct = Math.max(4, Math.round((d.value / maxVal) * 100));
          return (
            <div key={i} className="flex flex-col items-center h-full justify-end gap-1">
              <span className="font-mono-retro text-[9px] text-[#A3A09A] leading-none">
                {d.value > 0 ? `${d.value}${unit}` : '·'}
              </span>
              <div className="w-full flex-1 flex items-end">
                <div
                  className="w-full border-2 border-[#090A0F] transition-all duration-300"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: d.highlight ? '#FCAB20' : d.value > 0 ? barColor : '#1B1F2B',
                  }}
                />
              </div>
              <span
                className={`font-mono-retro text-[10px] font-bold ${
                  d.highlight ? 'text-[#FCAB20]' : 'text-[#A3A09A]'
                }`}
              >
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
