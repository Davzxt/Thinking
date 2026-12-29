import { T } from '@/lib/lingua';
import type { Metadata } from 'next';
export const generateMetadata = () => ({ title: T('Privacidade') });

export default function Privacidade() {
  return (
    <div className="wrap" style={{ paddingBottom: 72, paddingTop: 24 }}>
      <article className="prose">
        <h1 className="display h2">Política de privacidade</h1>
        <div className="notice notice-warn">Rascunho em linha com a LGPD. Precisa ser revisado por um advogado antes do lançamento.</div>
        <h2>O que coletamos</h2>
        <ul>
          <li>Seu e-mail, nome de usuário e, se você entrar pelo GitHub, nome e foto públicos.</li>
          <li>O que você cria: arquiteturas, comentários, treinos e resultados.</li>
          <li>Dados técnicos: IP e navegador das sessões, e o modelo do hardware dos aparelhos de treino local.</li>
        </ul>
        <h2>Para que usamos</h2>
        <p>Para fazer a plataforma funcionar, proteger contra abuso e fraude nas cotas, e melhorar o serviço. Não vendemos seus dados.</p>
        <h2>Com quem compartilhamos</h2>
        <p>Com os provedores que hospedam o serviço (hospedagem do site, banco de dados, armazenamento e envio de e-mail), só o necessário.</p>
        <h2>Seus direitos</h2>
        <p>Em Conta você pode baixar todos os seus dados e apagar sua conta. Para outras solicitações, escreva para [E-MAIL DO ENCARREGADO].</p>
        <h2>Cookies</h2>
        <p>Usamos um cookie de sessão, necessário para manter você conectado, e um que guarda o idioma escolhido. Não usamos cookies de anúncio.</p>
      </article>
    </div>
  );
}
