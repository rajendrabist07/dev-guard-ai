import React from 'react';
import { Icon, IconProps } from './Icon';

export function AstTreeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="3" width="6" height="4" />
      <rect x="15" y="9" width="6" height="4" />
      <rect x="15" y="17" width="6" height="4" />
      <path d="M6 7v12h9" />
      <path d="M6 11h9" />
    </Icon>
  );
}

export function DiffHunkIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 3v18" />
      <path d="M10 8h9" />
      <path d="M10 14h9" />
      <path d="M14.5 11.5v5" />
    </Icon>
  );
}

export function CveAdvisoryIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3l8 4v6c0 4.5-3.4 7.5-8 9-4.6-1.5-8-4.5-8-9V7l8-4Z" />
      <path d="M12 8v5" />
      <path d="M12 16v1.5" />
    </Icon>
  );
}

export function LockfileIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="5" y="10" width="14" height="11" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      <path d="M12 14v3" />
    </Icon>
  );
}

export function RunTraceIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="5" cy="6" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="18" r="2" />
      <path d="M7 6h5v4" />
      <path d="M12 14v4h5" />
    </Icon>
  );
}

export function WebhookIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="6" cy="17" r="3" />
      <circle cx="18" cy="17" r="3" />
      <circle cx="12" cy="6" r="3" />
      <path d="M12 9v4l-4 2.5" />
      <path d="M12 13l4 2.5" />
    </Icon>
  );
}

export function QueueIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="4" width="18" height="4" />
      <rect x="3" y="10" width="18" height="4" />
      <rect x="3" y="16" width="18" height="4" />
    </Icon>
  );
}

export function RepoIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 4h14v16H4V4Z" />
      <path d="M8 4v16" />
      <path d="M11 9h4" />
      <path d="M11 13h4" />
    </Icon>
  );
}

export function CheckRunIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="3" width="18" height="18" />
      <path d="M7.5 12.5l3 3 6-6.5" />
    </Icon>
  );
}

export function InjectionGuardIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 7V4h3" />
      <path d="M17 4h3v3" />
      <path d="M4 17v3h3" />
      <path d="M17 20h3v-3" />
      <path d="M8 12h8" />
    </Icon>
  );
}
