import { useState } from "react";

const empty = {
  item_name: "",
  supplier: "",
  total_cost: "",
  quantity_bought: "",
};

export default function NewBatchForm({ onCreate, submitting }) {
  const [form, setForm] = useState(empty);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    await onCreate({
      ...form,
      total_cost: parseFloat(form.total_cost),
      quantity_bought: parseInt(form.quantity_bought, 10),
    });
    setForm(empty);
  }

  const avgUnitCost =
    form.total_cost && form.quantity_bought
      ? (
          parseFloat(form.total_cost) / parseInt(form.quantity_bought, 10)
        ).toFixed(2)
      : null;

  return (
    <form className="form-card" onSubmit={handleSubmit}>
      <div className="section-head" style={{ marginBottom: 12 }}>
        <span className="section-title" style={{ fontSize: "1rem" }}>
          New Delivery Intake
        </span>
      </div>

      <div className="form-grid">
        <div className="field">
          <label className="field-label">Item name</label>
          <input
            required
            value={form.item_name}
            onChange={(e) => update("item_name", e.target.value)}
            placeholder="e.g. Portland Cement 50kg"
          />
        </div>
        <div className="field">
          <label className="field-label">Supplier</label>
          <input
            required
            value={form.supplier}
            onChange={(e) => update("supplier", e.target.value)}
            placeholder="e.g. Gaddafi Traders"
          />
        </div>
        <div className="field">
          <label className="field-label">Total batch cost (Rs.)</label>
          <input
            required
            type="number"
            step="0.01"
            min="0.01"
            value={form.total_cost}
            onChange={(e) => update("total_cost", e.target.value)}
            placeholder="e.g. 45000"
          />
        </div>
        <div className="field">
          <label className="field-label">Quantity bought</label>
          <input
            required
            type="number"
            min="1"
            value={form.quantity_bought}
            onChange={(e) => update("quantity_bought", e.target.value)}
          />
        </div>
      </div>

      {avgUnitCost && (
        <p className="eyebrow" style={{ marginBottom: 14 }}>
          Works out to ${avgUnitCost} / unit on average — selling price is set
          per sale, not here.
        </p>
      )}

      <button type="submit" className="btn btn-secondary" disabled={submitting}>
        {submitting ? "Logging…" : "Log Delivery"}
      </button>
    </form>
  );
}
