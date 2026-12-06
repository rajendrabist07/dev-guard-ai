/**
 * Shared OG/Twitter ImageResponse tokens mirrored from app/globals.css Phase 1 dark tokens.
 * Verified by __tests__/seo/metadata-and-og.test.ts to stay in sync with globals.css.
 */
export const OG_THEME = {
  bg: '#0A0A0B',
  surface1: '#101012',
  surface2: '#151518',
  border: '#26262B',
  borderStrong: '#34343A',
  text1: '#EDEDEF',
  text2: '#A8A8B0',
  text3: '#8A8A93',
  critical: '#F2555A',
  warning: '#E5A53B',
  info: '#5B9DF5',
  pass: '#3FB67A',
} as const;

export const OG_SIZE = {
  width: 1200,
  height: 630,
} as const;
