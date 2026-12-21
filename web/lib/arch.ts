// Esquema das arquiteturas da Thinking.
// Uma arquitetura é uma CONFIGURAÇÃO declarativa, nunca código: assim nada que o
// usuário escreve roda solto nos servidores de treino. O worker em Python
// (worker/thinking_core/model.py) constrói a mesma rede a partir deste JSON.
import { z } from 'zod';

export const MODALITIES = ['text', 'code', 'image', 'audio', 'video', 'timeseries', 'multimodal'] as const;
export type Modality = (typeof MODALITIES)[number];

export const MODALITY_LABEL: Record<Modality, string> = {
  text: 'Texto',
  code: 'Código',
  image: 'Imagem',
  audio: 'Áudio',
  video: 'Vídeo',
  timeseries: 'Séries temporais',
  multimodal: 'Multimodal',
};

// Como cada modalidade vira uma sequência de tokens de 0..255 (ou BPE para texto).
export const MODALITY_TOKENS: Record<Modality, string> = {
  text: 'bytes UTF-8 (256) ou BPE de 4096 tokens',
  code: 'bytes UTF-8 (256)',
  image: 'pixels de 8 bits em ordem de varredura (32×32 ou 64×64)',
  audio: 'amostras μ-law de 8 bits a 8 kHz',
  video: 'quadros 32×32 de 8 bits, em sequência',
  timeseries: 'valores quantizados em 256 níveis',
  multimodal: 'bytes de texto + pixels, com separadores',
};

// Métrica do placar: bits por unidade (caractere, pixel, amostra). Menor é melhor.
export const MODALITY_METRIC: Record<Modality, string> = {
  text: 'BPC',
  code: 'BPC',
  image: 'bits/pixel',
  audio: 'bits/amostra',
  video: 'bits/pixel',
  timeseries: 'bits/valor',
  multimodal: 'bits/unidade',
};

const attention = z.object({
  type: z.literal('attention'),
  heads: z.number().int().min(1).max(32),
  window: z.number().int().min(0).max(8192).default(0), // 0 = contexto inteiro; >0 = janela deslizante
  rope: z.boolean().default(true),
});
const mlp = z.object({
  type: z.literal('mlp'),
  mult: z.number().min(1).max(8),
  activation: z.enum(['swiglu', 'gelu', 'relu2']).default('swiglu'),
});
const gru = z.object({ type: z.literal('gru'), hidden: z.number().int().min(16).max(4096) });
const conv = z.object({ type: z.literal('conv'), kernel: z.number().int().min(2).max(64) });
const moe = z.object({
  type: z.literal('moe'),
  experts: z.number().int().min(2).max(64),
  topk: z.number().int().min(1).max(8),
  mult: z.number().min(1).max(8),
});
// Embeddings de n-gramas por hash: a ideia do modelo de contagens do David, dentro da rede.
const ngram = z.object({
  type: z.literal('ngram'),
  orders: z.array(z.number().int().min(2).max(8)).min(1).max(6),
  buckets: z.number().int().min(1024).max(1 << 20),
});

const inner = z.discriminatedUnion('type', [attention, mlp, gru, conv, moe]);
export type InnerBlock = z.infer<typeof inner>;

const repeat = z.object({
  type: z.literal('repeat'),
  times: z.number().int().min(1).max(48),
  body: z.array(inner).min(1).max(8),
});

const topBlock = z.discriminatedUnion('type', [repeat, ngram, attention, mlp, gru, conv, moe]);
export type TopBlock = z.infer<typeof topBlock>;

export const archConfigSchema = z
  .object({
    version: z.literal(1).default(1),
    modality: z.enum(MODALITIES),
    tokenizer: z.enum(['bytes', 'bpe4096']).default('bytes'),
    dim: z.number().int().min(32).max(2048).refine((d) => d % 8 === 0, 'a dimensão precisa ser múltipla de 8'),
    context: z.number().int().min(16).max(8192),
    blocks: z.array(topBlock).min(1).max(24),
    norm: z.enum(['rms', 'layer']).default('rms'),
    tieOutput: z.boolean().default(true),
    dropout: z.number().min(0).max(0.5).default(0),
  })
  .superRefine((c, ctx) => {
    if (c.tokenizer === 'bpe4096' && c.modality !== 'text')
      ctx.addIssue({ code: 'custom', message: 'BPE só vale para texto', path: ['tokenizer'] });
    const check = (b: TopBlock | InnerBlock, path: (string | number)[]) => {
      if (b.type === 'attention' && c.dim % b.heads !== 0)
        ctx.addIssue({ code: 'custom', message: `a dimensão ${c.dim} precisa ser divisível por ${b.heads} cabeças`, path });
      if (b.type === 'moe' && b.topk > b.experts)
        ctx.addIssue({ code: 'custom', message: 'topk não pode passar do número de especialistas', path });
    };
    c.blocks.forEach((b, i) => {
      check(b, ['blocks', i]);
      if (b.type === 'repeat') b.body.forEach((x, j) => check(x, ['blocks', i, 'body', j]));
    });
    const est = estimate(c as ArchConfig);
    if (est.params > 400_000_000)
      ctx.addIssue({ code: 'custom', message: 'acima de 400 M de parâmetros: grande demais para a plataforma', path: ['dim'] });
  });

export type ArchConfig = z.output<typeof archConfigSchema>;

export function vocabSize(c: Pick<ArchConfig, 'tokenizer'>) {
  return c.tokenizer === 'bpe4096' ? 4096 : 256;
}

function innerParams(b: InnerBlock, d: number) {
  switch (b.type) {
    case 'attention':
      return 4 * d * d;
    case 'mlp': {
      const h = Math.round(d * b.mult);
      return (b.activation === 'swiglu' ? 3 : 2) * d * h;
    }
    case 'gru':
      return 3 * (d * b.hidden + b.hidden * b.hidden + b.hidden) + b.hidden * d;
    case 'conv':
      return d * b.kernel + d * d;
    case 'moe': {
      const h = Math.round(d * b.mult);
      return b.experts * 3 * d * h + d * b.experts;
    }
  }
}
function innerActive(b: InnerBlock, d: number) {
  if (b.type === 'moe') return b.topk * 3 * d * Math.round(d * b.mult) + d * b.experts;
  return innerParams(b, d);
}

export interface Estimate {
  params: number;
  activeParams: number;
  layers: number;
  flopsPerToken: number;
  trainMemMB: number; // pesos + gradientes + Adam + ativações (lote 16)
  inferMemMB: number;
  breakdown: { label: string; params: number }[];
}

export function estimate(c: ArchConfig): Estimate {
  const d = c.dim;
  const V = vocabSize(c);
  const breakdown: { label: string; params: number }[] = [];
  let params = V * d;
  let active = V * d;
  breakdown.push({ label: 'Embedding', params: V * d });
  let layers = 0;
  let attnLayers = 0;
  const addInner = (b: InnerBlock, times: number) => {
    const p = innerParams(b, d) + d; // + norma
    params += p * times;
    active += (innerActive(b, d) + d) * times;
    layers += times;
    if (b.type === 'attention') attnLayers += times;
  };
  for (const b of c.blocks) {
    if (b.type === 'repeat') {
      const before = params;
      for (const x of b.body) addInner(x, b.times);
      breakdown.push({ label: `Bloco × ${b.times}`, params: params - before });
    } else if (b.type === 'ngram') {
      const p = b.orders.length * b.buckets * d;
      params += p;
      active += b.orders.length * d; // consulta, não multiplica
      breakdown.push({ label: `N-gramas (${b.orders.join(', ')})`, params: p });
    } else {
      const before = params;
      addInner(b, 1);
      breakdown.push({ label: LABEL[b.type], params: params - before });
    }
  }
  if (!c.tieOutput) {
    params += d * V;
    active += d * V;
    breakdown.push({ label: 'Saída', params: d * V });
  }
  params += d;
  const ctx = c.context;
  const flopsPerToken = 6 * active + 12 * attnLayers * d * ctx;
  const batch = 16;
  const actBytes = batch * ctx * d * Math.max(layers, 1) * 34; // bf16, regra prática
  const trainMemMB = Math.round((params * 16 + actBytes) / 1e6);
  const inferMemMB = Math.round((params * 2 + ctx * d * 4 * Math.max(attnLayers, 1) * 2) / 1e6);
  return { params, activeParams: active, layers, flopsPerToken, trainMemMB, inferMemMB, breakdown };
}

export const LABEL: Record<string, string> = {
  attention: 'Atenção',
  mlp: 'MLP',
  gru: 'Memória recorrente (GRU)',
  conv: 'Convolução causal',
  moe: 'Mistura de especialistas',
  ngram: 'N-gramas por hash',
  repeat: 'Bloco repetido',
};

// Tempo estimado de treino. Eficiência efetiva conservadora por tipo de hardware.
export const HARDWARE = {
  cpu: { label: 'Seu PC (só CPU)', flops: 0.2e12 },
  local: { label: 'Seu PC (GPU média)', flops: 15e12 },
} as const;

export function trainSeconds(c: ArchConfig, tokens: number, hw: keyof typeof HARDWARE) {
  return (estimate(c).flopsPerToken * tokens) / HARDWARE[hw].flops;
}

export function formatParams(n: number) {
  if (n >= 1e9) return (n / 1e9).toFixed(2).replace('.', ',') + ' B';
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' M';
  if (n >= 1e3) return (n / 1e3).toFixed(0) + ' K';
  return String(n);
}

export function formatDuration(s: number) {
  if (s < 60) return `${Math.max(1, Math.round(s))} s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  return `${(s / 3600).toFixed(1).replace('.', ',')} h`;
}

// Modelos de partida
export const TEMPLATES: { slug: string; name: string; description: string; config: ArchConfig }[] = [
  {
    slug: 'thinking-lite',
    name: 'Thinking-Lite',
    description: 'A rede do David: transformer de 4 camadas, 384 de dimensão, BPE de 4096 tokens. 1,576 BPC na Wikipedia em português.',
    config: {
      version: 1,
      modality: 'text',
      tokenizer: 'bpe4096',
      dim: 384,
      context: 256,
      norm: 'layer',
      tieOutput: true,
      dropout: 0,
      blocks: [{ type: 'repeat', times: 4, body: [{ type: 'attention', heads: 6, window: 0, rope: true }, { type: 'mlp', mult: 4, activation: 'gelu' }] }],
    },
  },
  {
    slug: 'bytes-hibrido',
    name: 'Híbrido de bytes',
    description: 'Lê bytes direto, com n-gramas por hash (a memória do modelo de contagens) antes das camadas de atenção.',
    config: {
      version: 1,
      modality: 'text',
      tokenizer: 'bytes',
      dim: 256,
      context: 512,
      norm: 'rms',
      tieOutput: true,
      dropout: 0,
      blocks: [
        { type: 'ngram', orders: [2, 3, 4], buckets: 16384 },
        { type: 'repeat', times: 6, body: [{ type: 'attention', heads: 4, window: 128, rope: true }, { type: 'mlp', mult: 3, activation: 'swiglu' }] },
      ],
    },
  },
  {
    slug: 'pixel-mini',
    name: 'Pixel Mini',
    description: 'Gera imagens 32×32 pixel a pixel, com convolução e atenção.',
    config: {
      version: 1,
      modality: 'image',
      tokenizer: 'bytes',
      dim: 192,
      context: 1024,
      norm: 'rms',
      tieOutput: true,
      dropout: 0,
      blocks: [{ type: 'repeat', times: 6, body: [{ type: 'conv', kernel: 4 }, { type: 'attention', heads: 4, window: 256, rope: true }, { type: 'mlp', mult: 2, activation: 'gelu' }] }],
    },
  },
  {
    slug: 'voz-recorrente',
    name: 'Voz Recorrente',
    description: 'Áudio μ-law a 8 kHz com memória recorrente (GRU) e mistura de especialistas.',
    config: {
      version: 1,
      modality: 'audio',
      tokenizer: 'bytes',
      dim: 256,
      context: 2048,
      norm: 'rms',
      tieOutput: true,
      dropout: 0,
      blocks: [{ type: 'repeat', times: 4, body: [{ type: 'conv', kernel: 8 }, { type: 'gru', hidden: 256 }, { type: 'moe', experts: 4, topk: 1, mult: 2 }] }],
    },
  },
];
