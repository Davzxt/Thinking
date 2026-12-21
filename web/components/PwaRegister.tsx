'use client';
import { useEffect, useState } from 'react';

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Registra o service worker e mostra um convite discreto para instalar o app.
export function PwaRegister() {
  const [evt, setEvt] = useState<BIP | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {});
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIP);
      if (!localStorage.getItem('tk-install-dismissed') && location.pathname.startsWith('/app')) setHidden(false);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!evt || hidden) return null;
  return (
    <div role="dialog" aria-label="Instalar o app" className="card-line" style={{ position: 'fixed', right: 16, bottom: 88, zIndex: 40, maxWidth: 340, boxShadow: '0 12px 32px rgba(20,22,31,.16)' }}>
      <div className="stack" style={{ '--gap': '10px' } as React.CSSProperties}>
        <strong>Instale a Thinking</strong>
        <span className="small muted">Abre como app, mais rápido, e avisa quando seu treino terminar.</span>
        <div className="row">
          <button
            className="btn btn-primary btn-sm"
            onClick={async () => {
              await evt.prompt();
              setHidden(true);
            }}
          >
            Instalar
          </button>
          <button
            className="btn btn-quiet btn-sm"
            onClick={() => {
              localStorage.setItem('tk-install-dismissed', '1');
              setHidden(true);
            }}
          >
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
}
