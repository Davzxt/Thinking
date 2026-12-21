// Tickets do treino local, assinados com Ed25519 pelo servidor.
// O app de treino tem a chave PÚBLICA embutida e recusa qualquer ticket que não
// tenha sido assinado aqui. O horário do ticket é o horário do servidor.
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify, KeyObject } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

let cached: { priv: KeyObject; pub: KeyObject } | null = null;

function keys() {
  if (cached) return cached;
  const pem = process.env.TICKET_PRIVATE_KEY_PEM?.replace(/\\n/g, '\n');
  if (pem) {
    const priv = createPrivateKey(pem);
    cached = { priv, pub: createPublicKey(priv) };
    return cached;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('TICKET_PRIVATE_KEY_PEM não configurada');
  // Desenvolvimento: gera e guarda uma chave local.
  const file = path.join(process.cwd(), '.data', 'dev-ticket-key.pem');
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const { privateKey } = generateKeyPairSync('ed25519');
    fs.writeFileSync(file, privateKey.export({ type: 'pkcs8', format: 'pem' }) as string, { mode: 0o600 });
  }
  const priv = createPrivateKey(fs.readFileSync(file, 'utf8'));
  cached = { priv, pub: createPublicKey(priv) };
  return cached;
}

// Chave pública crua (32 bytes) em base64url, para embutir no app de treino.
export function ticketPublicKey(): string {
  const jwk = keys().pub.export({ format: 'jwk' }) as { x: string };
  return jwk.x;
}

export function signTicket(payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = sign(null, Buffer.from(body), keys().priv).toString('base64url');
  return `${body}.${sig}`;
}

export function verifyTicket<T = unknown>(ticket: string): T | null {
  const [body, sig] = ticket.split('.');
  if (!body || !sig) return null;
  if (!verify(null, Buffer.from(body), keys().pub, Buffer.from(sig, 'base64url'))) return null;
  return JSON.parse(Buffer.from(body, 'base64url').toString()) as T;
}

// Verifica uma assinatura feita pelo aparelho do usuário (chave Ed25519 crua em base64url).
export function verifyDeviceSignature(publicKeyB64url: string, message: string, signatureB64url: string): boolean {
  try {
    const pub = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: publicKeyB64url }, format: 'jwk' });
    return verify(null, Buffer.from(message), pub, Buffer.from(signatureB64url, 'base64url'));
  } catch {
    return false;
  }
}
