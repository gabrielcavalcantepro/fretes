import type { Env } from "../../lib/env";
import { invalidateFreightCache, listProducts, saveProducts } from "../../lib/products";
import { validateProductInput } from "../../lib/validation";
import { errorJson, json } from "../../lib/response";

export const onRequestPut: PagesFunction<Env> = async ({ request, env, params }) => {
  const id = String(params.id);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorJson("Corpo da requisição inválido.", 400);
  }

  const result = validateProductInput(body);
  if (!result.ok) {
    return errorJson(result.error, 400);
  }

  const products = await listProducts(env);
  const index = products.findIndex((p) => p.id === id);
  if (index === -1) {
    return errorJson("Produto não encontrado.", 404);
  }

  const updated = {
    ...products[index],
    ...result.value,
    updatedAt: new Date().toISOString(),
  };
  products[index] = updated;
  await saveProducts(env, products);
  await invalidateFreightCache(env, id);

  return json({ product: updated });
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params }) => {
  const id = String(params.id);

  const products = await listProducts(env);
  const index = products.findIndex((p) => p.id === id);
  if (index === -1) {
    return errorJson("Produto não encontrado.", 404);
  }

  products.splice(index, 1);
  await saveProducts(env, products);
  await invalidateFreightCache(env, id);

  return json({ deleted: true });
};
