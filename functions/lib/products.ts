import type { FreightTableResponse, Product } from "../../shared/types";
import type { Env } from "./env";
import { getJSON, putJSON } from "./kv";

const PRODUCTS_KEY = "products";

// Produtos criados antes da adição de packageFormat não têm esse campo no
// KV. Normaliza para "box" na leitura, para não depender de o usuário
// reabrir e salvar cada produto manualmente após o deploy dessa mudança.
function normalizeProduct(product: Product): Product {
  return {
    ...product,
    packageFormat: product.packageFormat ?? "box",
  };
}

export async function listProducts(env: Env): Promise<Product[]> {
  const products = await getJSON<Product[]>(env.DASHBOARD_KV, PRODUCTS_KEY);
  return (products ?? []).map(normalizeProduct);
}

export async function saveProducts(env: Env, products: Product[]): Promise<void> {
  await putJSON(env.DASHBOARD_KV, PRODUCTS_KEY, products);
}

// A chave inclui o CEP de origem: com o CEP editável na Aba de Frete, o
// mesmo produto pode ter cotações cacheadas para vários CEPs de origem
// diferentes ao mesmo tempo, e trocar o CEP não pode reaproveitar o cache
// de outro CEP.
export function freightCacheKey(productId: string, originCep: string): string {
  return `freight-cache:${productId}:${originCep}`;
}

// Incremente sempre que o formato de FreightTableResponse mudar (campos
// adicionados/removidos/renomeados). Sem isso, um deploy que muda o formato
// pode servir um payload de cache antigo — incompatível com o frontend
// novo — e quebrar a tela com "Cannot read properties of undefined"
// (foi exatamente o que aconteceu ao trocar `carriers`/`services` por
// `columns`/`prices`: o cache antigo continuou sendo servido como se fosse
// válido). Com a versão, um payload de versão diferente é tratado como
// cache miss e recalculado, em vez de quebrar a UI.
export const FREIGHT_CACHE_SCHEMA_VERSION = 2;

interface CachedFreightEntry {
  schemaVersion: number;
  response: FreightTableResponse;
}

export async function getCachedFreightResponse(
  env: Env,
  cacheKey: string,
): Promise<FreightTableResponse | null> {
  const cached = await getJSON<CachedFreightEntry>(env.DASHBOARD_KV, cacheKey);
  if (!cached || cached.schemaVersion !== FREIGHT_CACHE_SCHEMA_VERSION) return null;
  return cached.response;
}

export async function putCachedFreightResponse(
  env: Env,
  cacheKey: string,
  response: FreightTableResponse,
  ttlSeconds: number,
): Promise<void> {
  const entry: CachedFreightEntry = { schemaVersion: FREIGHT_CACHE_SCHEMA_VERSION, response };
  await putJSON(env.DASHBOARD_KV, cacheKey, entry, { expirationTtl: ttlSeconds });
}

// Ao editar/excluir um produto, invalida o cache para TODOS os CEPs de
// origem já consultados para ele (não só um), via listagem por prefixo.
export async function invalidateFreightCache(env: Env, productId: string): Promise<void> {
  const prefix = `freight-cache:${productId}:`;
  const list = await env.DASHBOARD_KV.list({ prefix });
  await Promise.all(list.keys.map((key) => env.DASHBOARD_KV.delete(key.name)));
}
