import type { Env } from "../lib/env";
import { defaultOriginCep } from "../lib/env";
import { json } from "../lib/response";

// Protegida pelo _middleware.ts. Expõe apenas o CEP de origem padrão (não é
// segredo) para pré-preencher o campo editável na Aba de Frete.
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  return json({ defaultOriginCep: defaultOriginCep(env) });
};
