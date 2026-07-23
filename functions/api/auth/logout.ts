import type { Env } from "../../lib/env";
import { clearSessionCookie } from "../../lib/auth";
import { json } from "../../lib/response";

export const onRequestPost: PagesFunction<Env> = async () => {
  return json({ authenticated: false }, { headers: { "Set-Cookie": clearSessionCookie() } });
};
