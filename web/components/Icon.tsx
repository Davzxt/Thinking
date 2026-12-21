// Ícones de traço (estilo à mão, pontas redondas). Use sempre com um rótulo visível ou aria-label no botão.
const P: Record<string, React.ReactNode> = {
  lab: <><rect x="5" y="6" width="22" height="6" rx="3" /><rect x="5" y="14" width="22" height="6" rx="3" /><rect x="5" y="22" width="22" height="6" rx="3" /></>,
  train: <path d="M4 26h24M5 8c3 0 4 10 8 12s5-6 8-6 4 4 6 5" />,
  data: <><ellipse cx="16" cy="7" rx="10" ry="3.5" /><path d="M6 7v18c0 2 4.5 3.5 10 3.5s10-1.5 10-3.5V7M6 16c0 2 4.5 3.5 10 3.5s10-1.5 10-3.5" /></>,
  people: <><circle cx="11" cy="11" r="4" /><circle cx="22" cy="12" r="3.2" /><path d="M3 26c1-5 4-8 8-8s7 3 8 8M18 19c1-1 2.5-1.5 4-1.5 3 0 5.5 2.5 6.5 7" /></>,
  home: <path d="M5 14L16 5l11 9v12a1 1 0 0 1-1 1h-6v-8h-8v8H6a1 1 0 0 1-1-1z" />,
  play: <><circle cx="16" cy="16" r="12" /><path d="M13 11l8 5-8 5z" /></>,
  trophy: <><path d="M10 5h12v6a6 6 0 0 1-12 0z" /><path d="M10 8H6a4 4 0 0 0 4 5M22 8h4a4 4 0 0 1-4 5M16 17v5M11 27h10M13 22h6v5h-6z" /></>,
  user: <><circle cx="16" cy="11" r="5" /><path d="M6 27c1.5-6 5-9 10-9s8.5 3 10 9" /></>,
  star: <path d="M16 4l3.6 7.4 8.1 1.2-5.9 5.7 1.4 8.1L16 22.6l-7.2 3.8 1.4-8.1-5.9-5.7 8.1-1.2z" />,
  fork: <><circle cx="9" cy="7" r="3" /><circle cx="23" cy="7" r="3" /><circle cx="16" cy="25" r="3" /><path d="M9 10v2a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4v-2M16 16v6" /></>,
  plus: <path d="M16 6v20M6 16h20" />,
  check: <path d="M7 16l6 6L25 10" />,
  x: <path d="M8 8l16 16M24 8L8 24" />,
  up: <path d="M16 25V8M9 14l7-7 7 7" />,
  down: <path d="M16 7v17M9 18l7 7 7-7" />,
  trash: <><path d="M6 9h20M12 9V6h8v3M8 9l1.5 17h13L24 9" /></>,
  shield: <><path d="M16 3l10 4v8c0 7-5 11-10 14-5-3-10-7-10-14V7z" /><path d="M11 16l3.5 3.5L21 13" /></>,
  server: <><rect x="5" y="5" width="22" height="9" rx="2.5" /><rect x="5" y="18" width="22" height="9" rx="2.5" /><circle cx="10" cy="9.5" r="1" /><circle cx="10" cy="22.5" r="1" /></>,
  wave: <path d="M4 26h24M5 8c3 0 4 10 8 12s5-6 8-6 4 4 6 5" />,
  chat: <path d="M6 7h20a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H14l-6 5v-5H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />,
  laptop: <><rect x="6" y="7" width="20" height="13" rx="2" /><path d="M3 25h26" /></>,
  clock: <><circle cx="16" cy="16" r="12" /><path d="M16 9v7l5 3" /></>,
  logout: <path d="M13 6H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h6M20 10l6 6-6 6M26 16H12" />,
  image: <><rect x="4" y="6" width="24" height="20" rx="3" /><circle cx="11" cy="13" r="2.5" /><path d="M4 22l7-6 5 4 4-3 8 6" /></>,
  code: <path d="M11 9l-7 7 7 7M21 9l7 7-7 7M18 6l-4 20" />,
  video: <><rect x="4" y="8" width="17" height="16" rx="3" /><path d="M21 13l7-4v14l-7-4z" /></>,
  flag: <path d="M7 28V5M7 5h16l-3 5 3 5H7" />,
  gear: <><circle cx="16" cy="16" r="4" /><path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8" /></>,
};

export function Icon({ name, size = 20, stroke = 2, className }: { name: keyof typeof P | string; size?: number; stroke?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {P[name] ?? P.lab}
    </svg>
  );
}
