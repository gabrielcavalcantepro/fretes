// Tipos compartilhados entre o frontend (src/) e as Pages Functions (functions/).

/**
 * Formato da embalagem, nos mesmos termos usados pela Melhor Envio.
 * "envelope" é uma medida 2D: altura não se aplica (ver ProductInput.heightCm).
 */
export type PackageFormat = "box" | "envelope" | "roll";

export interface Product {
  id: string;
  name: string;
  weightKg: number;
  packageFormat: PackageFormat;
  /** Altura em cm. null quando packageFormat === "envelope" (não se aplica). */
  heightCm: number | null;
  widthCm: number;
  lengthCm: number;
  /** Valor declarado em R$. Se ausente, o backend usa o mínimo aceito pela API. */
  declaredValue: number | null;
  createdAt: string;
  updatedAt: string;
}

/** Payload aceito ao criar/editar um produto (sem campos gerados pelo servidor). */
export interface ProductInput {
  name: string;
  weightKg: number;
  packageFormat: PackageFormat;
  heightCm: number | null;
  widthCm: number;
  lengthCm: number;
  declaredValue: number | null;
}

/** Nome de uma transportadora parceira, conforme lista em functions/lib/carriers.ts */
export type CarrierName = string;

/** Uma modalidade/serviço específico de uma transportadora (ex: PAC, SEDEX, éFácil). */
export interface CarrierServiceQuote {
  name: string;
  price: number;
}

/**
 * Uma coluna da tabela = uma modalidade específica de uma transportadora
 * (ex: "Correios" + "PAC", "Correios" + "SEDEX"). A lista de colunas é a
 * união de todas as modalidades vistas em qualquer estado nesta cotação —
 * nem toda transportadora/modalidade aparece em toda rota.
 */
export interface FreightColumn {
  carrier: CarrierName;
  service: string;
}

/** Chave estável para indexar FreightRow.prices por coluna. */
export function freightColumnKey(carrier: string, service: string): string {
  return `${carrier}::${service}`;
}

export interface FreightRow {
  uf: string;
  stateName: string;
  /**
   * Preço por coluna (chave = freightColumnKey(carrier, service)). Ausente
   * ou null = indisponível para esta rota.
   */
  prices: Record<string, number | null>;
  /** Média dos preços mais baratos de cada transportadora nesta linha; null se nenhuma atendeu. */
  average: number | null;
  /** Preenchido quando a cotação inteira da linha falhou (erro de rede/API). */
  error?: string;
}

export interface FreightTableResponse {
  productId: string;
  /** CEP de origem efetivamente usado nesta cotação (8 dígitos, sem máscara). */
  originCep: string;
  columns: FreightColumn[];
  rows: FreightRow[];
  generatedAt: string;
  /** true quando a resposta veio do cache em vez de uma nova consulta. */
  cached: boolean;
  /** Mensagem não bloqueante: algumas rotas (poucas) falharam pontualmente. */
  warning?: string;
  /**
   * Preenchido quando a maioria das rotas falha com o mesmo tipo de erro —
   * sinal forte de problema de configuração (token, CEP de origem, dados do
   * produto) em vez de indisponibilidade real de transportadoras. Distinto
   * de `warning`: os dois nunca vêm preenchidos ao mesmo tempo.
   */
  systemicError?: string;
}

export interface ApiErrorBody {
  error: string;
}
