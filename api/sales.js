import { neon, Pool } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);

// GET  /api/sales -> profit margin analytics for closed (sold_out) batches
// POST /api/sales -> record a sale against a batch, atomically
//
// v2: the sale price is chosen at the point of sale (sale_price_per_unit),
// not read from a fixed value on the batch, since margin can vary sale to
// sale. Net profit per closed batch is simply total revenue collected
// across all its sales minus the batch's total_cost.
export default async function handler(req, res) {
  if (req.method === "GET") {
    try {
      const rows = await sql`
        SELECT
          b.id,
          b.item_name,
          b.supplier,
          b.total_cost AS absolute_cost,
          COALESCE(SUM(s.total_amount_received), 0) AS total_revenue,
          (COALESCE(SUM(s.total_amount_received), 0) - b.total_cost) AS net_profit
        FROM inventory_batches b
        LEFT JOIN sales s ON b.id = s.batch_id
        WHERE b.status = 'sold_out'
        GROUP BY b.id
        ORDER BY b.created_at DESC
      `;
      return res.status(200).json({ rows });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === "POST") {
    const { batch_id, quantity_sold, sale_price_per_unit } = req.body || {};

    if (!batch_id || !quantity_sold || quantity_sold <= 0) {
      return res
        .status(400)
        .json({ error: "batch_id and a positive quantity_sold are required." });
    }
    if (!sale_price_per_unit || sale_price_per_unit <= 0) {
      return res
        .status(400)
        .json({ error: "A positive sale_price_per_unit is required." });
    }

    // Row-level locking (SELECT ... FOR UPDATE) with conditional branching needs a
    // real session-bound connection, so this handler uses the WebSocket Pool rather
    // than the stateless HTTP `sql` tagged-template driver used elsewhere.
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const { rows: batchRows } = await client.query(
        `SELECT quantity_remaining
         FROM inventory_batches
         WHERE id = $1
         FOR UPDATE`,
        [batch_id],
      );

      const batch = batchRows[0];
      if (!batch) {
        throw new Error("Target batch does not exist.");
      }
      if (batch.quantity_remaining < quantity_sold) {
        throw new Error("Insufficient inventory to complete this sale.");
      }

      const newRemaining = batch.quantity_remaining - quantity_sold;
      const status = newRemaining === 0 ? "sold_out" : "active";
      const totalAmount = quantity_sold * sale_price_per_unit;

      await client.query(
        `UPDATE inventory_batches
         SET quantity_remaining = $1, status = $2
         WHERE id = $3`,
        [newRemaining, status, batch_id],
      );

      const { rows: saleRows } = await client.query(
        `INSERT INTO sales (batch_id, quantity_sold, sale_price_per_unit, total_amount_received)
         VALUES ($1, $2, $3, $4)
         RETURNING id, batch_id, quantity_sold, sale_price_per_unit, total_amount_received, created_at`,
        [batch_id, quantity_sold, sale_price_per_unit, totalAmount],
      );

      await client.query("COMMIT");

      return res.status(200).json({
        success: true,
        remaining: newRemaining,
        status,
        sale: saleRows[0],
      });
    } catch (error) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: error.message });
    } finally {
      client.release();
      await pool.end();
    }
  }

  return res.status(405).json({ error: "Method Not Allowed" });
}
