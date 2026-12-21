import fs from 'node:fs';
import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL ?? 'postgres://thinking:thinking@127.0.0.1:5432/thinking', { max: 1, onnotice: () => {} });
const schema = fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
await sql.unsafe(schema);
// Colunas novas em bancos antigos (idempotente)
await sql.unsafe(`
  alter table local_sessions add column if not exists batch integer not null default 16;
  alter table local_sessions add column if not exists lr real not null default 0.003;
  alter table local_sessions add column if not exists train_shards integer not null default 1;
`);
console.log('Banco atualizado.');
await sql.end();
