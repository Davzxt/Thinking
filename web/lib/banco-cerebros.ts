// As tabelas dos Cérebros se criam sozinhas na primeira vez, para um banco antigo não quebrar a galeria.
// Lê o mesmo db/schema.sql da instalação, a partir do bloco dos Cérebros (tudo ali é "if not exists").
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { sql } from './db';

let pronto: Promise<void> | null = null;
export function prontoBanco() {
  if (!pronto) {
    pronto = (async () => {
      const tudo = await readFile(path.join(process.cwd(), 'db', 'schema.sql'), 'utf8');
      const i = tudo.indexOf('-- ───────────── Cérebros');
      if (i < 0) throw new Error('schema.sql sem o bloco dos Cérebros');
      await sql.unsafe(tudo.slice(i));
    })().catch((e) => { pronto = null; throw e; });
  }
  return pronto;
}
