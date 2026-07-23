import type { Env } from "../lib/env";
import { isSessionValid } from "../lib/auth";
import { errorJson } from "../lib/response";

// Rotas acessíveis sem sessão válida: o mecanismo de login, e logout (que
// precisa funcionar mesmo com uma sessão já expirada, para limpar o cookie).
// Este middleware vive em functions/api/ (não na raiz de functions/) de
// propósito: ele só deve interceptar chamadas de API, nunca a entrega dos
// arquivos estáticos do frontend (senão a própria tela de login, servida
// como HTML estático, ficaria bloqueada para quem ainda não tem sessão).
const PUBLIC_PATHS = new Set(["/api/auth/login", "/api/auth/logout"]);

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const { pathname } = new URL(request.url);

  if (PUBLIC_PATHS.has(pathname)) {
    return context.next();
  }

  const valid = await isSessionValid(request, env);
  if (!valid) {
    return errorJson("Sessão inválida ou expirada. Faça login novamente.", 401);
  }

  return context.next();
};
