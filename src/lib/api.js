// Thin wrapper around fetch for the /api serverless functions.
// All requests go to the same origin, since the whole app is one deployment.

async function request(path, options = {}) {
  const res = await fetch(`/api/${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || `Request to /api/${path} failed`);
  }

  return data;
}

function buildQuery(params = {}) {
  const usable = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== null && v !== "",
  );
  if (!usable.length) return "";
  const qs = new URLSearchParams(usable.map(([k, v]) => [k, String(v)]));
  return `?${qs.toString()}`;
}

export const api = {
  login: (password) =>
    request("login", { method: "POST", body: JSON.stringify({ password }) }),

  getBatches: () => request("stock", { method: "GET" }),

  createBatch: (batch) =>
    request("stock", { method: "POST", body: JSON.stringify(batch) }),

  // sale = { batch_id, quantity_sold, sale_price_per_unit }
  recordSale: (sale) =>
    request("sales", { method: "POST", body: JSON.stringify(sale) }),

  getAnalytics: () => request("sales", { method: "GET" }),

  // filters = { batch_id, from, to, page, limit }
  getSalesLog: (filters = {}) =>
    request(`sales-log${buildQuery(filters)}`, { method: "GET" }),

  // fetches every matching row (ignores pagination) for CSV export
  getSalesLogAll: (filters = {}) =>
    request(`sales-log${buildQuery({ ...filters, all: "true" })}`, {
      method: "GET",
    }),
};
