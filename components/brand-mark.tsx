import { useId } from "react";

// UNPAUSE brand mark: a pause symbol (two vertical bars) on a deep indigo tile,
// with a subtle resuming-motion underline. The symbol communicates "pause
// transformed into continuity". Keep in sync with public/icon.svg.
// A workspace's accent (#277) recolours the tile through --logo-* (app/globals.css
// .brand-mark); without one the attributes below are what shows.
export function BrandMark({ size = 32 }: { size?: number }) {
  const id = useId();
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop className="brand-mark-from" offset="0" stopColor="#6366f1" />
          <stop className="brand-mark-to" offset="1" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      {/* Rounded square tile */}
      <rect width="32" height="32" rx="8" fill={`url(#${id})`} />
      {/* Pause bars — left bar solid, right bar slightly translucent */}
      <rect className="brand-mark-ink" x="9" y="8" width="4.5" height="16" rx="1.5" fill="#fff" />
      <rect className="brand-mark-ink" x="18.5" y="8" width="4.5" height="16" rx="1.5" fill="#fff" opacity=".75" />
      {/* Resume arc — a subtle forward path hinting at continuation */}
      <path
        className="brand-mark-ink"
        d="M9 26.5 L16 29 L23 26.5"
        stroke="#fff"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity=".5"
      />
    </svg>
  );
}
