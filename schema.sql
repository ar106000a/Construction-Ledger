-- Yard Ledger schema — run this once against your Neon database
-- (Neon SQL Editor, or `psql "$DATABASE_URL" -f schema.sql`)
--
-- v2 changes:
--   * inventory_batches now stores a single total_cost for the whole
--     delivery instead of a fixed cost_price_per_unit / selling_price_per_unit.
--   * sales now carries its own sale_price_per_unit, since selling price
--     can vary sale-to-sale (margin is not fixed per batch anymore).

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$ BEGIN
  CREATE TYPE batch_status_enum AS ENUM ('active', 'sold_out');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS inventory_batches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  item_name VARCHAR(255) NOT NULL,
  supplier VARCHAR(255) NOT NULL,
  total_cost NUMERIC(12, 2) NOT NULL CHECK (total_cost > 0),
  quantity_bought INT NOT NULL CHECK (quantity_bought > 0),
  quantity_remaining INT NOT NULL CHECK (quantity_remaining >= 0),
  status batch_status_enum DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id UUID NOT NULL REFERENCES inventory_batches(id) ON DELETE RESTRICT,
  quantity_sold INT NOT NULL CHECK (quantity_sold > 0),
  sale_price_per_unit NUMERIC(12, 2) NOT NULL CHECK (sale_price_per_unit > 0),
  total_amount_received NUMERIC(12, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sales_batch_id ON sales(batch_id);
CREATE INDEX IF NOT EXISTS idx_sales_created_at ON sales(created_at);
CREATE INDEX IF NOT EXISTS idx_batches_status ON inventory_batches(status);

-- ---------------------------------------------------------------------
-- MIGRATING AN EXISTING v1 DATABASE (skip this if starting fresh):
--
--   ALTER TABLE inventory_batches ADD COLUMN total_cost NUMERIC(12,2);
--   UPDATE inventory_batches SET total_cost = quantity_bought * cost_price_per_unit;
--   ALTER TABLE inventory_batches ALTER COLUMN total_cost SET NOT NULL;
--   ALTER TABLE inventory_batches DROP COLUMN cost_price_per_unit;
--   ALTER TABLE inventory_batches DROP COLUMN selling_price_per_unit;
--
--   ALTER TABLE sales ADD COLUMN sale_price_per_unit NUMERIC(12,2);
--   UPDATE sales SET sale_price_per_unit = total_amount_received / quantity_sold;
--   ALTER TABLE sales ALTER COLUMN sale_price_per_unit SET NOT NULL;
-- ---------------------------------------------------------------------
