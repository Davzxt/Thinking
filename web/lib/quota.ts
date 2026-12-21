// Cota de treino local: 60 minutos por dia, contados SÓ pelo relógio do servidor.
export const DAILY_LOCAL_SECONDS = 3600;
export const LEASE_SECONDS = 300;
export const QUOTA_TZ = 'America/Sao_Paulo';

// Dia atual no fuso de Brasília, calculado no Postgres para não depender do relógio da função.
export const quotaDaySql = `(now() at time zone '${QUOTA_TZ}')::date`;
