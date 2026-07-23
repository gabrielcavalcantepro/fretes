import type { CarrierServiceQuote, PackageFormat, Product } from "../../shared/types";
import { DEFAULT_MELHOR_ENVIO_USER_AGENT, isProductionMelhorEnvio, type Env } from "./env";
import { MIN_INSURANCE_VALUE } from "./carriers";

const SANDBOX_BASE_URL = "https://sandbox.melhorenvio.com.br/api/v2";
const PRODUCTION_BASE_URL = "https://melhorenvio.com.br/api/v2";

// Erros que afetam a cotação inteira (config/autenticação/formato de
// requisição), em oposição a uma rota específica genuinamente sem cotação.
// A rota de frete usa essa classe base para decidir quando abortar cedo e
// mostrar um erro claro, em vez de repetir a mesma falha 26 vezes.
export class MelhorEnvioSystemicError extends Error {}
export class MelhorEnvioAuthError extends MelhorEnvioSystemicError {}
export class MelhorEnvioRequestError extends MelhorEnvioSystemicError {}

/**
 * Tenta extrair uma mensagem legível do corpo de erro da Melhor Envio, que
 * normalmente vem como JSON no formato `{ message, errors: { campo: [...] } }`.
 * Cai para o texto bruto (truncado) se não for esse formato.
 */
function parseErrorBody(status: number, text: string): string {
  try {
    const parsed = JSON.parse(text) as { message?: string; errors?: Record<string, string[]> };
    const fieldErrors = parsed.errors
      ? Object.values(parsed.errors).flat().filter(Boolean).join(" ")
      : "";
    const base = parsed.message || `Erro ${status} na Melhor Envio`;
    return fieldErrors ? `${base}: ${fieldErrors}` : base;
  } catch {
    return `Melhor Envio respondeu ${status}: ${text.slice(0, 300)}`;
  }
}

interface MelhorEnvioQuoteItem {
  id?: number | string;
  name?: string;
  price?: string | number;
  error?: string;
  company?: {
    id?: number;
    name?: string;
  };
}

function baseUrl(env: Env): string {
  return isProductionMelhorEnvio(env) ? PRODUCTION_BASE_URL : SANDBOX_BASE_URL;
}

// Mapeamento best-effort do nosso formato interno para o valor que a Melhor
// Envio poderia esperar. IMPORTANTE (achado ao investigar este recurso):
// testamos empiricamente o endpoint /me/shipment/calculate enviando este
// campo com vários valores ("box"/"envelope"/"cylinder", 1/2/3, e omitido) e
// a resposta foi byte-a-byte idêntica em todos os casos — o SDK oficial da
// Melhor Envio também não expõe um campo de formato para ESTE endpoint
// (apenas altura/largura/comprimento/peso/valor segurado). Ou seja: o
// endpoint de cotação aparenta ignorar completamente este campo (formato
// provavelmente só importa na geração da etiqueta, não no cálculo do frete).
// Mantemos o envio mesmo assim (não atrapalha, e cobre a possibilidade da
// Melhor Envio passar a considerá-lo no futuro), mas o efeito real e
// confirmado do campo "Formato da embalagem" hoje é a altura ser omitida do
// cálculo para envelopes (isso SIM muda o preço, pois afeta peso cúbico).
const FORMAT_MAP: Record<PackageFormat, string> = {
  box: "box",
  envelope: "envelope",
  roll: "cylinder",
};

interface ShipmentPackage {
  format: string;
  width: number;
  length: number;
  weight: number;
  height?: number;
}

function buildPackage(product: Product): ShipmentPackage {
  const pkg: ShipmentPackage = {
    format: FORMAT_MAP[product.packageFormat],
    width: product.widthCm,
    length: product.lengthCm,
    weight: product.weightKg,
  };
  // Envelope é uma medida 2D (spec do usuário): altura não se aplica e é
  // omitida do payload em vez de forçar um valor arbitrário.
  if (product.packageFormat !== "envelope" && product.heightCm !== null) {
    pkg.height = product.heightCm;
  }
  return pkg;
}

/**
 * Consulta a Melhor Envio para uma única rota (CEP de origem e destino),
 * retornando a lista bruta de cotações por serviço/transportadora
 * configurada na conta. Lança MelhorEnvioAuthError se o token for
 * inválido/expirado (para permitir abortar o restante das chamadas em vez
 * de repetir o mesmo erro 26 vezes).
 *
 * O CEP de origem é passado explicitamente (não lido de env/ORIGIN_CEP
 * aqui) porque a cobertura de algumas transportadoras — principalmente
 * aéreas, como a Azul Cargo Express — varia por zona de coleta dentro da
 * mesma cidade, então o usuário pode querer testar CEPs de origem
 * diferentes na Aba de Frete sem redeploy.
 */
export async function calculateShipment(
  env: Env,
  originCepValue: string,
  destinationCep: string,
  product: Product,
): Promise<MelhorEnvioQuoteItem[]> {
  const url = `${baseUrl(env)}/me/shipment/calculate`;
  const body = {
    from: { postal_code: originCepValue.replace(/\D/g, "") },
    to: { postal_code: destinationCep.replace(/\D/g, "") },
    package: buildPackage(product),
    options: {
      insurance_value: product.declaredValue ?? MIN_INSURANCE_VALUE,
      receipt: false,
      own_hand: false,
    },
  };

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.MELHOR_ENVIO_TOKEN}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": env.MELHOR_ENVIO_USER_AGENT || DEFAULT_MELHOR_ENVIO_USER_AGENT,
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new MelhorEnvioRequestError(
      `Falha de rede ao consultar a Melhor Envio: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new MelhorEnvioAuthError("Token da Melhor Envio inválido, expirado ou sem permissão.");
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new MelhorEnvioRequestError(parseErrorBody(response.status, text));
  }

  const data = await response.json().catch(() => null);
  if (!Array.isArray(data)) {
    throw new MelhorEnvioRequestError("Resposta inesperada da Melhor Envio (formato não reconhecido).");
  }

  // Diagnóstico temporário/opcional: com MELHOR_ENVIO_DEBUG=1, loga a
  // resposta bruta e completa (sem nenhum processamento) de cada rota
  // consultada, visível via `wrangler tail` ou nos logs do Cloudflare
  // Pages. Existe para investigar divergências entre o que a API realmente
  // devolve e o que a tela exibe, sem precisar confiar só na UI.
  if (env.MELHOR_ENVIO_DEBUG === "1") {
    console.log(
      `[MELHOR_ENVIO_DEBUG] destino=${destinationCep} request=${JSON.stringify(body)} response=${JSON.stringify(data)}`,
    );
  }

  return data as MelhorEnvioQuoteItem[];
}

/**
 * Agrupa as cotações brutas por transportadora parceira (casando o nome
 * retornado pela API com a nossa lista fixa via matchPartnerCarrier),
 * mantendo TODAS as modalidades de cada transportadora (ex: PAC e SEDEX dos
 * Correios), ordenadas da mais barata para a mais cara. A UI mostra a mais
 * barata como valor principal e as demais como opções expansíveis.
 */
export function groupServicesByCarrier(
  quotes: MelhorEnvioQuoteItem[],
  matchPartnerCarrier: (name: string | undefined | null) => string | null,
): Record<string, CarrierServiceQuote[]> {
  const grouped: Record<string, CarrierServiceQuote[]> = {};
  for (const quote of quotes) {
    if (quote.error) continue;
    const price = typeof quote.price === "string" ? parseFloat(quote.price) : quote.price;
    if (typeof price !== "number" || !Number.isFinite(price)) continue;
    const carrier = matchPartnerCarrier(quote.company?.name);
    if (!carrier) continue;
    const name = quote.name || carrier;
    (grouped[carrier] ??= []).push({ name, price });
  }
  for (const carrier of Object.keys(grouped)) {
    grouped[carrier].sort((a, b) => a.price - b.price);
  }
  return grouped;
}
