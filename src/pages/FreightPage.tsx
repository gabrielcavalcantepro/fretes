import { useEffect, useState } from "react";
import type { FreightTableResponse, Product } from "@shared/types";
import { api } from "../api/client";
import { Alert } from "../components/Alert";
import { FreightTable } from "../components/FreightTable";
import "./FreightPage.css";

function formatCepInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

function isValidCep(value: string): boolean {
  return /^\d{8}$/.test(value.replace(/\D/g, ""));
}

export function FreightPage() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [originCep, setOriginCep] = useState<string>("");
  const [cepError, setCepError] = useState<string | null>(null);
  const [table, setTable] = useState<FreightTableResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listProducts()
      .then(({ products }) => setProducts(products))
      .catch((err) => setError(err instanceof Error ? err.message : "Erro ao carregar produtos."));

    api
      .getConfig()
      .then(({ defaultOriginCep }) => setOriginCep(formatCepInput(defaultOriginCep)))
      .catch(() => {
        // Sem o padrão do servidor, o usuário ainda pode digitar um CEP manualmente.
      });
  }, []);

  async function loadTable(productId: string, cep: string, forceRefresh = false) {
    if (!productId) return;
    if (!isValidCep(cep)) {
      setCepError("CEP de origem inválido — informe os 8 dígitos.");
      return;
    }
    setCepError(null);
    setLoading(true);
    setError(null);
    try {
      const data = await api.getFreightTable(productId, cep.replace(/\D/g, ""), forceRefresh);
      setTable(data);
    } catch (err) {
      setTable(null);
      setError(err instanceof Error ? err.message : "Erro ao consultar frete.");
    } finally {
      setLoading(false);
    }
  }

  function handleSelect(productId: string) {
    setSelectedId(productId);
    setTable(null);
    loadTable(productId, originCep);
  }

  function handleCepBlur() {
    if (selectedId) {
      loadTable(selectedId, originCep);
    }
  }

  return (
    <div className="freight-page">
      <div className="freight-page__toolbar">
        <div className="field freight-page__select">
          <label htmlFor="product-select">Produto</label>
          <select
            id="product-select"
            value={selectedId}
            onChange={(e) => handleSelect(e.target.value)}
            disabled={products === null}
          >
            <option value="">
              {products === null ? "Carregando produtos..." : "Selecione um produto"}
            </option>
            {products?.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field freight-page__cep">
          <label htmlFor="origin-cep">CEP de origem</label>
          <input
            id="origin-cep"
            inputMode="numeric"
            value={originCep}
            onChange={(e) => setOriginCep(formatCepInput(e.target.value))}
            onBlur={handleCepBlur}
            placeholder="00000-000"
          />
        </div>

        {selectedId && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadTable(selectedId, originCep, true)}
            disabled={loading}
          >
            Atualizar cotações
          </button>
        )}
      </div>

      {cepError && <Alert kind="error" onDismiss={() => setCepError(null)}>{cepError}</Alert>}

      {products !== null && products.length === 0 && (
        <Alert kind="warning">
          Nenhum produto cadastrado ainda. Vá para a aba "Produtos" para cadastrar o primeiro.
        </Alert>
      )}

      {error && <Alert kind="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {table?.systemicError && <Alert kind="error">{table.systemicError}</Alert>}
      {table?.warning && <Alert kind="warning">{table.warning}</Alert>}

      {loading && <p className="freight-page__status">Consultando fretes para os 26 estados...</p>}

      {!loading && table && (
        <>
          <p className="freight-page__meta">
            {table.cached ? "Resultado em cache" : "Cotação recém-calculada"} — origem{" "}
            {formatCepInput(table.originCep)} — gerado em{" "}
            {new Date(table.generatedAt).toLocaleString("pt-BR")}
          </p>
          <FreightTable data={table} />
          <p className="freight-page__attribution">Valores baseados na Melhor Envio.</p>
        </>
      )}
    </div>
  );
}
