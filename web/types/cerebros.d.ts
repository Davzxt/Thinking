// O motor é JavaScript puro porque roda igual no navegador, no worker e no servidor.
declare module '@/public/cerebros/motor.js' {
  export type Opcoes = { sem?: string; ruido?: number; apagao?: number; semDireto?: number; casos?: number[]; mapa?: unknown };
  export type Grafo = { nodes: { id: string; k: 'in' | 'out' | 'n'; x: number; y: number }[]; edges: { a: string; b: string; w: number }[]; groups: unknown[]; rules: unknown[] };
  const Motor: {
    MUNDOS: Record<string, { n: string; need: number; T: number }>;
    TESTE: Record<string, number[]>;
    limpa(g: unknown, maxN?: number, maxE?: number): Grafo;
    limpaMapa(m: unknown): { W: number };
    tamanho(g: Grafo): number;
    build(g: Grafo): object;
    params(g: Grafo): Float64Array;
    evalP(net: object, p: Float64Array, mundo: string, casos: number[], op?: Opcoes | null, prazo?: number): { fit: number; score: number };
    desafio(dia: string): { dia: string; n: number; w: string; op: Opcoes; regra: string };
    minimo(mundo: string): number;
    hojeUTC(): string;
    podeNoDesafio(g: Grafo, op: Opcoes): string;
  };
  export default Motor;
}
declare module '@/public/cerebros/llm.js' {
  export type Cfg = { dim: number; ctx: number; cab: number; camadas: string[]; kern: number; mult: number; ativ: string; lr: number; lote: number; letras: string };
  const LLM: { limpaCfg(c: unknown): Cfg; contaPesos(c: Cfg, V: number): number };
  export default LLM;
}
declare module '@/public/cerebros/llm-ref.js' {
  const R: { surpresa(d: { cfg: unknown; pesos: unknown }, texto: string, max?: number, prazo?: number): { bpc: number; letras: number; pesos: number } };
  export default R;
}
declare module '@/public/cerebros/vida.js' {
  const Vida: { limpa(v: unknown): { especies: unknown[] } };
  export default Vida;
}
