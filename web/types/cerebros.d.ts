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
declare module '@/public/cerebros/vida.js' {
  const Vida: { limpa(v: unknown): { especies: unknown[] } };
  export default Vida;
}
