import type { ReactNode } from 'react';

const artwork = {
  file: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8m-8 4h6" />
    </>
  ),
  upload: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 8l5-5 5 5m-5-5v12" />
    </>
  ),
  shield: (
    <>
      <path d="M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  scan: (
    <>
      <path d="M7 3H4a1 1 0 0 0-1 1v3m14-4h3a1 1 0 0 1 1 1v3M3 17v3a1 1 0 0 0 1 1h3m14-4v3a1 1 0 0 1-1 1h-3M7 9h10M7 13h10m-10 4h6" />
    </>
  ),
  code: (
    <>
      <path d="M9 5H7a2 2 0 0 0-2 2v2a3 3 0 0 1-3 3 3 3 0 0 1 3 3v2a2 2 0 0 0 2 2h2m6-14h2a2 2 0 0 1 2 2v2a3 3 0 0 0 3 3 3 3 0 0 0-3 3v2a2 2 0 0 1-2 2h-2" />
    </>
  ),
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  download: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m4-4 5 5 5-5m-5-8v13" />,
  check: <path d="m5 12 4 4L19 6" />,
  alert: (
    <>
      <path d="M12 8v4m0 4h.01" />
      <circle cx="12" cy="12" r="9" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
  chevron: <path d="m6 9 6 6 6-6" />,
  coins: (
    <>
      <ellipse cx="10" cy="6" rx="6" ry="3" />
      <path d="M4 6v4c0 2 2.7 3 6 3M4 10v4c0 2 2.7 3 6 3" />
      <circle cx="16" cy="15" r="4" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18m-14 5h4" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-15a3 3 0 0 1 0 6m5 9v-2a4 4 0 0 0-3-4" />
    </>
  ),
  tag: (
    <>
      <path d="M20 13 13 20a2 2 0 0 1-3 0l-7-7V3h10l7 7a2 2 0 0 1 0 3Z" />
      <circle cx="8" cy="8" r="1" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export function Icon({ name, size = 20 }: { name: keyof typeof artwork; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {artwork[name]}
    </svg>
  );
}
