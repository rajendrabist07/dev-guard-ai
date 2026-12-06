import React from 'react';
import { Icon, IconProps } from './Icon';

/** Octagon outline with horizontal bar — distinct shape for CRITICAL */
export function SeverityCriticalIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7L8.5 3Z" />
      <path d="M8 12h8" />
    </Icon>
  );
}

/** Triangle outline — distinct shape for WARNING */
export function SeverityWarningIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3.5L21 19.5H3L12 3.5Z" />
      <path d="M12 9.5v4.5" />
      <path d="M12 16v1.5" />
    </Icon>
  );
}

/** Circle outline — distinct shape for INFO */
export function SeverityInfoIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 7.5v1.5" />
    </Icon>
  );
}

/** Check in circle outline — distinct shape for PASS */
export function SeverityPassIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.5l2.5 2.5 5-5.5" />
    </Icon>
  );
}
