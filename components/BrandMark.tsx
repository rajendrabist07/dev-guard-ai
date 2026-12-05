import React from 'react';

interface BrandMarkProps {
  className?: string;
  size?: number;
}

/** Monochrome D mark drawn from the diff-gutter motif. */
export function BrandMark({ className = '', size = 36 }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 5h7a11 11 0 0 1 0 22H8V5Z"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path d="M13 16h8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  );
}
