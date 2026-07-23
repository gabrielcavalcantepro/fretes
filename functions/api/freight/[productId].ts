import type { Env } from "../../lib/env";
import { DEFAULT_FREIGHT_CACHE_TTL_SECONDS, defaultOriginCep, intEnv, isValidCep, normalizeCep } from "../../lib/env";
import type { FreightColumn, FreightRow, FreightTableResponse } from "../../../shared/types";
import { freightColumnKey } from "../../../shared/types";
import {
  listProducts,
  freightCacheKey,
  getCachedFreightResponse,
  putCachedFreightResponse,
} from "../../lib/products";
import { DESTINATION_STATES, type StateDestination } from "../../lib/states";
import { PARTNER_CARRIERS, matchPartnerCarrier } from "../../lib/carriers";
import { groupServicesByCarrier, calculateShipment } from "../../lib/melhorEnvio";
import { errorJson, json } from "../../lib/response";

// Se pelo menos essa fração das rotas falhar com erro (em vez de retornar
// uma cotação, mesmo que vazia), tratamos como problema sistêmico (config,
// token, CEP de origem, dados do produto) em vez de indisponibilidade
// pontual de transportadoras em algumas rotas.
const SYSTEMIC_FAILURE_RATIO = 0.7;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface RawRow {
  state: StateDestination;
  grouped: ReturnType<typeof groupServicesByCarrier>;
  error?: string;
}

// As colunas da tabela são a união de todas as modalidades (transportadora
// + serviço, ex: "Correios"+"PAC") vistas em QUALQUER estado desta cotação —
// nem toda modalidade aparece em toda rota, mas a tabela precisa de um
// conjunto fixo de colunas para todas as linhas.
function buildColumns(rawRows: RawRow[]): FreightColumn[] {
  const seen = new Map<string, FreightColumn>();
  for (const row of rawRows) {
    if (row.error) continue;
    for (const carrier of PARTNER_CARRIERS) {
      for (const service of row.grouped[carrier] ?? []) {
        const key = freightColumnKey(carrier, service.name);
        if (!seen.has(key)) seen.set(key, { carrier, service: service.name });
      }
    }
  }
  return PARTNER_CARRIERS.flatMap((carrier) =>
    [...seen.values()].filter((c) => c.carrier === carrier).sort((a, b) => a.service.localeCompare(b.service, "pt-BR")),
  );
}

function buildRow(row: RawRow, columns: FreightColumn[]): FreightRow {
  const prices: Record<string, number | null> = {};
  const cheapestPerCarrier: number[] = [];

  if (!row.error) {
    for (const carrier of PARTNER_CARRIERS) {
      const services = row.grouped[carrier] ?? [];
      if (services.length > 0) cheapestPerCarrier.push(services[0].price);
    }
    for (const col of columns) {
      const match = (row.grouped[col.carrier] ?? []).find((s) => s.name === col.service);
      prices[freightColumnKey(col.carrier, col.service)] = match ? match.price : null;
    }
  }

  const average =
    cheapestPerCarrier.length > 0
      ? round2(cheapestPerCarrier.reduce((a, b) => a + b, 0) / cheapestPerCarrier.length)
      : null;

  return {
    uf: row.state.uf,
    stateName: row.state.name,
    prices,
    average,
    ...(row.error ? { error: row.error } : {}),
  };
}

export const onRequestGet: PagesFunction<Env> = async ({ env, params, request }) => {
  const productId = String(params.productId);
  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get("refresh") === "1";

  const originCepParam = url.searchParams.get("originCep");
  const originCep = originCepParam ? normalizeCep(originCepParam) : defaultOriginCep(env);
  if (!isValidCep(originCep)) {
    return errorJson("CEP de origem inválido — informe um CEP com 8 dígitos.", 400);
  }

  const products = await listProducts(env);
  const product = products.find((p) => p.id === productId);
  if (!product) {
    return errorJson("Produto não encontrado.", 404);
  }

  const cacheKey = freightCacheKey(productId, originCep);
  if (!forceRefresh) {
    const cached = await getCachedFreightResponse(env, cacheKey);
    if (cached) {
      return json({ ...cached, cached: true });
    }
  }

  if (!env.MELHOR_ENVIO_TOKEN) {
    return errorJson(
      "Servidor não configurado: defina MELHOR_ENVIO_TOKEN nas variáveis de ambiente.",
      500,
    );
  }

  const rawRows: RawRow[] = [];

  // Consulta o primeiro destino isoladamente: qualquer erro nessa primeira
  // chamada (autenticação, CEP de origem inválido, dados do produto
  // rejeitados, falha de rede) é, na prática, um problema que afeta TODAS as
  // 26 rotas da mesma forma — não faz sentido repetir a mesma falha 26 vezes
  // e mostrar uma tabela inteira de "indisponível" sem explicar por quê.
  // Abortamos cedo com uma mensagem clara em vez disso.
  const [first, ...rest] = DESTINATION_STATES;
  try {
    const quotes = await calculateShipment(env, originCep, first.cep, product);
    rawRows.push({ state: first, grouped: groupServicesByCarrier(quotes, matchPartnerCarrier) });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return errorJson(message, 502);
  }

  const settled = await Promise.allSettled(
    rest.map((state) => calculateShipment(env, originCep, state.cep, product)),
  );

  settled.forEach((result, i) => {
    const state = rest[i];
    if (result.status === "fulfilled") {
      rawRows.push({ state, grouped: groupServicesByCarrier(result.value, matchPartnerCarrier) });
    } else {
      const reason = result.reason;
      rawRows.push({ state, grouped: {}, error: reason instanceof Error ? reason.message : String(reason) });
    }
  });

  const columns = buildColumns(rawRows);
  const rows = rawRows.map((row) => buildRow(row, columns));
  rows.sort((a, b) => a.stateName.localeCompare(b.stateName, "pt-BR"));

  const errorRows = rows.filter((r) => r.error);
  const isSystemicFailure = errorRows.length / rows.length >= SYSTEMIC_FAILURE_RATIO;

  const response: FreightTableResponse = {
    productId,
    originCep,
    columns,
    rows,
    generatedAt: new Date().toISOString(),
    cached: false,
    ...(isSystemicFailure
      ? {
          systemicError: `A maior parte das rotas (${errorRows.length} de ${rows.length}) falhou com o mesmo erro: "${errorRows[0].error}". Isso geralmente indica um problema de configuração (CEP de origem, token da Melhor Envio ou dados do produto) em vez de falta real de cotação — verifique antes de assumir que as transportadoras não atendem essas rotas.`,
        }
      : errorRows.length > 0
        ? { warning: "Algumas rotas não puderam ser consultadas e foram marcadas como indisponíveis." }
        : {}),
  };

  // Não cacheia quando o problema parece sistêmico: é bem mais provável que
  // seja algo a corrigir (config/token/CEP) do que uma indisponibilidade real
  // que valha a pena guardar por FREIGHT_CACHE_TTL_SECONDS.
  if (!isSystemicFailure) {
    const ttl = intEnv(env.FREIGHT_CACHE_TTL_SECONDS, DEFAULT_FREIGHT_CACHE_TTL_SECONDS);
    await putCachedFreightResponse(env, cacheKey, response, ttl);
  }

  return json(response);
};
