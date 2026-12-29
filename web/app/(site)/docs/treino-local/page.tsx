import { T } from '@/lib/lingua';
import type { Metadata } from 'next';

export const generateMetadata = () => ({ title: T('Treinar no seu PC') });

export default function TreinoLocal() {
  return (
    <div className="wrap" style={{ paddingBottom: 72, paddingTop: 24 }}>
      <article className="prose">
        <h1 className="display h2">Treinar no seu PC: 1 hora por dia</h1>
        <p className="lead">Use a sua placa de vídeo, de graça. O tempo é contado pelo servidor da Thinking, não pelo seu computador.</p>

        <h2>Como usar</h2>
        <ol>
          <li>Instale o app de treino (Windows, Mac ou Linux) baixando <a href="/downloads/thinking-train.zip">thinking-train.zip</a> (precisa de Python 3.10 ou mais novo).</li>
          <li>No site, gere um <strong>código de pareamento</strong> e digite no app. Cada conta pode ter até 2 aparelhos.</li>
          <li>Escolha a arquitetura e o dataset. O app pede um ticket ao servidor e começa a treinar.</li>
          <li>A cada 5 minutos o app renova o ticket. Sem internet, ele pausa.</li>
          <li>No fim, o app envia o modelo. A Thinking confere o treino e avalia no teste escondido. Se estiver tudo certo, o resultado entra no placar.</li>
        </ol>

        <h2>Por que o tempo não pode ser burlado</h2>
        <ul>
          <li><strong>O relógio é o do servidor.</strong> A cota de 60 minutos fica no nosso banco de dados e vira à meia-noite de Brasília. Mudar a hora do PC não muda nada; se o relógio estiver muito errado, o app nem conecta.</li>
          <li><strong>Tickets assinados de 5 minutos.</strong> Cada ticket é assinado com uma chave que só o servidor tem. Sem ticket válido, o app não recebe as chaves dos próximos blocos de dados.</li>
          <li><strong>Dados cifrados.</strong> Os blocos do dataset chegam cifrados (AES-256-GCM) e cada ticket libera só os próximos.</li>
          <li><strong>Registro encadeado.</strong> O app registra o progresso do treino numa corrente de hashes ligada a cada ticket. Mexer em um elo quebra todos os seguintes.</li>
          <li><strong>Prova de treino.</strong> Quando o modelo volta, nossos servidores refazem trechos sorteados do treino e comparam. Treinos muito grandes são conferidos em parte. Treino feito fora dos tickets, rápido demais para o hardware, ou inventado, é recusado.</li>
        </ul>

        <h2>O que dá e o que não dá para garantir</h2>
        <p>
          Nenhum programa que roda no computador de alguém é 100% à prova de hacker: o dono da máquina controla a memória dela. O que a Thinking
          garante é que <strong>treino fora da cota não vale nada na plataforma</strong>: não entra no placar, não pode ser publicado nem continuar
          nos servidores. E como cada pessoa cria a própria arquitetura do zero, o modelo é sempre seu.
        </p>
      </article>
    </div>
  );
}
