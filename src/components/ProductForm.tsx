import { useState } from "react";
import type { FormEvent } from "react";
import type { PackageFormat, Product, ProductInput } from "@shared/types";
import { PACKAGE_FORMAT_LABELS } from "../constants";
import { Alert } from "./Alert";
import "./ProductForm.css";

interface ProductFormProps {
  initial?: Product;
  onCancel: () => void;
  onSubmit: (input: ProductInput) => Promise<void>;
}

interface FormState {
  name: string;
  weightKg: string;
  packageFormat: PackageFormat;
  heightCm: string;
  widthCm: string;
  lengthCm: string;
  declaredValue: string;
}

function toFormState(product?: Product): FormState {
  return {
    name: product?.name ?? "",
    weightKg: product ? String(product.weightKg) : "",
    packageFormat: product?.packageFormat ?? "box",
    heightCm: product?.heightCm != null ? String(product.heightCm) : "",
    widthCm: product ? String(product.widthCm) : "",
    lengthCm: product ? String(product.lengthCm) : "",
    declaredValue: product?.declaredValue != null ? String(product.declaredValue) : "",
  };
}

export function ProductForm({ initial, onCancel, onSubmit }: ProductFormProps) {
  const [form, setForm] = useState<FormState>(toFormState(initial));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isEnvelope = form.packageFormat === "envelope";

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function parsePositive(value: string): number | null {
    const n = Number(value.replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const weightKg = parsePositive(form.weightKg);
    const widthCm = parsePositive(form.widthCm);
    const lengthCm = parsePositive(form.lengthCm);
    const name = form.name.trim();

    if (!name) return setError("Informe o nome do produto.");
    if (!weightKg) return setError("Peso deve ser um número maior que zero.");
    if (!widthCm) return setError("Largura deve ser um número maior que zero.");
    if (!lengthCm) return setError("Comprimento deve ser um número maior que zero.");

    let heightCm: number | null = null;
    if (!isEnvelope) {
      heightCm = parsePositive(form.heightCm);
      if (!heightCm) return setError("Altura deve ser um número maior que zero.");
    }

    let declaredValue: number | null = null;
    if (form.declaredValue.trim()) {
      const parsed = Number(form.declaredValue.replace(",", "."));
      if (!Number.isFinite(parsed) || parsed < 0) {
        return setError("Valor declarado deve ser um número maior ou igual a zero.");
      }
      declaredValue = parsed;
    }

    setSaving(true);
    try {
      await onSubmit({
        name,
        weightKg,
        packageFormat: form.packageFormat,
        heightCm,
        widthCm,
        lengthCm,
        declaredValue,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar produto.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="product-form-overlay" role="dialog" aria-modal="true">
      <form className="product-form card" onSubmit={handleSubmit}>
        <h2 className="product-form__title">{initial ? "Editar produto" : "Novo produto"}</h2>

        {error && <Alert kind="error">{error}</Alert>}

        <div className="field">
          <label htmlFor="name">Nome do produto *</label>
          <input id="name" value={form.name} onChange={(e) => update("name", e.target.value)} required />
        </div>

        <div className="field">
          <label htmlFor="packageFormat">Formato da embalagem *</label>
          <select
            id="packageFormat"
            value={form.packageFormat}
            onChange={(e) => update("packageFormat", e.target.value as PackageFormat)}
          >
            {(Object.keys(PACKAGE_FORMAT_LABELS) as PackageFormat[]).map((format) => (
              <option key={format} value={format}>
                {PACKAGE_FORMAT_LABELS[format]}
              </option>
            ))}
          </select>
        </div>

        <div className="product-form__grid">
          <div className="field">
            <label htmlFor="weightKg">Peso (kg) *</label>
            <input
              id="weightKg"
              inputMode="decimal"
              value={form.weightKg}
              onChange={(e) => update("weightKg", e.target.value)}
              required
            />
          </div>
          {!isEnvelope && (
            <div className="field">
              <label htmlFor="heightCm">Altura (cm) *</label>
              <input
                id="heightCm"
                inputMode="decimal"
                value={form.heightCm}
                onChange={(e) => update("heightCm", e.target.value)}
                required
              />
            </div>
          )}
          <div className="field">
            <label htmlFor="widthCm">Largura (cm) *</label>
            <input
              id="widthCm"
              inputMode="decimal"
              value={form.widthCm}
              onChange={(e) => update("widthCm", e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="lengthCm">Comprimento (cm) *</label>
            <input
              id="lengthCm"
              inputMode="decimal"
              value={form.lengthCm}
              onChange={(e) => update("lengthCm", e.target.value)}
              required
            />
          </div>
        </div>
        {isEnvelope && (
          <p className="product-form__hint">
            Envelope é uma medida 2D — altura não se aplica ao cálculo de frete.
          </p>
        )}

        <div className="field">
          <label htmlFor="declaredValue">Valor declarado em R$ (opcional)</label>
          <input
            id="declaredValue"
            inputMode="decimal"
            value={form.declaredValue}
            onChange={(e) => update("declaredValue", e.target.value)}
            placeholder="Se vazio, usa o mínimo aceito pela API"
          />
        </div>

        <div className="product-form__actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}
