import React from 'react';
import { BrandMark } from '@/components/BrandMark';

export function MarkOnly({ size = 24, className = '' }: { size?: number; className?: string }) {
  return <BrandMark size={size} className={`text-[var(--text-1)] ${className}`} />;
}

export function HeaderLockup({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <BrandMark size={24} className="text-[var(--text-1)] shrink-0" />
      <span className="font-sans font-semibold text-[15px] tracking-[-0.02em] text-[var(--text-1)]">
        DevGuard
      </span>
    </span>
  );
}

export function FooterLockup({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <BrandMark size={18} className="text-[var(--text-2)] shrink-0" />
      <span className="font-sans font-semibold text-[13px] tracking-[-0.02em] text-[var(--text-2)]">
        DevGuard
      </span>
    </span>
  );
}
