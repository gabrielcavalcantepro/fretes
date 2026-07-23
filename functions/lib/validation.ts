import type { PackageFormat, ProductInput } from "../../shared/types";

export type ValidationResult =
  | { ok: true; value: ProductInput }
  | { ok: false; error: string };

const VALID_PACKAGE_FORMATS: PackageFormat[] = ["box", "envelope", "roll"];

function isPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function validateProductInput(body: unknown): ValidationResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Corpo da requisição inválido." };
  }
  const b = body as Record<string, unknown>;

  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name) {
    return { ok: false, error: "Nome do produto é obrigatório." };
  }

  const packageFormat: PackageFormat = VALID_PACKAGE_FORMATS.includes(b.packageFormat as PackageFormat)
    ? (b.packageFormat as PackageFormat)
    : "box";

  if (!isPositiveNumber(b.weightKg)) {
    return { ok: false, error: "Peso (kg) é obrigatório e deve ser maior que zero." };
  }

  // Envelope é uma medida 2D: altura não se aplica ao cálculo de frete.
  let heightCm: number | null = null;
  if (packageFormat !== "envelope") {
    if (!isPositiveNumber(b.heightCm)) {
      return { ok: false, error: "Altura (cm) é obrigatória e deve ser maior que zero." };
    }
    heightCm = b.heightCm;
  }

  if (!isPositiveNumber(b.widthCm)) {
    return { ok: false, error: "Largura (cm) é obrigatória e deve ser maior que zero." };
  }
  if (!isPositiveNumber(b.lengthCm)) {
    return { ok: false, error: "Comprimento (cm) é obrigatório e deve ser maior que zero." };
  }

  let declaredValue: number | null = null;
  if (b.declaredValue !== undefined && b.declaredValue !== null && b.declaredValue !== ("" as unknown)) {
    if (typeof b.declaredValue !== "number" || !Number.isFinite(b.declaredValue) || b.declaredValue < 0) {
      return { ok: false, error: "Valor declarado deve ser um número maior ou igual a zero." };
    }
    declaredValue = b.declaredValue;
  }

  return {
    ok: true,
    value: {
      name,
      weightKg: b.weightKg,
      packageFormat,
      heightCm,
      widthCm: b.widthCm,
      lengthCm: b.lengthCm,
      declaredValue,
    },
  };
}
