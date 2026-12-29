// O banco fica na VPS. Como a instabox só publica HTTPS, o protocolo do Postgres passa por dentro
// de um WebSocket protegido por senha (gateway da VPS). Sem GATEWAY_URL (no seu PC), conecta direto.
import postgres from 'postgres';
import { createWebSocketStream, WebSocket } from 'ws';
import { secret } from './crypto';

export const gatewayUrl = () => (process.env.GATEWAY_URL ?? '').replace(/\/$/, '');

function tunnel() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(gatewayUrl().replace(/^http/, 'ws') + '/db', {
      headers: { Authorization: `Bearer ${secret('GATEWAY_SECRET')}` },
      handshakeTimeout: 50_000, // a VPS pode estar acordando
    });
    ws.once('error', reject);
    ws.once('open', () => {
      ws.off('error', reject);
      resolve(createWebSocketStream(ws));
    });
  });
}

const globalForDb = globalThis as unknown as { __sql?: postgres.Sql };

export const sql =
  globalForDb.__sql ??
  postgres(process.env.DATABASE_URL ?? 'postgres://thinking:thinking@127.0.0.1:5432/thinking', {
    max: 4,
    idle_timeout: 20,
    connect_timeout: 60,
    prepare: false,
    transform: { undefined: null },
    // Site e banco na mesma máquina (vps/oracle.sh): conecta direto, sem dar a volta pela internet.
    ...(gatewayUrl() && !process.env.DB_DIRETO ? ({ socket: tunnel, ssl: false } as object) : {}),
  });

if (process.env.NODE_ENV !== 'production') globalForDb.__sql = sql;
