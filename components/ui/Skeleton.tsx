import React from 'react';

export function Skeleton({
  className = '',
  width,
  height,
  style,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  width?: number | string;
  height?: number | string;
}) {
  return (
    <div
      aria-hidden="true"
      style={{ width, height, ...style }}
      className={`animate-pulse rounded-[4px] bg-[var(--surface-2)] ${className}`}
      {...props}
    />
  );
}

export function SkeletonCard() {
  return (
    <div className="p-5 rounded-[6px] bg-[var(--surface-1)] border border-[var(--border)] space-y-3">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-7 w-1/2" />
      <Skeleton className="h-3.5 w-4/5" />
    </div>
  );
}
