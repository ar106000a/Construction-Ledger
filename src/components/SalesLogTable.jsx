import { useEffect, useState } from "react";
import { api } from "../lib/api.js";

function exportSalesToCSV(rows) {
  const headers =
    "Date,Item Name,Supplier,Quantity Sold,Sale Price Per Unit,Total Received\n";
  const body = rows
    .map((r) => {
      const date = new Date(r.created_at).toISOString();
      return `"${date}","${r.item_name}","${r.supplier}",${r.quantity_sold},${r.sale_price_per_unit},${r.total_amount_received}`;
    })
    .join("\n");

  const blob = new Blob([headers + body], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute(
    "download",
    `sales_log_${new Date().toISOString().split("T")[0]}.csv`,
  );
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const PAGE_SIZE = 15;

export default function SalesLogTable({ batches }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [batchId, setBatchId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  const filters = {
    batch_id: batchId || undefined,
    from: from ? new Date(from).toISOString() : undefined,
    to: to
      ? new Date(new Date(to).setHours(23, 59, 59, 999)).toISOString()
      : undefined,
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    api
      .getSalesLog({ ...filters, page, limit: PAGE_SIZE })
      .then((data) => {
        if (cancelled) return;
        setRows(data.rows);
        setTotal(data.total);
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId, from, to, page]);

  function resetToFirstPage(setter) {
    return (value) => {
      setter(value);
      setPage(1);
    };
  }

  async function handleExport() {
    setExporting(true);
    try {
      const data = await api.getSalesLogAll(filters);
      exportSalesToCSV(data.rows);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  }

  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
  const money = (n) => `${Number(n).toFixed(2)} Rs`;

  return (
    <div>
      <div className="section-head">
        <span className="section-title">Sales Log</span>
        <button
          className="btn btn-secondary"
          disabled={!rows.length || exporting}
          onClick={handleExport}
        >
          {exporting ? "Preparing…" : "Export CSV"}
        </button>
      </div>

      <div className="filter-bar">
        <div className="field">
          <label className="field-label">Batch</label>
          <select
            value={batchId}
            onChange={(e) => resetToFirstPage(setBatchId)(e.target.value)}
          >
            <option value="">All batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.item_name} — {b.supplier}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label">From</label>
          <input
            type="date"
            value={from}
            onChange={(e) => resetToFirstPage(setFrom)(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label">To</label>
          <input
            type="date"
            value={to}
            onChange={(e) => resetToFirstPage(setTo)(e.target.value)}
          />
        </div>
        {(batchId || from || to) && (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ alignSelf: "flex-end" }}
            onClick={() => {
              setBatchId("");
              setFrom("");
              setTo("");
              setPage(1);
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="table-wrap">
        {loading ? (
          <div className="empty-state">
            <span className="eyebrow">Loading sales…</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="empty-state">
            <span className="eyebrow">No sales match these filters</span>
            Try widening the date range or clearing the batch filter.
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Item</th>
                <th>Supplier</th>
                <th>Qty Sold</th>
                <th>Price / Unit</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{new Date(r.created_at).toLocaleString()}</td>
                  <td>{r.item_name}</td>
                  <td>{r.supplier}</td>
                  <td>{r.quantity_sold}</td>
                  <td>{money(r.sale_price_per_unit)}</td>
                  <td>{money(r.total_amount_received)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {total > 0 && (
        <div className="pagination-bar">
          <span className="eyebrow">
            {total} sale{total === 1 ? "" : "s"} · page {page} of {totalPages}
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="btn btn-secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
            >
              ← Prev
            </button>
            <button
              className="btn btn-secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
