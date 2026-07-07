import { Pool } from "@neondatabase/serverless";

// GET /api/sales-log
//
// Query params (all optional):
//   batch_id  - filter to one batch
//   from      - ISO date/timestamp, inclusive lower bound on sale time
//   to        - ISO date/timestamp, inclusive upper bound on sale time
//   page      - 1-indexed page number (default 1)
//   limit     - rows per page (default 20, max 200)
//   all       - if "true", ignores page/limit and returns every matching
//               row (used by the CSV export, capped at 5000 rows)
//
// Returns: { rows, total, page, limit }
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const { batch_id, from, to, page = "1", limit = "20", all } = req.query || {};

  const pageNum = Math.max(parseInt(page, 10) || 1, 1);
  const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 200);
  const offset = (pageNum - 1) * limitNum;

  const conditions = [];
  const params = [];

  if (batch_id) {
    params.push(batch_id);
    conditions.push(`s.batch_id = $${params.length}`);
  }
  if (from) {
    params.push(from);
    conditions.push(`s.created_at >= $${params.length}`);
  }
  if (to) {
    params.push(to);
    conditions.push(`s.created_at <= $${params.length}`);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    const countResult = await client.query(
      `SELECT COUNT(*)::int AS count FROM sales s ${whereClause}`,
      params,
    );
    const total = countResult.rows[0].count;

    const effectiveLimit = all === "true" ? 5000 : limitNum;
    const effectiveOffset = all === "true" ? 0 : offset;

    const dataParams = [...params, effectiveLimit, effectiveOffset];
    const rowsResult = await client.query(
      `SELECT s.id, s.batch_id, b.item_name, b.supplier, s.quantity_sold,
              s.sale_price_per_unit, s.total_amount_received, s.created_at
       FROM sales s
       JOIN inventory_batches b ON b.id = s.batch_id
       ${whereClause}
       ORDER BY s.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams,
    );

    return res.status(200).json({
      rows: rowsResult.rows,
      total,
      page: pageNum,
      limit: limitNum,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  } finally {
    client.release();
    await pool.end();
  }
}
