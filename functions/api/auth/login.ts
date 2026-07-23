import type { Env } from "../../lib/env";
import {
  checkLoginRateLimit,
  createSessionCookie,
  getClientIp,
  recordFailedLoginAttempt,
  resetLoginAttempts,
  verifyPassword,
} from "../../lib/auth";
import { errorJson, json } from "../../lib/response";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ip = getClientIp(request);

  const rateLimit = await checkLoginRateLimit(env, ip);
  if (!rateLimit.allowed) {
    return errorJson(
      "Muitas tentativas de login. Aguarde antes de tentar novamente.",
      429,
      rateLimit.retryAfterSeconds ? { "Retry-After": String(rateLimit.retryAfterSeconds) } : undefined,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorJson("Corpo da requisição inválido.", 400);
  }

  const password = typeof (body as { password?: unknown })?.password === "string"
    ? (body as { password: string }).password
    : "";

  if (!password) {
    return errorJson("Informe a senha.", 400);
  }

  if (!env.DASHBOARD_PASSWORD_HASH) {
    return errorJson(
      "Servidor não configurado: defina DASHBOARD_PASSWORD_HASH nas variáveis de ambiente.",
      500,
    );
  }

  const valid = await verifyPassword(password, env.DASHBOARD_PASSWORD_HASH);
  if (!valid) {
    await recordFailedLoginAttempt(env, ip);
    return errorJson("Senha incorreta.", 401);
  }

  await resetLoginAttempts(env, ip);
  const cookie = await createSessionCookie(env);

  return json({ authenticated: true }, { headers: { "Set-Cookie": cookie } });
};
