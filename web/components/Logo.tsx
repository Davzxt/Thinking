// Logo "Hemisférios": dois arcos simétricos com o ponto cobalto no centro.
export function Mark({ size = 32, animated = false, light = false }: { size?: number; animated?: boolean; light?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true" style={{ overflow: 'visible' }}>
      <g className={animated ? 'tk-arcs' : undefined}>
        <path
          d="M45.41 103.88A44 44 0 0 1 45.41 24.12M82.59 24.12A44 44 0 0 1 82.59 103.88"
          stroke={light ? '#FBF8EF' : '#14161F'}
          strokeWidth="16"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <circle className={animated ? 'tk-dot' : undefined} cx="64" cy="64" r="13" fill={light ? '#8FA9E8' : '#0047AB'} />
    </svg>
  );
}

function Dotless({ color }: { color: string }) {
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      ı
      <span
        style={{ position: 'absolute', top: '0.05em', left: '50%', transform: 'translateX(-50%)', width: '0.17em', height: '0.17em', borderRadius: '50%', background: color }}
      />
    </span>
  );
}

export function Wordmark({ size = 28, light = false }: { size?: number; light?: boolean }) {
  const dot = light ? '#8FA9E8' : '#0047AB';
  return (
    <span
      role="img"
      aria-label="thinking"
      style={{ fontFamily: 'var(--f-display)', fontWeight: 600, fontSize: size, lineHeight: 1, letterSpacing: '-0.015em', color: light ? '#FBF8EF' : '#14161F', whiteSpace: 'nowrap' }}
    >
      <span aria-hidden="true">
        th<Dotless color={dot} />nk<Dotless color={dot} />ng
      </span>
    </span>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <Mark size={size + 4} />
      <Wordmark size={size} />
    </span>
  );
}

export function Loader({ label = 'Pensando' }: { label?: string }) {
  return (
    <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, color: 'var(--ink-2)' }}>
      <Mark size={24} animated />
      <span>{label}…</span>
    </span>
  );
}
