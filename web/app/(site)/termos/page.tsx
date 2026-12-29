import { T } from '@/lib/lingua';
import type { Metadata } from 'next';
export const generateMetadata = () => ({ title: T('Termos de uso') });

export default function Termos() {
  return (
    <div className="wrap" style={{ paddingBottom: 72, paddingTop: 24 }}>
      <article className="prose">
        <h1 className="display h2">Termos de uso</h1>
        <div className="notice notice-warn">Rascunho. Precisa ser revisado por um advogado antes do lançamento.</div>
        <h2>1. O serviço</h2>
        <p>A Thinking é uma plataforma para criar, treinar e comparar arquiteturas de inteligência artificial. Você precisa ter 13 anos ou mais (ou a idade mínima do seu país) para usar.</p>
        <h2>2. Sua conta</h2>
        <p>Você é responsável pelo que acontece na sua conta. Uma pessoa, uma conta. Criar contas para somar cotas é proibido.</p>
        <h2>3. Seus modelos</h2>
        <p>As arquiteturas e os modelos que você cria são seus. Ao publicar, você permite que outras pessoas vejam, façam fork e treinem a partir deles dentro da plataforma.</p>
        <h2>4. Dados e licenças</h2>
        <p>Você só pode usar dados com licença de uso comercial e precisa cumprir a atribuição exigida. Ao enviar um dataset, você declara que tem os direitos.</p>
        <h2>5. Uso proibido</h2>
        <ul>
          <li>Burlar cotas, o placar, a prova de treino ou a segurança da plataforma.</li>
          <li>Treinar ou gerar conteúdo sexual, conteúdo que imite pessoas reais sem consentimento, ou que viole leis.</li>
          <li>Usar os servidores para mineração, ataques, spam ou qualquer fim fora do treino de modelos.</li>
        </ul>
        <h2>6. Cotas e disponibilidade</h2>
        <p>A hora diária de treino local pode mudar. Fazemos o possível para manter o serviço no ar, sem garantia de disponibilidade contínua.</p>
        <h2>7. Encerramento</h2>
        <p>Podemos suspender contas que violem estes termos. Você pode apagar sua conta a qualquer momento em Conta.</p>
      </article>
    </div>
  );
}
