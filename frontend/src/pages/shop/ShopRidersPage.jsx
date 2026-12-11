// The shop's riders. Riders don't sign up themselves: the shop owner adds
// them, and in the real app the rider gets an SMS to set a password.
import { useState } from 'react';
import AsyncState from '../../components/common/AsyncState';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { getErrorMessage } from '../../services/apiClient';
import { USE_MOCK } from '../../services/config';
import { SANDBOX_PASSWORD } from '../../services/mock/seed';
import { shopService } from '../../services/shopService';
import { formatPhone, initials } from '../../utils/formatters';
import { validateEmail, validatePhone, validateRequired } from '../../utils/validators';

const EMPTY = { first_name: '', last_name: '', phone: '', email: '', vehicle: 'Motorbike' };

function RiderForm({ onSubmit, onCancel, busy }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); };
  const submit = (e) => {
    e.preventDefault();
    const next = { first_name: validateRequired(form.first_name, 'First name'), last_name: validateRequired(form.last_name, 'Last name'), phone: validatePhone(form.phone), email: validateEmail(form.email), vehicle: validateRequired(form.vehicle, 'Vehicle') };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    onSubmit(form);
  };
  const input = (name, label, type = 'text', col = 'col-sm-6') => (
    <div className={col}>
      <label htmlFor={`rd-${name}`} className="form-label">{label}</label>
      <input id={`rd-${name}`} type={type} className={`form-control ${errors[name] ? 'is-invalid' : ''}`} value={form[name]} onChange={(e) => set(name, e.target.value)} />
      <div className="invalid-feedback">{errors[name]}</div>
    </div>
  );
  return (
    <form onSubmit={submit} noValidate>
      <div className="row g-3">
        {input('first_name', 'First name')}
        {input('last_name', 'Last name')}
        {input('phone', 'Phone', 'tel')}
        {input('email', 'Email (for login)', 'email')}
        {input('vehicle', 'Vehicle', 'text', 'col-12')}
      </div>
      <p className="small text-secondary mt-3 mb-0">
        {USE_MOCK ? `The rider signs in with this email and the starting password ${SANDBOX_PASSWORD}.` : 'The rider receives a link to set their password.'}
      </p>
      <div className="d-flex justify-content-end gap-2 mt-4">
        <button type="button" className="btn btn-light" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}Add rider</button>
      </div>
    </form>
  );
}

export default function ShopRidersPage() {
  const { showToast } = useToast();
  const { data: riders, loading, error, reload } = useAsync(() => shopService.riders(), [], { initialData: [] });
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  const add = async (form) => {
    setBusy(true);
    try {
      const r = await shopService.addRider(form);
      showToast(`${r.name} added`);
      setAdding(false);
      reload({ silent: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (r) => {
    if (r.is_active && r.active_deliveries > 0) {
      showToast(`${r.first_name} still has ${r.active_deliveries} active deliveries.`, 'warning');
      return;
    }
    try {
      await shopService.setRiderActive(r.id, !r.is_active);
      showToast(`${r.first_name} ${r.is_active ? 'deactivated' : 'activated'}`);
      reload({ silent: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    }
  };

  return (
    <>
      <PageHeader title="Riders" subtitle="Only active riders can be assigned to orders." actions={<button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><i className="bi bi-person-plus me-1" />Add rider</button>} />
      <AsyncState loading={loading} error={error} onRetry={reload} />
      {!loading && !error && (riders.length === 0 ? (
        <EmptyState icon="bicycle" title="No riders yet" text="Add the people who deliver for your shop." action={<button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>Add rider</button>} />
      ) : (
        <div className="row g-3">
          {riders.map((r) => (
            <div className="col-md-6 col-xl-4" key={r.id}>
              <div className={`card p-3 h-100 ${r.is_active ? '' : 'bg-light'}`}>
                <div className="d-flex gap-3 align-items-center mb-3">
                  <span className="rounded-circle bg-aqua-soft text-primary fw-bold d-inline-flex align-items-center justify-content-center" style={{ width: 48, height: 48 }}>{initials(r.name)}</span>
                  <div className="flex-grow-1">
                    <div className="fw-bold">{r.name}</div>
                    <small className="text-secondary">{r.vehicle}</small>
                  </div>
                  <span className={`badge ${r.is_active ? 'bg-success' : 'bg-secondary'}`}>{r.is_active ? 'Active' : 'Inactive'}</span>
                </div>
                <p className="small mb-1"><i className="bi bi-telephone me-1" /><a href={`tel:+${r.phone}`}>{formatPhone(r.phone)}</a></p>
                <p className="small mb-3"><i className="bi bi-envelope me-1" />{r.email}</p>
                <div className="d-flex justify-content-between align-items-center mt-auto">
                  <span className="small">{r.active_deliveries} delivery(ies) now</span>
                  <button type="button" className={`btn btn-sm ${r.is_active ? 'btn-outline-secondary' : 'btn-outline-success'}`} onClick={() => toggle(r)}>{r.is_active ? 'Deactivate' : 'Activate'}</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
      <Modal show={adding} title="Add a rider" onClose={() => setAdding(false)}>
        {adding && <RiderForm onSubmit={add} onCancel={() => setAdding(false)} busy={busy} />}
      </Modal>
    </>
  );
}
