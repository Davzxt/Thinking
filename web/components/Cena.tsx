'use client';
import { useEffect, useRef, useState } from 'react';

// Cérebro 3D da página inicial. A ilustração aparece primeiro e continua lá se o aparelho não tiver WebGL.
export function Cena({ children }: { children: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    let fim = false;
    let limpar = () => {};
    const carregar = async () => {
      try {
        const url = '/cerebros/cena.js';
        const m = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url);
        if (fim || !canvas.current) return;
        const c = m.cena(canvas.current, { meio: true });
        const parar = c.passeia([0, 1, 2, 3, 5], 5);
        limpar = () => { parar(); c.fim(); };
        setPronto(true);
      } catch {
        /* sem 3D: fica a ilustração */
      }
    };
    const id = window.setTimeout(carregar, 300);
    return () => { fim = true; window.clearTimeout(id); limpar(); };
  }, []);
  return (
    <div className="cena">
      <div style={{ opacity: pronto ? 0 : 1, transition: 'opacity .5s', width: '100%', height: '100%' }}>{children}</div>
      <canvas ref={canvas} aria-hidden="true" style={{ opacity: pronto ? 1 : 0 }} />
    </div>
  );
}
