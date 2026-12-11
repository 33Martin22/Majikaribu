// Shop profile: first-time setup for a new owner, then editing details,
// delivery pricing, till number and uploading licence documents for
// verification by the admin (Django Admin).
import { useState } from 'react';
import FullPageLoader from '../../components/common/FullPageLoader';
import PageHeader from '../../components/common/PageHeader';
import VerificationBanner from '../../components/shop/VerificationBanner';
import { useMyShop } from '../../context/ShopContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../services/apiClient';
import { shopService } from '../../services/shopService';
import { ESTATES, findEstate } from '../../utils/estates';
import { formatDate, formatKES, formatPhone } from '../../utils/formatters';
import { deliveryFee } from '../../utils/pricing';
import { validatePhone, validateRequired } from '../../utils/validators';

const DOC_TYPES = ['Public health certificate', 'KEBS water quality report', 'KRA excise licence'];
const DEFAULTS = {
  name: '', description: '', estate: '', address: '', phone: '', opening_time: '07:00', closing_time: '20:00',
  delivery_base_fee: 30, delivery_base_km: 1, delivery_fee_per_km: 20, delivery_radius_km: 5, till_number: '',
};
const STATUS_META = {
  verified: { label: 'Verified', cls: 'bg-success', icon: 'patch-check-fill' },
  pending: { label: 'Pending review', cls: 'bg-warning text-dark', icon: 'hourglass-split' },
  rejected: { label: 'Rejected', cls: 'bg-danger', icon: 'x-octagon' },
};

function validate(form) {
  const e = {
    name: validateRequired(form.name, 'Shop name'),
    estate: validateRequired(form.estate, 'Estate'),
    address: validateRequired(form.address, 'Address'),
    phone: validatePhone(form.phone),
    till_number: /^\d{5,7}$/.test(String(form.till_number)) ? '' : 'Enter your 5–7 digit M-Pesa till number.',
    closing_time: form.closing_time > form.opening_time ? '' : 'Closing time must be after opening time.',
  };
  ['delivery_base_fee', 'delivery_fee_per_km'].forEach((k) => { if (!(Number(form[k]) >= 0)) e[k] = 'Enter 0 or more.'; });
  ['delivery_base_km', 'delivery_radius_km'].forEach((k) => { if (!(Number(form[k]) > 0)) e[k] = 'Enter a distance above 0.'; });
  return e;
}

export default function ShopProfilePage() {
  const { shop, setShop, loading } = useMyShop();
  const { showToast } = useToast();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');

  if (loading) return <FullPageLoader />;
  const current = form || (shop ? { ...DEFAULTS, ...shop, phone: formatPhone(shop.phone) } : DEFAULTS);
  const set = (k, v) => { setForm({ ...current, [k]: v }); setErrors((e) => ({ ...e, [k]: '' })); };

  const submit = async (e) => {
    e.preventDefault();
    const next = validate(current);
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const estate = findEstate(current.estate);
    const payload = { ...current, lat: current.lat ?? estate?.lat, lng: current.lng ?? estate?.lng };
    setSaving(true);
    try {
      const saved = shop ? await shopService.updateMine(payload) : await shopService.createMine(payload);
      setShop(saved);
      setForm(null);
      showToast(shop ? 'Shop details saved' : 'Shop created. Now upload your licences for verification.');
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setSaving(false);
    }
  };

  const upload = async (type, file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast('File too large. Maximum 5 MB.', 'danger'); return; }
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) { showToast('Upload a PDF, JPG or PNG.', 'danger'); return; }
    setUploading(type);
    try {
      setShop(await shopService.uploadDocument(type, file));
      showToast(`${type} uploaded`);
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setUploading('');
    }
  };

  const field = (name, label, props = {}) => (
    <div className={props.col || 'col-md-6'}>
      <label htmlFor={`sp-${name}`} className="form-label">{label}</label>
      <div className="input-group has-validation">
        {props.prefix && <span className="input-group-text">{props.prefix}</span>}
        <input id={`sp-${name}`} type={props.type || 'text'} min={props.min} step={props.step} className={`form-control ${errors[name] ? 'is-invalid' : ''}`} value={current[name] ?? ''} placeholder={props.placeholder} onChange={(e) => set(name, e.target.value)} />
        {props.suffix && <span className="input-group-text">{props.suffix}</span>}
        <div className="invalid-feedback">{errors[name]}</div>
      </div>
      {props.help && <div className="form-text">{props.help}</div>}
    </div>
  );

  const example = (km) => deliveryFee({ delivery_base_fee: Number(current.delivery_base_fee), delivery_base_km: Number(current.delivery_base_km), delivery_fee_per_km: Number(current.delivery_fee_per_km), delivery_radius_km: Number(current.delivery_radius_km) }, km);
  const status = shop && STATUS_META[shop.verification_status];

  return (
    <>
      <PageHeader title={shop ? 'Shop profile' : 'Set up your shop'} subtitle={shop ? 'What customers see, and how you charge for delivery.' : 'Tell us about your refill shop. Customers see it after we verify your licences.'} />
      <VerificationBanner shop={shop} showLink={false} />
      <div className="row g-4">
        <div className="col-xl-8">
          <form className="card p-4" onSubmit={submit} noValidate>
            <h2 className="h6 fw-bold mb-3">Shop details</h2>
            <div className="row g-3">
              {field('name', 'Shop name', { placeholder: 'e.g. Kahawa Pure Water' })}
              <div className="col-md-6">
                <label htmlFor="sp-estate" className="form-label">Estate</label>
                <select id="sp-estate" className={`form-select ${errors.estate ? 'is-invalid' : ''}`} value={current.estate} onChange={(e) => setForm({ ...current, estate: e.target.value, lat: findEstate(e.target.value)?.lat, lng: findEstate(e.target.value)?.lng })}>
                  <option value="">Choose…</option>
                  {ESTATES.map((e) => <option key={e.name}>{e.name}</option>)}
                </select>
                <div className="invalid-feedback">{errors.estate}</div>
              </div>
              {field('address', 'Street address / landmark', { col: 'col-12', placeholder: 'e.g. Shop 4, Main stage' })}
              {field('phone', 'Shop phone', { type: 'tel' })}
              {field('till_number', 'M-Pesa till number', { help: 'Customers pay here if the M-Pesa prompt fails.' })}
              {field('opening_time', 'Opens', { type: 'time' })}
              {field('closing_time', 'Closes', { type: 'time' })}
              <div className="col-12">
                <label htmlFor="sp-description" className="form-label">Description</label>
                <textarea id="sp-description" rows="2" className="form-control" value={current.description} onChange={(e) => set('description', e.target.value)} placeholder="e.g. Reverse-osmosis and UV treated water." />
              </div>
            </div>

            <h2 className="h6 fw-bold mt-4 mb-1">Delivery fee</h2>
            <p className="small text-secondary">Fee = base fee for the first km, plus a price for each extra km, rounded up to the next Ksh 10.</p>
            <div className="row g-3">
              {field('delivery_base_fee', 'Base fee', { col: 'col-6 col-md-3', type: 'number', min: 0, prefix: 'Ksh' })}
              {field('delivery_base_km', 'Covers first', { col: 'col-6 col-md-3', type: 'number', min: 0.5, step: 0.5, suffix: 'km' })}
              {field('delivery_fee_per_km', 'Each extra km', { col: 'col-6 col-md-3', type: 'number', min: 0, prefix: 'Ksh' })}
              {field('delivery_radius_km', 'Max distance', { col: 'col-6 col-md-3', type: 'number', min: 1, suffix: 'km' })}
            </div>
            <p className="small mt-2 mb-0">
              <i className="bi bi-calculator me-1" />Examples: 0.8 km → {formatKES(example(0.8) ?? 0)} · 2.5 km → {example(2.5) == null ? 'too far' : formatKES(example(2.5))} · 4 km → {example(4) == null ? 'too far' : formatKES(example(4))}
            </p>

            <div className="d-flex justify-content-end gap-2 mt-4">
              {form && shop && <button type="button" className="btn btn-light" onClick={() => { setForm(null); setErrors({}); }}>Discard changes</button>}
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}{shop ? 'Save changes' : 'Create shop'}</button>
            </div>
          </form>
        </div>

        <div className="col-xl-4">
          <div className="card p-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h6 fw-bold mb-0">Verification</h2>
              {status && <span className={`badge ${status.cls}`}><i className={`bi bi-${status.icon} me-1`} />{status.label}</span>}
            </div>
            <p className="small text-secondary">Our team checks these in Django Admin. Only verified shops appear to customers. PDF, JPG or PNG up to 5 MB.</p>
            {!shop ? <p className="small mb-0">Create your shop first, then upload documents here.</p> : (
              <ul className="list-unstyled mb-0 d-grid gap-3">
                {DOC_TYPES.map((type) => {
                  const doc = shop.documents?.find((d) => d.type === type);
                  const inputId = `doc-${type.replace(/\W+/g, '-')}`;
                  return (
                    <li key={type} className="border rounded-3 p-2">
                      <div className="d-flex justify-content-between align-items-start gap-2">
                        <div className="small">
                          <div className="fw-semibold">{type}</div>
                          {doc ? <span className="text-success"><i className="bi bi-file-earmark-check me-1" />{doc.file} · {formatDate(doc.uploaded_at)}</span> : <span className="text-danger">Not uploaded</span>}
                        </div>
                        <label htmlFor={inputId} className={`btn btn-sm ${doc ? 'btn-outline-secondary' : 'btn-outline-primary'} mb-0`}>
                          {uploading === type ? <span className="spinner-border spinner-border-sm" aria-hidden="true" /> : doc ? 'Replace' : 'Upload'}
                        </label>
                        <input id={inputId} type="file" accept=".pdf,.jpg,.jpeg,.png" className="d-none" onChange={(e) => { upload(type, e.target.files[0]); e.target.value = ''; }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
