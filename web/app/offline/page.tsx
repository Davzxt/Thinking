import { Mark } from '@/components/Logo';

export const dynamic = 'force-static';

export default function Offline() {
  return (
    <main className="wrap stack" style={{ minHeight: '80vh', alignItems: 'center', justifyContent: 'center', textAlign: 'center', '--gap': '20px' } as React.CSSProperties}>
      <Mark size={64} animated />
      <h1 className="display h3">Sem internet por enquanto.</h1>
      <p className="muted" style={{ maxWidth: 420 }}>Seus treinos continuam rodando nos nossos servidores. Assim que a conexão voltar, é só recarregar.</p>
    </main>
  );
}
