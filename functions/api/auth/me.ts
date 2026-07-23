import type { Env } from "../../lib/env";
import { json } from "../../lib/response";

// Protegida pelo _middleware.ts: se chegou aqui, a sessão já é válida.
export const onRequestGet: PagesFunction<Env> = async () => {
  return json({ authenticated: true });
};
