import Link from 'next/link';
import { Mark } from '@/components/Logo';

export default function NotFound() {
  return (
    <main className="wrap stack" style={{ minHeight: '80vh', alignItems: 'center', justifyContent: 'center', textAlign: 'center', '--gap': '20px' } as React.CSSProperties}>
      <Mark size={64} />
      <h1 className="display h3">Essa página não existe.</h1>
      <Link href="/" className="btn btn-primary">Voltar ao início</Link>
    </main>
  );
}
