'use client';
import { lingua } from '@/lib/lingua';

// Troca o idioma do site todo (e dos Cérebros), guardado por um ano.
export function BotaoLingua() {
  const outro = lingua() === 'pt' ? 'en' : 'pt';
  return (
    <button
      type="button"
      className="btn btn-sm btn-quiet"
      translate="no"
      lang={outro === 'pt' ? 'pt-BR' : 'en'}
      aria-label={outro === 'pt' ? 'Mudar para português do Brasil' : 'Switch to English'}
      onClick={() => {
        document.cookie = `lingua=${outro}; path=/; max-age=31536000; samesite=lax`;
        location.reload();
      }}
    >
      {outro === 'pt' ? 'PT-BR' : 'EN'}
    </button>
  );
}
