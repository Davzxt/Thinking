'use client';

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap stack" style={{ '--gap': '16px', padding: '64px 20px', maxWidth: 640 } as React.CSSProperties}>
      <h1 className="display h2">O servidor está fora do ar.</h1>
      <p className="lead">Ele pode estar acordando. Espere um minuto e tente de novo.</p>
      <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={reset}>Tentar de novo</button>
    </div>
  );
}
