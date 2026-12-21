// Arquivos grandes (modelos e datasets) ficam no disco da VPS. O site só cria links temporários
// assinados; o envio e o download vão direto para a VPS, sem passar pela Vercel.
import { hmac, secret } from './crypto';
import { gatewayUrl } from './db';

export function safeKey(key: string) {
  if (!/^[a-zA-Z0-9/_\-.]{1,300}$/.test(key) || key.includes('..') || key.startsWith('/')) throw new Error('chave inválida');
  return key;
}

function signed(method: 'GET' | 'PUT' | 'HEAD', key: string, seconds: number) {
  safeKey(key);
  const base = gatewayUrl() || (process.env.NODE_ENV === 'production' ? '' : 'http://127.0.0.1:8787');
  if (!base) throw new Error('GATEWAY_URL não configurada');
  const exp = Math.floor(Date.now() / 1000) + seconds;
  return `${base}/files/${key}?exp=${exp}&sig=${hmac(secret('STORAGE_SIGNING_SECRET'), `${method}:${key}:${exp}`)}`;
}

export async function uploadUrl(key: string, _contentType = 'application/octet-stream', seconds = 900) {
  return signed('PUT', key, seconds);
}

export async function downloadUrl(key: string, seconds = 900) {
  return signed('GET', key, seconds);
}

export async function exists(key: string) {
  const res = await fetch(signed('HEAD', key, 60), { method: 'HEAD', cache: 'no-store' });
  return res.ok;
}
