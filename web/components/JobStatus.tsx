const L: Record<string, [string, string]> = {
  queued: ['Na fila', 'pill pill-line'],
  running: ['Treinando', 'pill'],
  done: ['Concluído', 'pill pill-ok'],
  failed: ['Falhou', 'pill pill-bad'],
  canceled: ['Cancelado', 'pill pill-line'],
};

export function JobStatus({ status, progress }: { status: string; progress?: number }) {
  const [label, cls] = L[status] ?? [status, 'pill pill-line'];
  return (
    <div className="stack" style={{ '--gap': '6px' } as React.CSSProperties}>
      <span className={cls} style={{ alignSelf: 'flex-start' }}>{label}{status === 'running' && progress !== undefined ? ` · ${Math.round(progress * 100)}%` : ''}</span>
      {status === 'running' && progress !== undefined && <div className="bar"><span style={{ width: `${Math.round(progress * 100)}%` }} /></div>}
    </div>
  );
}
