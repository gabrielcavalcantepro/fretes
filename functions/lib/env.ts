// Contrato das variáveis de ambiente / bindings usados pelas Pages Functions.
// As 4 primeiras são obrigatórias (ver seção 9 do spec e .env.example).
// As demais têm valores padrão sensatos e só precisam ser definidas para
// customizar comportamento (TTL de cache, tentativas de login, etc.).
export interface Env {
  DASHBOARD_KV: KVNamespace;

  MELHOR_ENVIO_TOKEN: string;
  DASHBOARD_PASSWORD_HASH: string;

  ORIGIN_CEP?: string;
  MELHOR_ENVIO_ENV?: string; // "sandbox" | "production"

  /** Identificação exigida pela Melhor Envio no header User-Agent das requisições. */
  MELHOR_ENVIO_USER_AGENT?: string;

  FREIGHT_CACHE_TTL_SECONDS?: string;
  SESSION_TTL_SECONDS?: string;
  LOGIN_MAX_ATTEMPTS?: string;
  LOGIN_LOCKOUT_SECONDS?: string;

  /** Diagnóstico: "1" loga a requisição e resposta brutas da Melhor Envio (console.log). */
  MELHOR_ENVIO_DEBUG?: string;
}

// O spec sugere "60000-000" como padrão, mas esse CEP não existe na base dos
// Correios (a API de produção da Melhor Envio rejeita CEPs inexistentes,
// mesmo que o sandbox aceite qualquer formato válido). Usamos um CEP real do
// Centro de Fortaleza-CE (Rua Major Facundo) que cumpre a mesma função
// descrita no spec seção 7 — um CEP central/genérico de Fortaleza, não o
// endereço exato do usuário.
export const DEFAULT_ORIGIN_CEP = "60025-100";
export const DEFAULT_FREIGHT_CACHE_TTL_SECONDS = 60 * 60; // 1 hora
export const DEFAULT_SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 horas
export const DEFAULT_LOGIN_MAX_ATTEMPTS = 5;
export const DEFAULT_LOGIN_LOCKOUT_SECONDS = 15 * 60; // 15 minutos
export const DEFAULT_MELHOR_ENVIO_USER_AGENT =
  "Dashboard de Frete Interno (configure MELHOR_ENVIO_USER_AGENT com seu contato)";

/** CEP de origem padrão (configurado via env), usado para pré-preencher o campo editável na Aba de Frete. */
export function defaultOriginCep(env: Env): string {
  return (env.ORIGIN_CEP || DEFAULT_ORIGIN_CEP).replace(/\D/g, "");
}

/** Um CEP brasileiro válido tem 8 dígitos. */
export function isValidCep(cep: string): boolean {
  return /^\d{8}$/.test(cep.replace(/\D/g, ""));
}

export function normalizeCep(cep: string): string {
  return cep.replace(/\D/g, "");
}

export function isProductionMelhorEnvio(env: Env): boolean {
  return (env.MELHOR_ENVIO_ENV || "sandbox").toLowerCase() === "production";
}

export function intEnv(value: string | undefined, fallback: number): number {
  const n = value ? parseInt(value, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
