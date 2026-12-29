import { T } from '@/lib/lingua';
import Link from 'next/link';
import type { Metadata } from 'next';
import { MODALITIES, MODALITY_LABEL, MODALITY_METRIC, MODALITY_TOKENS } from '@/lib/arch';

export const generateMetadata = () => ({ title: T('Documentação') });

export default function Docs() {
  return (
    <div className="wrap" style={{ paddingBottom: 72, paddingTop: 24 }}>
      <article className="prose">
        <h1 className="display h2">Como a Thinking funciona</h1>
        <p className="lead">Tudo o que você precisa para montar, treinar e comparar uma arquitetura.</p>
        <p>
          Atalhos: <Link href="/docs/treino-local">Treinar no seu PC</Link> · <Link href="/docs/api">API e workers</Link> · <Link href="/datasets">Datasets</Link>
        </p>

        <h2>1. Uma arquitetura é uma receita</h2>
        <p>
          Você não envia código: envia uma <strong>configuração</strong> com blocos e números. Isso deixa a plataforma segura (ninguém roda código
          estranho nos nossos servidores) e torna toda arquitetura comparável. Os blocos disponíveis:
        </p>
        <ul>
          <li><strong>Atenção</strong>: olha para trás na sequência. Escolha o número de cabeças e, se quiser, uma janela deslizante para gastar menos.</li>
          <li><strong>MLP</strong>: a parte que “pensa” sobre cada posição. SwiGLU costuma ser melhor; GELU é mais barato.</li>
          <li><strong>Memória recorrente (GRU)</strong>: carrega um resumo do passado, com custo fixo por passo.</li>
          <li><strong>Convolução causal</strong>: olha só alguns tokens para trás. Ótima para áudio e imagem.</li>
          <li><strong>Mistura de especialistas</strong>: vários MLPs; cada token usa só alguns. Mais parâmetros sem mais custo.</li>
          <li><strong>N-gramas por hash</strong>: a memória do modelo de contagens original, dentro da rede. Quase não custa processamento.</li>
          <li><strong>Bloco repetido</strong>: agrupa blocos e repete N vezes, cada um com conexão residual e norma.</li>
        </ul>

        <h2>2. Cada modalidade vira tokens</h2>
        <ul>
          {MODALITIES.map((m) => (
            <li key={m}><strong>{MODALITY_LABEL[m]}</strong>: {MODALITY_TOKENS[m]}. Placar em {MODALITY_METRIC[m]}.</li>
          ))}
        </ul>

        <h2>3. Como o placar é justo</h2>
        <p>
          O conjunto de teste fica só nos servidores da Thinking. Ninguém baixa, nem no treino local. Toda avaliação é feita pelos nossos
          workers, com o mesmo código e os mesmos dados. A métrica é a média de bits que o modelo precisa para prever cada unidade
          (caractere, pixel, amostra). Para texto com BPE, os bits dos tokens são divididos pelo número de caracteres.
        </p>

        <h2>4. Onde o treino roda</h2>
        <ul>
          <li><strong>Seu PC</strong>: todo treino roda no seu computador, 1 hora por dia, com o app de treino. Veja <Link href="/docs/treino-local">como funciona</Link>.</li>
          <li><strong>Servidores da Thinking</strong>: conferem os treinos, calculam a nota do placar e geram as respostas do playground.</li>
        </ul>

        <h2>5. Regras</h2>
        <ul>
          <li>Só datasets com licença de uso comercial. Licenças NC, ND e “só pesquisa” são recusadas.</li>
          <li>Proibido treinar para imitar pessoas reais sem consentimento, gerar conteúdo sexual, ou qualquer uso ilegal.</li>
          <li>Tentativas de burlar a cota ou o placar levam à exclusão da conta.</li>
        </ul>
      </article>
    </div>
  );
}
