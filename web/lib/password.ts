import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

// Formato: scrypt$<sal em hex>$<chave em hex> (mesmo formato do vps/admin.py)
export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${(await scrypt(pw.normalize('NFKC'), salt, 64)).toString('hex')}`;
}

export async function checkPassword(pw: string, stored: string | null) {
  const [, salt, key] = (stored ?? `scrypt$${'0'.repeat(32)}$${'0'.repeat(128)}`).split('$');
  const got = await scrypt(pw.normalize('NFKC'), Buffer.from(salt, 'hex'), 64);
  return timingSafeEqual(got, Buffer.from(key, 'hex')) && stored !== null;
}
