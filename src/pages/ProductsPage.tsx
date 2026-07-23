import { useEffect, useState } from "react";
import type { Product, ProductInput } from "@shared/types";
import { api } from "../api/client";
import { PACKAGE_FORMAT_LABELS } from "../constants";
import { Alert } from "../components/Alert";
import { ProductForm } from "../components/ProductForm";
import "./ProductsPage.css";

function formatNumber(n: number): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

export function ProductsPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function load() {
    try {
      const { products } = await api.listProducts();
      setProducts(products);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar produtos.");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(input: ProductInput) {
    if (editing && editing !== "new") {
      const { product } = await api.updateProduct(editing.id, input);
      setProducts((prev) => (prev ? prev.map((p) => (p.id === product.id ? product : p)) : prev));
    } else {
      const { product } = await api.createProduct(input);
      setProducts((prev) => (prev ? [...prev, product] : [product]));
    }
    setEditing(null);
  }

  async function handleDelete(product: Product) {
    if (!confirm(`Excluir o produto "${product.name}"? Essa ação não pode ser desfeita.`)) return;
    setDeletingId(product.id);
    try {
      await api.deleteProduct(product.id);
      setProducts((prev) => (prev ? prev.filter((p) => p.id !== product.id) : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir produto.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="products-page">
      <div className="products-page__toolbar">
        <h1 className="products-page__title">Produtos cadastrados</h1>
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
          + Novo produto
        </button>
      </div>

      {error && <Alert kind="error" onDismiss={() => setError(null)}>{error}</Alert>}

      <div className="card products-table-wrapper">
        <table className="products-table">
          <thead>
            <tr>
              <th>Nome</th>
              <th>Formato</th>
              <th>Peso (kg)</th>
              <th>Dimensões (cm)</th>
              <th>Valor declarado</th>
              <th aria-label="Ações" />
            </tr>
          </thead>
          <tbody>
            {products === null && (
              <tr>
                <td colSpan={6} className="products-table__empty">
                  Carregando...
                </td>
              </tr>
            )}
            {products !== null && products.length === 0 && (
              <tr>
                <td colSpan={6} className="products-table__empty">
                  Nenhum produto cadastrado ainda. Clique em "Novo produto" para começar.
                </td>
              </tr>
            )}
            {products?.map((product) => (
              <tr key={product.id}>
                <td>{product.name}</td>
                <td>{PACKAGE_FORMAT_LABELS[product.packageFormat]}</td>
                <td>{formatNumber(product.weightKg)}</td>
                <td>
                  {product.heightCm != null
                    ? `A${formatNumber(product.heightCm)} × L${formatNumber(product.widthCm)} × C${formatNumber(product.lengthCm)}`
                    : `L${formatNumber(product.widthCm)} × C${formatNumber(product.lengthCm)}`}
                </td>
                <td>
                  {product.declaredValue != null
                    ? `R$ ${formatNumber(product.declaredValue)}`
                    : "— (mínimo da API)"}
                </td>
                <td className="products-table__actions">
                  <button type="button" className="btn btn-secondary" onClick={() => setEditing(product)}>
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => handleDelete(product)}
                    disabled={deletingId === product.id}
                  >
                    Excluir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <ProductForm
          initial={editing === "new" ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}
