import type { Env } from "../../lib/env";
import type { Product } from "../../../shared/types";
import { listProducts, saveProducts } from "../../lib/products";
import { validateProductInput } from "../../lib/validation";
import { errorJson, json } from "../../lib/response";

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const products = await listProducts(env);
  return json({ products });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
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

  const now = new Date().toISOString();
  const product: Product = {
    id: crypto.randomUUID(),
    ...result.value,
    createdAt: now,
    updatedAt: now,
  };

  const products = await listProducts(env);
  products.push(product);
  await saveProducts(env, products);

  return json({ product }, { status: 201 });
};
