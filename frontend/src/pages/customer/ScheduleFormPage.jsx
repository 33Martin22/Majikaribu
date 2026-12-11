// Create or edit a recurring delivery: shop, products, frequency
// (weekly on chosen days, or monthly on a day), time slot and address.
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import PageHeader from '../../components/common/PageHeader';
import QuantityStepper from '../../components/common/QuantityStepper';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { addressService } from '../../services/addressService';
import { getErrorMessage } from '../../services/apiClient';
import { orderService } from '../../services/orderService';
import { scheduleService, upcomingRunDates } from '../../services/scheduleService';
import { shopService } from '../../services/shopService';
import { TIME_SLOTS, WEEKDAYS } from '../../utils/constants';
import { describeFrequency, formatKES, toLocalISODate } from '../../utils/formatters';

const today = () => toLocalISODate();
const EMPTY = { shop_id: '', address_id: '', frequency: 'weekly', weekdays: ['Mon'], day_of_month: 1, time_slot: TIME_SLOTS[0], items: [], start_date: today(), end_date: '' };

export default function ScheduleFormPage() {
  const { scheduleId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [form, setForm] = useState(null);
  const [products, setProducts] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const { data, loading, error, reload } = useAsync(async () => {
    const [shops, addresses] = await Promise.all([shopService.list(), addressService.list()]);
    let initial = { ...EMPTY, address_id: (addresses.find((a) => a.is_default) || addresses[0])?.id || '' };
    if (scheduleId) {
      const s = await scheduleService.get(scheduleId);
      initial = { ...s, shop_id: s.shop.id, address_id: s.address?.id || '', end_date: s.end_date || '', items: s.items.map(({ product_id, quantity, with_bottle }) => ({ product_id, quantity, with_bottle })) };
    } else if (state?.fromOrder) {
      // "Make this a regular delivery" from an order confirmation
      const o = await orderService.get(state.fromOrder);
      initial = { ...initial, shop_id: o.shop.id, address_id: o.address_id, items: o.items.map(({ product_id, quantity }) => ({ product_id, quantity, with_bottle: false })) };
    }
    return { shops, addresses, initial };
  }, [scheduleId]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    if (data && !form) setForm(data.initial);
  }, [data, form]);

  useEffect(() => {
    if (!form?.shop_id) return;
    shopService.products(form.shop_id).then(setProducts).catch(() => setProducts([]));
  }, [form?.shop_id]);

  if (loading || error || !form) return <AsyncState loading={loading || !form} error={error} onRetry={reload} />;
  const { shops, addresses } = data;

  const set = (changes) => { setForm((f) => ({ ...f, ...changes })); setErrors({}); };
  const toggleDay = (d) => set({ weekdays: form.weekdays.includes(d) ? form.weekdays.filter((x) => x !== d) : WEEKDAYS.filter((x) => x === d || form.weekdays.includes(x)) });
  const itemFor = (pid) => form.items.find((i) => i.product_id === pid);
  const setItem = (pid, changes) => {
    const exists = itemFor(pid);
    const items = exists ? form.items.map((i) => (i.product_id === pid ? { ...i, ...changes } : i)) : [...form.items, { product_id: pid, quantity: 1, with_bottle: false, ...changes }];
    set({ items: items.filter((i) => i.quantity > 0) });
  };
  const estimate = form.items.reduce((sum, i) => {
    const p = products.find((x) => x.id === i.product_id);
    return p ? sum + i.quantity * (p.water_price + (i.with_bottle ? p.bottle_price : 0)) : sum;
  }, 0);
  const upcoming = upcomingRunDates({ ...form, is_active: true }, 4);
  const chosenItems = form.items.map((i) => ({ ...i, product: products.find((p) => p.id === i.product_id) })).filter((i) => i.product);
  const shopName = data.shops.find((s) => s.id === Number(form.shop_id))?.name;

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.shop_id) next.shop_id = 'Choose a shop.';
    if (!form.address_id) next.address_id = 'Choose an address.';
    if (!form.items.length) next.items = 'Pick at least one product.';
    if (form.frequency === 'weekly' && !form.weekdays.length) next.weekdays = 'Pick at least one day.';
    if (form.end_date && form.end_date < form.start_date) next.end_date = 'End date must be after the start date.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await scheduleService.save({ ...form, id: scheduleId ? Number(scheduleId) : undefined });
      showToast(scheduleId ? 'Schedule updated' : 'Schedule created');
      navigate('/app/schedules');
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title={scheduleId ? 'Edit schedule' : 'New recurring delivery'} subtitle="Pick what you need and how often. You can pause it any time." />
      {addresses.length === 0 && <div className="alert alert-warning">You need a delivery address first. <Link to="/app/addresses">Add one</Link>.</div>}
      <form onSubmit={submit} noValidate className="row g-4">
        <div className="col-lg-8 d-grid gap-3">
          <section className="card p-3">
            <h2 className="h6 fw-bold">Shop and address</h2>
            <div className="row g-3">
              <div className="col-md-6">
                <label htmlFor="sch-shop" className="form-label">Shop</label>
                <select id="sch-shop" className={`form-select ${errors.shop_id ? 'is-invalid' : ''}`} value={form.shop_id} onChange={(e) => set({ shop_id: Number(e.target.value), items: [] })}>
                  <option value="">Choose a shop…</option>
                  {shops.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.estate})</option>)}
                </select>
                <div className="invalid-feedback">{errors.shop_id}</div>
              </div>
              <div className="col-md-6">
                <label htmlFor="sch-address" className="form-label">Deliver to</label>
                <select id="sch-address" className={`form-select ${errors.address_id ? 'is-invalid' : ''}`} value={form.address_id} onChange={(e) => set({ address_id: Number(e.target.value) })}>
                  <option value="">Choose…</option>
                  {addresses.map((a) => <option key={a.id} value={a.id}>{a.label} · {a.estate}</option>)}
                </select>
                <div className="invalid-feedback">{errors.address_id}</div>
              </div>
            </div>
          </section>

          <section className="card p-3">
            <h2 className="h6 fw-bold">Water</h2>
            {!form.shop_id ? <p className="text-secondary small mb-0">Choose a shop to see its sizes.</p> : (
              <div className="d-grid gap-2">
                {products.filter((p) => p.is_available || itemFor(p.id)).map((p) => {
                  const item = itemFor(p.id);
                  return (
                    <div key={p.id} className={`border rounded-3 p-2 d-flex flex-wrap align-items-center gap-3 ${item ? 'border-primary bg-aqua-soft' : ''}`}>
                      <div className="form-check mb-0 flex-grow-1">
                        <input className="form-check-input" type="checkbox" id={`sch-p-${p.id}`} checked={Boolean(item)} onChange={(e) => (e.target.checked ? setItem(p.id, {}) : setItem(p.id, { quantity: 0 }))} />
                        <label className="form-check-label" htmlFor={`sch-p-${p.id}`}><strong>{p.size_litres} L</strong> <span className="small text-secondary">refill {formatKES(p.water_price)}</span></label>
                      </div>
                      {item && (
                        <>
                          <div className="form-check form-switch mb-0 small">
                            <input className="form-check-input" type="checkbox" role="switch" id={`sch-b-${p.id}`} checked={item.with_bottle} onChange={(e) => setItem(p.id, { with_bottle: e.target.checked })} />
                            <label className="form-check-label" htmlFor={`sch-b-${p.id}`}>New bottle each time</label>
                          </div>
                          <QuantityStepper size="sm" value={item.quantity} onChange={(q) => setItem(p.id, { quantity: q })} />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {errors.items && <div className="text-danger small mt-2">{errors.items}</div>}
          </section>

          <section className="card p-3">
            <h2 className="h6 fw-bold">How often</h2>
            <div className="btn-group mb-3" role="group" aria-label="Frequency">
              <input type="radio" className="btn-check" id="freq-weekly" checked={form.frequency === 'weekly'} onChange={() => set({ frequency: 'weekly' })} />
              <label className="btn btn-outline-primary" htmlFor="freq-weekly">Weekly</label>
              <input type="radio" className="btn-check" id="freq-monthly" checked={form.frequency === 'monthly'} onChange={() => set({ frequency: 'monthly' })} />
              <label className="btn btn-outline-primary" htmlFor="freq-monthly">Monthly</label>
            </div>
            {form.frequency === 'weekly' ? (
              <>
                <span className="form-label d-block">On these days</span>
                <div className="d-flex flex-wrap gap-2">
                  {WEEKDAYS.map((d) => (
                    <button key={d} type="button" aria-pressed={form.weekdays.includes(d)} className={`btn btn-sm px-2 ${form.weekdays.includes(d) ? 'btn-primary' : 'btn-outline-secondary'}`} style={{ minWidth: 56 }} onClick={() => toggleDay(d)}>{d}</button>
                  ))}
                </div>
                {errors.weekdays && <div className="text-danger small mt-2">{errors.weekdays}</div>}
              </>
            ) : (
              <div style={{ maxWidth: 220 }}>
                <label htmlFor="sch-dom" className="form-label">Day of the month</label>
                <select id="sch-dom" className="form-select" value={form.day_of_month} onChange={(e) => set({ day_of_month: Number(e.target.value) })}>
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <div className="form-text">Days 1–28 so every month has it.</div>
              </div>
            )}
            <div className="row g-3 mt-1">
              <div className="col-md-4">
                <label htmlFor="sch-slot" className="form-label">Time slot</label>
                <select id="sch-slot" className="form-select" value={form.time_slot} onChange={(e) => set({ time_slot: e.target.value })}>
                  {TIME_SLOTS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="col-md-4">
                <label htmlFor="sch-start" className="form-label">Start date</label>
                <input id="sch-start" type="date" className="form-control" min={scheduleId ? undefined : today()} value={form.start_date} onChange={(e) => set({ start_date: e.target.value })} />
              </div>
              <div className="col-md-4">
                <label htmlFor="sch-end" className="form-label">End date (optional)</label>
                <input id="sch-end" type="date" className={`form-control ${errors.end_date ? 'is-invalid' : ''}`} min={form.start_date} value={form.end_date} onChange={(e) => set({ end_date: e.target.value })} />
                <div className="invalid-feedback">{errors.end_date}</div>
              </div>
            </div>
          </section>
        </div>
        <div className="col-lg-4">
          <div className="card p-3 position-sticky" style={{ top: 90 }}>
            <h2 className="h6 fw-bold">Summary</h2>
            <div className="schedule-summary small" aria-live="polite">
              <p className="mb-2">
                <i className="bi bi-arrow-repeat text-primary me-1" aria-hidden="true" />
                <strong>{form.frequency === 'weekly' && !form.weekdays.length ? 'Pick at least one day' : describeFrequency(form)}</strong>
                {' '}between {form.time_slot.replace('-', ' and ')}
              </p>
              {shopName && <p className="mb-2"><i className="bi bi-shop text-primary me-1" aria-hidden="true" />{shopName}</p>}
              {chosenItems.length > 0 ? (
                <ul className="list-unstyled mb-2">
                  {chosenItems.map((i) => (
                    <li key={i.product_id} className="d-flex justify-content-between">
                      <span>{i.quantity} × {i.product.size_litres} L{i.with_bottle ? ' + bottle' : ''}</span>
                      <span>{formatKES(i.quantity * (i.product.water_price + (i.with_bottle ? i.product.bottle_price : 0)))}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-secondary mb-2">No products picked yet.</p>}
              <p className="mb-3 pt-2 border-top">Each delivery: <strong>{formatKES(estimate)}</strong> + delivery fee</p>
              <p className="fw-semibold mb-1">Next deliveries</p>
              {upcoming.length ? (
                <ol className="schedule-dates list-unstyled mb-3">
                  {upcoming.map((d, i) => <li key={d} className={i === 0 ? 'is-first' : ''}>{new Date(`${d}T00:00`).toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short' })}{i === 0 && <span className="badge bg-aqua-soft text-primary ms-2">First</span>}</li>)}
                </ol>
              ) : <p className="text-secondary mb-3">No delivery dates in this range.</p>}
              <p className="text-secondary">Orders are created the evening before and paid on delivery with M-Pesa.</p>
            </div>
            <button type="submit" className="btn btn-primary w-100" disabled={saving || !addresses.length}>
              {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}{scheduleId ? 'Save changes' : 'Create schedule'}
            </button>
            <Link to="/app/schedules" className="btn btn-link w-100 mt-1">Cancel</Link>
          </div>
        </div>
      </form>
    </>
  );
}
