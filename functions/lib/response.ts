export function json(data: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...(init?.headers || {}),
    },
  });
}

export function errorJson(message: string, status = 400, extraHeaders?: HeadersInit): Response {
  return json({ error: message }, { status, headers: extraHeaders });
}
