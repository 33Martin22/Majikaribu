// Products = the sizes a shop sells, each with a separate water (refill)
// price and bottle price, availability and new-bottle stock.
import { useState } from 'react';
import AsyncState from '../../components/common/AsyncState';
import ConfirmModal from '../../components/common/ConfirmModal';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { getErrorMessage } from '../../services/apiClient';
import { shopService } from '../../services/shopService';
import { WATER_SIZES } from '../../utils/constants';
import { formatKES } from '../../utils/formatters';

const EMPTY = { size_litres: '', water_price: '', bottle_price: '', bottles_in_stock: 0, is_available: true, description: '' };

function ProductForm({ initial, onSubmit, onCancel, busy }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState({});
  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); };

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (!form.size_litres) next.size_litres = 'Choose a size.';
    if (!(Number(form.water_price) > 0)) next.water_price = 'Enter a price above 0.';
    if (!(Number(form.bottle_price) > 0)) next.bottle_price = 'Enter a price above 0.';
    if (Number(form.bottles_in_stock) < 0) next.bottles_in_stock = 'Stock can’t be negative.';
    setErrors(next);
    if (Object.keys(next).length) return;
    onSubmit(form);
  };

  const num = (name, label, help) => (
    <div className="col-sm-6">
      <label htmlFor={`pr-${name}`} className="form-label">{label}</label>
      <div className="input-group has-validation">
        {name !== 'bottles_in_stock' && <span className="input-group-text">Ksh</span>}
        <input id={`pr-${name}`} type="number" min="0" className={`form-control ${errors[name] ? 'is-invalid' : ''}`} value={form[name]} onChange={(e) => set(name, e.target.value)} />
        <div className="invalid-feedback">{errors[name]}</div>
      </div>
      {help && <div className="form-text">{help}</div>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate>
      <div className="row g-3">
        <div className="col-sm-6">
          <label htmlFor="pr-size" className="form-label">Size</label>
          <select id="pr-size" className={`form-select ${errors.size_litres ? 'is-invalid' : ''}`} value={form.size_litres} onChange={(e) => set('size_litres', Number(e.target.value))}>
            <option value="">Choose…</option>
            {WATER_SIZES.map((s) => <option key={s} value={s}>{s} litres</option>)}
          </select>
          <div className="invalid-feedback">{errors.size_litres}</div>
        </div>
        {num('bottles_in_stock', 'New bottles in stock', 'For customers without an empty.')}
        {num('water_price', 'Refill price (water only)')}
        {num('bottle_price', 'Bottle price', 'Added only when the customer needs a bottle.')}
        <div className="col-12">
          <label htmlFor="pr-desc" className="form-label">Description (optional)</label>
          <textarea id="pr-desc" rows="2" className="form-control" value={form.description} onChange={(e) => set('description', e.target.value)} />
        </div>
        <div className="col-12">
          <div className="form-check form-switch">
            <input id="pr-avail" className="form-check-input" type="checkbox" role="switch" checked={form.is_available} onChange={(e) => set('is_available', e.target.checked)} />
            <label htmlFor="pr-avail" className="form-check-label">Available to order</label>
          </div>
        </div>
      </div>
      <div className="d-flex justify-content-end gap-2 mt-4">
        <button type="button" className="btn btn-light" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}Save product</button>
      </div>
    </form>
  );
}

export default function ShopProductsPage() {
  const { showToast } = useToast();
  const { data: products, setData, loading, error, reload } = useAsync(() => shopService.myProducts(), [], { initialData: [] });
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async (form) => {
    setBusy(true);
    try {
      await shopService.saveProduct(form);
      showToast(form.id ? 'Product updated' : 'Product added');
      setEditing(null);
      reload({ silent: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (p) => {
    setData(products.map((x) => (x.id === p.id ? { ...x, is_available: !p.is_available } : x)));
    try {
      await shopService.saveProduct({ ...p, is_available: !p.is_available });
      showToast(`${p.size_litres} L is now ${p.is_available ? 'unavailable' : 'available'}`);
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
      reload({ silent: true });
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await shopService.deleteProduct(deleting.id);
      showToast('Product deleted');
      setDeleting(null);
      reload({ silent: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Products and prices" subtitle="Customers pay the refill price, plus the bottle price only if they need a bottle."
        actions={<button type="button" className="btn btn-primary" onClick={() => setEditing({})}><i className="bi bi-plus-lg me-1" />Add size</button>} />
      <AsyncState loading={loading} error={error} onRetry={reload} />
      {!loading && !error && (products.length === 0 ? (
        <EmptyState icon="droplet" title="No products yet" text="Add the sizes you sell, e.g. 20 L refills." action={<button type="button" className="btn btn-primary" onClick={() => setEditing({})}>Add size</button>} />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light small">
                <tr><th>Size</th><th className="text-end">Refill price</th><th className="text-end">Bottle price</th><th className="text-end">Water + bottle</th><th className="text-center">Bottles in stock</th><th>Available</th><th className="text-end">Actions</th></tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className={p.is_available ? '' : 'table-light text-secondary'}>
                    <td className="fw-semibold">{p.size_litres} L</td>
                    <td className="text-end">{formatKES(p.water_price)}</td>
                    <td className="text-end">{formatKES(p.bottle_price)}</td>
                    <td className="text-end">{formatKES(p.water_price + p.bottle_price)}</td>
                    <td className="text-center">{p.bottles_in_stock < 5 ? <span className="badge bg-warning text-dark">{p.bottles_in_stock}</span> : p.bottles_in_stock}</td>
                    <td>
                      <div className="form-check form-switch mb-0">
                        <input className="form-check-input" type="checkbox" role="switch" id={`avail-${p.id}`} checked={p.is_available} onChange={() => toggle(p)} />
                        <label className="form-check-label small" htmlFor={`avail-${p.id}`}>{p.is_available ? 'Yes' : 'No'}</label>
                      </div>
                    </td>
                    <td className="text-end text-nowrap">
                      <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => setEditing(p)} aria-label={`Edit ${p.size_litres} L`}><i className="bi bi-pencil" /></button>
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setDeleting(p)} aria-label={`Delete ${p.size_litres} L`}><i className="bi bi-trash" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      <Modal show={Boolean(editing)} title={editing?.id ? `Edit ${editing.size_litres} L` : 'Add a size'} onClose={() => setEditing(null)}>
        {editing && <ProductForm initial={editing} onSubmit={save} onCancel={() => setEditing(null)} busy={busy} />}
      </Modal>
      <ConfirmModal show={Boolean(deleting)} title={`Delete ${deleting?.size_litres} L?`} message="Customers won’t see this size any more. Past orders keep their prices." confirmLabel="Delete" variant="danger" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)} />
    </>
  );
}
