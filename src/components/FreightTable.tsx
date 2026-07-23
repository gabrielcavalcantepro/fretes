import type { FreightTableResponse } from "@shared/types";
import { freightColumnKey } from "@shared/types";
import "./FreightTable.css";

function formatPrice(value: number | null): string {
  if (value === null) return "indisponível";
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface FreightTableProps {
  data: FreightTableResponse;
}

export function FreightTable({ data }: FreightTableProps) {
  return (
    <div className="freight-table-wrapper card">
      <table className="freight-table">
        <thead>
          <tr>
            <th className="freight-table__state-col">Estado</th>
            {data.columns.map((col) => (
              <th key={freightColumnKey(col.carrier, col.service)}>
                <span className="freight-table__col-carrier">{col.carrier}</span>
                <span className="freight-table__col-service">{col.service}</span>
              </th>
            ))}
            <th>Média</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row) => {
            // Uma rota com `error` falhou ao ser consultada (rede/API) — é
            // diferente de uma transportadora que genuinamente não atende o
            // estado (essa aparece como "indisponível" célula a célula).
            // Mostramos isso como uma linha só, com o motivo, em vez de
            // preencher todas as células com "indisponível" silenciosamente.
            if (row.error) {
              return (
                <tr key={row.uf} className="freight-table__row--error">
                  <td className="freight-table__state-col">
                    {row.stateName} <span className="freight-table__uf">({row.uf})</span>
                  </td>
                  <td className="freight-table__error-cell" colSpan={data.columns.length + 1}>
                    Falha ao consultar esta rota: {row.error}
                  </td>
                </tr>
              );
            }

            return (
              <tr key={row.uf}>
                <td className="freight-table__state-col">
                  {row.stateName} <span className="freight-table__uf">({row.uf})</span>
                </td>
                {data.columns.map((col) => {
                  const key = freightColumnKey(col.carrier, col.service);
                  const price = row.prices[key] ?? null;
                  return (
                    <td
                      key={key}
                      className={
                        price === null ? "freight-table__cell freight-table__cell--unavailable" : "freight-table__cell"
                      }
                    >
                      {formatPrice(price)}
                    </td>
                  );
                })}
                <td className="freight-table__cell freight-table__cell--average">{formatPrice(row.average)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
