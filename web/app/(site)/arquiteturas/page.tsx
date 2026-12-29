import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { T } from '@/lib/lingua';
import { Cena } from '@/components/Cena';
import { leaderboard, platformStats, activeChallenges, fmtScore } from '@/lib/queries';
import { formatParams } from '@/lib/arch';

export const dynamic = 'force-dynamic';

const MODS = [
  { icon: 'chat', t: 'Texto', d: 'Gerar, completar, conversar com RAG. Placar em BPC.' },
  { icon: 'code', t: 'Código', d: 'Completar código byte a byte.' },
  { icon: 'image', t: 'Imagem', d: 'Gerar e classificar imagens pixel a pixel.' },
  { icon: 'wave', t: 'Áudio', d: 'Fala e sons em μ-law a 8 kHz.' },
  { icon: 'video', t: 'Vídeo', d: 'Clipes curtos em baixa resolução.' },
  { icon: 'train', t: 'Séries temporais', d: 'Previsão de valores ao longo do tempo.' },
];

export const generateMetadata = () => ({ title: T('Arquiteturas') });

export default async function Home() {
  const [top, stats, challenges] = await Promise.all([
    leaderboard('text', 5).catch(() => []),
    platformStats().catch(() => null),
    activeChallenges().catch(() => []),
  ]);
  const ch = challenges[0];

  return (
    <div className="wrap">
      <header className="hero">
        <div className="stack" style={{ '--gap': '28px' } as React.CSSProperties}>
          <span className="pill" style={{ alignSelf: 'flex-start' }}>Laboratório aberto de arquiteturas de IA</span>
          <h1 className="display h1">Invente a arquitetura que vai superar as IAs de hoje.</h1>
          <p className="lead" style={{ maxWidth: 560 }}>
            Parta de um modelo leve, monte cada camada do zero, treine no seu PC com datasets liberados para uso comercial e compare seu
            resultado com o de pessoas do mundo todo.
          </p>
          <div className="row">
            <Link href="/entrar?next=/app/lab" className="btn btn-primary btn-lg">Começar a construir</Link>
            <Link href="/placar" className="btn btn-lg">Ver o placar</Link>
          </div>
          {stats && (
            <div className="row" style={{ '--gap': '32px', marginTop: 8 } as React.CSSProperties}>
              <div className="stat"><span className="v">{stats.archs}</span><span className="k">arquiteturas públicas</span></div>
              <div className="stat"><span className="v">{stats.trainings}</span><span className="k">treinos concluídos</span></div>
              <div className="stat"><span className="v">{stats.datasets}</span><span className="k">datasets verificados</span></div>
            </div>
          )}
        </div>
        <div className="hero-art">
          <Cena>
            <img src="/art/hero.webp" alt="Mão aberta segurando uma rede de neurônios" width={1200} height={960} style={{ width: '100%', height: '100%', objectFit: 'cover' }} fetchPriority="high" />
          </Cena>
        </div>
      </header>

      <section className="card-cobalt row" style={{ '--gap': '40px', alignItems: 'center', marginBottom: 72 } as React.CSSProperties}>
        <div className="stack" style={{ flex: '1 1 420px', '--gap': '20px' } as React.CSSProperties}>
          <h2 className="display h2">Nunca mexeu com IA? Monte um cérebro.</h2>
          <p style={{ margin: 0, fontSize: 18, lineHeight: 1.6, color: 'var(--cobalt-soft)' }}>
            Puxe neurônios, ligue do seu jeito e veja uma criatura aprender em segundos, no próprio navegador. Todo dia tem um desafio igual para o mundo inteiro.
          </p>
          <a href="/cerebros" className="btn btn-light" style={{ alignSelf: 'flex-start' }}>Abrir os Cérebros</a>
        </div>
        <div style={{ flex: '1 1 300px', display: 'flex', justifyContent: 'center' }}>
          <img src="/cerebros/rede.webp" alt="Mão segurando uma rede de neurônios" width={1402} height={1122} style={{ width: '100%', maxWidth: 420, height: 'auto', borderRadius: 28 }} loading="lazy" />
        </div>
      </section>

      <section id="como" className="section section-top stack" style={{ '--gap': '40px' } as React.CSSProperties}>
        <h2 className="display h2" style={{ maxWidth: 760 }}>Do primeiro neurônio ao topo do placar, em quatro passos.</h2>
        <div className="grid" style={{ '--min': '240px' } as React.CSSProperties}>
          {[
            ['01', 'Monte', 'Arraste camadas, atenção, memória e n-gramas num mapa visual. Ou edite a configuração direto.'],
            ['02', 'Treine', 'Escolha a área e o dataset. O app treina no seu PC, 1 hora por dia, e a gente confere o resultado.'],
            ['03', 'Compare', 'Todo modelo é medido no mesmo teste escondido. Menos bits por caractere, mais alto no placar.'],
            ['04', 'Compartilhe', 'Publique, receba forks, entre em desafios e evolua junto com a comunidade.'],
          ].map(([n, t, d]) => (
            <div key={n} className="step-card">
              <span className="eyebrow">{n}</span>
              <span className="t">{t}</span>
              <span className="muted">{d}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="lab" className="section row" style={{ '--gap': '48px', alignItems: 'center' } as React.CSSProperties}>
        <div className="stack" style={{ flex: '1 1 380px', '--gap': '20px' } as React.CSSProperties}>
          <h2 className="display h2">Veja por dentro. Mude o que quiser.</h2>
          <p className="lead">
            Cada bloco mostra o que está acontecendo e o que vai acontecer: formato dos tensores, parâmetros, memória e quanto tempo de treino o
            treino vai usar.
          </p>
          <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, '--gap': '12px', fontSize: 17 } as React.CSSProperties}>
            {['Editor visual e editor de configuração lado a lado', 'Estimativa de parâmetros, RAM e tempo antes de treinar', 'Histórico de versões e forks de cada arquitetura'].map((t) => (
              <li key={t} className="row" style={{ '--gap': '12px', flexWrap: 'nowrap' } as React.CSSProperties}>
                <span style={{ color: 'var(--cobalt)' }}><Icon name="check" size={22} stroke={2.6} /></span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="lab-preview" style={{ flex: '1 1 520px' }}>
          <div className="row mono" style={{ color: 'var(--sky)', '--gap': '8px' } as React.CSSProperties}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--sky)' }} /> thinking-lite · v1
          </div>
          <div className="row" style={{ '--gap': '10px' } as React.CSSProperties}>
            <span className="chip">Entrada</span><span style={{ color: 'var(--sky)' }} aria-hidden>→</span>
            <span className="chip">Embedding</span><span style={{ color: 'var(--sky)' }} aria-hidden>→</span>
            <span className="chip chip-on">Atenção ×4</span><span style={{ color: 'var(--sky)' }} aria-hidden>→</span>
            <span className="chip">Saída</span>
          </div>
          <div className="mono" style={{ lineHeight: 1.7 }}>
            [B, 256, 384] → [B, 256, 384]
            <br />
            params 8,7 M · memória 604 MB · 1,576 BPC
          </div>
        </div>
      </section>

      <section className="section section-top stack" style={{ '--gap': '32px' } as React.CSSProperties}>
        <div className="row between">
          <h2 className="display h2" style={{ maxWidth: 720 }}>O mesmo núcleo aprende texto, imagem, som e muito mais.</h2>
        </div>
        <p className="lead" style={{ maxWidth: 760 }}>
          Toda modalidade vira uma sequência de tokens. Quem melhora o núcleo melhora todas as áreas de uma vez, e cada área tem o seu placar.
        </p>
        <div className="grid" style={{ '--min': '280px' } as React.CSSProperties}>
          {MODS.map((m) => (
            <div key={m.t} className="feature" style={{ padding: 24 }}>
              <span style={{ color: 'var(--cobalt)' }}><Icon name={m.icon} size={32} stroke={1.8} /></span>
              <span className="t">{m.t}</span>
              <span className="muted">{m.d}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section grid" style={{ '--min': '300px', paddingTop: 24 } as React.CSSProperties}>
        <div className="feature">
          <span><Icon name="shield" size={40} stroke={1.75} /></span>
          <span className="t">Só datasets de uso comercial</span>
          <span className="muted">Cada dataset tem a licença conferida e registrada. O que você treinar aqui, você pode usar.</span>
        </div>
        <div className="feature">
          <span><Icon name="server" size={40} stroke={1.75} /></span>
          <span className="t">1 hora por dia</span>
          <span className="muted">Treine no seu próprio PC. Sem configurar servidor e sem cartão para começar.</span>
        </div>
        <div className="feature">
          <span><Icon name="laptop" size={40} stroke={1.75} /></span>
          <span className="t">1 hora por dia no seu PC</span>
          <span className="muted">Baixe o app de treino e use sua própria placa de vídeo. O tempo é contado pelo nosso servidor.</span>
        </div>
      </section>

      <section className="section section-top row" style={{ '--gap': '48px', alignItems: 'flex-start' } as React.CSSProperties}>
        <div className="stack" style={{ flex: '1 1 320px', '--gap': '16px' } as React.CSSProperties}>
          <span className="eyebrow">Placar de texto · Wikipedia PT</span>
          <h2 className="display h2">Quem está na frente agora.</h2>
          <p className="muted">Bits por caractere no teste escondido. Menor é melhor.</p>
          <Link href="/placar" className="btn" style={{ alignSelf: 'flex-start' }}>Ver o placar completo</Link>
        </div>
        <div className="table-box" style={{ flex: '2 1 520px' }}>
          <table className="table">
            <thead><tr><th>#</th><th>Arquitetura</th><th>Autor</th><th className="num">Parâmetros</th><th className="num">BPC</th></tr></thead>
            <tbody>
              {top.length === 0 && <tr><td colSpan={5} className="muted">Ainda não há resultados.</td></tr>}
              {top.map((a, i) => (
                <tr key={a.id}>
                  <td className="mono">{i + 1}</td>
                  <td><Link href={`/m/${a.slug}`}>{a.name}</Link></td>
                  <td><Link href={`/u/${a.owner_handle}`} className="muted">@{a.owner_handle}</Link></td>
                  <td className="num">{formatParams(Number(a.params))}</td>
                  <td className="num">{fmtScore(a.best_score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="comunidade" className="card-cobalt row" style={{ '--gap': '40px', alignItems: 'center', marginBottom: 72 } as React.CSSProperties}>
        <div className="stack" style={{ flex: '1 1 420px', '--gap': '20px' } as React.CSSProperties}>
          <span className="eyebrow" style={{ color: 'var(--cobalt-soft)' }}>Desafio da semana</span>
          <h2 className="display h2">{ch ? ch.title : 'O menor modelo que entende português.'}</h2>
          <p style={{ margin: 0, fontSize: 18, lineHeight: 1.6, color: 'var(--cobalt-soft)' }}>
            {ch ? `${ch.description} ` : ''}Toda submissão acende uma parte do Cérebro Coletivo.
            {ch?.prize ? ` Prêmio: ${ch.prize}.` : ''}
          </p>
          <Link href="/entrar?next=/app/comunidade" className="btn btn-light" style={{ alignSelf: 'flex-start' }}>Participar do desafio</Link>
        </div>
        <div style={{ flex: '1 1 320px', display: 'flex', justifyContent: 'center' }}>
          <img src="/art/cerebro.gif" alt="Cérebro Coletivo: regiões do cérebro acendendo uma a uma" width={360} height={360} style={{ width: '100%', maxWidth: 360, aspectRatio: '1', objectFit: 'cover', borderRadius: 28 }} />
        </div>
      </section>
    </div>
  );
}
