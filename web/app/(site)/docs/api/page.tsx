import { T } from '@/lib/lingua';
import type { Metadata } from 'next';

export const generateMetadata = () => ({ title: T('API e workers') });

export default function ApiDocs() {
  return (
    <div className="wrap" style={{ paddingBottom: 72, paddingTop: 24 }}>
      <article className="prose">
        <h1 className="display h2">API e workers</h1>
        <p className="lead">Como os servidores e o app de treino conversam com o site.</p>
        <h2>Workers</h2>
        <p>Os workers (VPS que conferem treinos e geram respostas) só fazem conexões de saída. Nenhuma porta precisa ficar aberta.</p>
        <pre><code>{`POST /api/worker/claim              → pega o próximo trabalho da fila
POST /api/worker/jobs/:id/heartbeat → progresso e métricas (a cada ~10 s)
POST /api/worker/jobs/:id/complete  → resultado final
Authorization: Bearer thw_...`}</code></pre>
        <p>Se um worker para de mandar sinal por 3 minutos, o trabalho volta para a fila e outro worker assume.</p>
        <h2>App de treino local</h2>
        <pre><code>{`POST /api/local/pair        → liga o aparelho à conta (código de 8 letras)
POST /api/local/session     → começa uma sessão e recebe o 1º ticket
POST /api/local/lease       → renova o ticket a cada 5 min (com o registro encadeado)
POST /api/local/upload-url  → URL para subir o checkpoint de cada ticket
POST /api/local/checkpoint  → encerra e manda para a prova de treino
GET  /api/local/public-key  → chave pública Ed25519 dos tickets`}</code></pre>
        <p>
          Toda requisição do app é assinada com a chave Ed25519 do aparelho: <code>MÉTODO\nCAMINHO\nX-Timestamp\nsha256(corpo)</code>, nos
          cabeçalhos <code>X-Device-Id</code>, <code>X-Timestamp</code> e <code>X-Signature</code>.
        </p>
      </article>
    </div>
  );
}
