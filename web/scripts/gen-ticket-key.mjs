// Gera a chave Ed25519 que assina os tickets do treino local.
// Cole TICKET_PRIVATE_KEY_PEM nas variáveis da Vercel e a chave pública no app de treino.
import crypto from 'node:crypto';
const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
console.log('TICKET_PRIVATE_KEY_PEM="' + pem.trim().replace(/\n/g, '\\n') + '"');
console.log('\nChave pública (THINKING_TICKET_PUBLIC_KEY no app de treino):');
console.log(publicKey.export({ format: 'jwk' }).x);
