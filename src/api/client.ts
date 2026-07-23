import type { FreightTableResponse, Product, ProductInput } from "@shared/types";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Notifica a aplicação quando uma sessão expira/é invalidada em qualquer
// chamada autenticada, para que a UI volte para a tela de login em vez de
// deixar o usuário preso numa aba com um erro genérico.
type UnauthorizedListener = () => void;
let unauthorizedListener: UnauthorizedListener | null = null;
export function onUnauthorized(listener: UnauthorizedListener): void {
  unauthorizedListener = listener;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });

  if (!response.ok) {
    let message = `Erro ${response.status}`;
    try {
      const body = await response.json();
      if (body?.error) message = body.error;
    } catch {
      // ignore body parse failure, use default message
    }
    if (response.status === 401 && path !== "/api/auth/login") {
      unauthorizedListener?.();
    }
    throw new ApiError(message, response.status);
  }

  return response.json() as Promise<T>;
}

export const api = {
  login: (password: string) =>
    request<{ authenticated: boolean }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),

  logout: () => request<{ authenticated: boolean }>("/api/auth/logout", { method: "POST" }),

  me: () => request<{ authenticated: boolean }>("/api/auth/me"),

  listProducts: () => request<{ products: Product[] }>("/api/products"),

  createProduct: (input: ProductInput) =>
    request<{ product: Product }>("/api/products", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  updateProduct: (id: string, input: ProductInput) =>
    request<{ product: Product }>(`/api/products/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),

  deleteProduct: (id: string) =>
    request<{ deleted: boolean }>(`/api/products/${id}`, { method: "DELETE" }),

  getFreightTable: (productId: string, originCep: string, forceRefresh = false) => {
    const params = new URLSearchParams({ originCep });
    if (forceRefresh) params.set("refresh", "1");
    return request<FreightTableResponse>(`/api/freight/${productId}?${params.toString()}`);
  },

  getConfig: () => request<{ defaultOriginCep: string }>("/api/config"),
};
