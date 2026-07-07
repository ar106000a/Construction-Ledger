import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);

// GET  /api/stock  -> list all batches (active + sold out), newest first
// POST /api/stock  -> log a new delivery / inventory batch
//
// v2: batches are entered as a single total_cost for the whole delivery
// (not a per-unit cost), and there is no fixed selling price on the batch —
// each sale sets its own price. avg_cost_per_unit is derived for display only.
export default async function handler(req, res) {
  if (req.method === "GET") {
    try {
      const batches = await sql`
        SELECT id, item_name, supplier, total_cost,
               ROUND(total_cost / quantity_bought, 2) AS avg_cost_per_unit,
               quantity_bought, quantity_remaining, status, created_at
        FROM inventory_batches
        ORDER BY created_at DESC
      `;
      return res.status(200).json({ batches });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === "POST") {
    const { item_name, supplier, total_cost, quantity_bought } = req.body || {};

    if (!item_name || !supplier || !total_cost || !quantity_bought) {
      return res.status(400).json({ error: "All batch fields are required." });
    }
    if (total_cost <= 0 || quantity_bought <= 0) {
      return res
        .status(400)
        .json({ error: "Total cost and quantity must be greater than zero." });
    }

    try {
      const [batch] = await sql`
        INSERT INTO inventory_batches
          (item_name, supplier, total_cost, quantity_bought, quantity_remaining, status)
        VALUES
          (${item_name}, ${supplier}, ${total_cost}, ${quantity_bought}, ${quantity_bought}, 'active')
        RETURNING id, item_name, supplier, total_cost,
                  ROUND(total_cost / quantity_bought, 2) AS avg_cost_per_unit,
                  quantity_bought, quantity_remaining, status, created_at
      `;
      return res.status(201).json({ batch });
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: "Method Not Allowed" });
}
