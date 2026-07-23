import type { Env } from "./env";
import {
  DEFAULT_LOGIN_LOCKOUT_SECONDS,
  DEFAULT_LOGIN_MAX_ATTEMPTS,
  DEFAULT_SESSION_TTL_SECONDS,
  intEnv,
} from "./env";

const SESSION_COOKIE_NAME = "dashboard_session";

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return toHex(digest);
}

/** Comparação em tempo constante para evitar timing attacks na verificação de senha. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function verifyPassword(password: string, expectedHashHex: string): Promise<boolean> {
  const actualHashHex = await sha256Hex(password);
  return timingSafeEqual(actualHashHex, expectedHashHex.trim().toLowerCase());
}

/**
 * A chave de assinatura da sessão é derivada do próprio DASHBOARD_PASSWORD_HASH.
 * Isso evita introduzir uma variável de ambiente extra além das 4 listadas no
 * spec (seção 9): o hash da senha já é um segredo de alta entropia adequado
 * como material de chave HMAC.
 */
async function getSessionKey(env: Env): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`session:${env.DASHBOARD_PASSWORD_HASH}`),
  );
  return crypto.subtle.importKey("raw", keyMaterial, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

function sessionTtlSeconds(env: Env): number {
  return intEnv(env.SESSION_TTL_SECONDS, DEFAULT_SESSION_TTL_SECONDS);
}

export async function createSessionCookie(env: Env): Promise<string> {
  const ttl = sessionTtlSeconds(env);
  const expiresAt = Math.floor(Date.now() / 1000) + ttl;
  const key = await getSessionKey(env);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(String(expiresAt)));
  const value = `${expiresAt}.${toHex(signature)}`;
  const secureAttr = "Secure; ";
  return `${SESSION_COOKIE_NAME}=${value}; HttpOnly; ${secureAttr}SameSite=Lax; Path=/; Max-Age=${ttl}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    result[name] = value;
  }
  return result;
}

export async function isSessionValid(request: Request, env: Env): Promise<boolean> {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const raw = cookies[SESSION_COOKIE_NAME];
  if (!raw) return false;

  const dotIndex = raw.indexOf(".");
  if (dotIndex === -1) return false;
  const expiresAtStr = raw.slice(0, dotIndex);
  const signatureHex = raw.slice(dotIndex + 1);

  const expiresAt = parseInt(expiresAtStr, 10);
  if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) return false;
  if (!/^[0-9a-f]+$/i.test(signatureHex) || signatureHex.length % 2 !== 0) return false;

  const key = await getSessionKey(env);
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    fromHex(signatureHex),
    new TextEncoder().encode(expiresAtStr),
  );
  return valid;
}

// --- Rate limiting de tentativas de login ---

export interface LoginAttemptResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

function rateLimitKey(ip: string): string {
  return `login-attempts:${ip}`;
}

export async function checkLoginRateLimit(env: Env, ip: string): Promise<LoginAttemptResult> {
  const maxAttempts = intEnv(env.LOGIN_MAX_ATTEMPTS, DEFAULT_LOGIN_MAX_ATTEMPTS);
  const raw = await env.DASHBOARD_KV.get(rateLimitKey(ip));
  const count = raw ? parseInt(raw, 10) : 0;
  if (count >= maxAttempts) {
    const lockoutSeconds = intEnv(env.LOGIN_LOCKOUT_SECONDS, DEFAULT_LOGIN_LOCKOUT_SECONDS);
    return { allowed: false, retryAfterSeconds: lockoutSeconds };
  }
  return { allowed: true };
}

export async function recordFailedLoginAttempt(env: Env, ip: string): Promise<void> {
  const lockoutSeconds = intEnv(env.LOGIN_LOCKOUT_SECONDS, DEFAULT_LOGIN_LOCKOUT_SECONDS);
  const raw = await env.DASHBOARD_KV.get(rateLimitKey(ip));
  const count = raw ? parseInt(raw, 10) : 0;
  await env.DASHBOARD_KV.put(rateLimitKey(ip), String(count + 1), {
    expirationTtl: lockoutSeconds,
  });
}

export async function resetLoginAttempts(env: Env, ip: string): Promise<void> {
  await env.DASHBOARD_KV.delete(rateLimitKey(ip));
}

export function getClientIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP") || "unknown";
}
