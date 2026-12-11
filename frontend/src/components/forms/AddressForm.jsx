// Add / edit a delivery address. Location comes from the chosen estate,
// or from the phone's GPS for a more accurate delivery fee.
import { useState } from 'react';
import { ESTATES, findEstate } from '../../utils/estates';
import { validateRequired } from '../../utils/validators';

const EMPTY = { label: 'Home', estate: '', building: '', house_no: '', landmark: '', lat: null, lng: null, is_default: false };

export default function AddressForm({ initial, onSubmit, onCancel, busy }) {
  const [form, setForm] = useState({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState({});
  const [gps, setGps] = useState(initial?.id ? 'saved' : '');

  const set = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => ({ ...e, [name]: '' }));
  };

  const handleEstate = (name) => {
    const estate = findEstate(name);
    setForm((f) => ({ ...f, estate: name, ...(gps === 'gps' ? {} : { lat: estate?.lat ?? null, lng: estate?.lng ?? null }) }));
    setErrors((e) => ({ ...e, estate: '' }));
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGps('unsupported');
      return;
    }
    setGps('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({ ...f, lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) }));
        setGps('gps');
      },
      () => setGps('denied'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const next = {
      label: validateRequired(form.label, 'Label'),
      estate: validateRequired(form.estate, 'Estate'),
      building: validateRequired(form.building, 'Building or street'),
      landmark: validateRequired(form.landmark, 'Landmark'),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    onSubmit(form);
  };

  const input = (name, label, props = {}) => (
    <div className={props.col || 'col-12'}>
      <label htmlFor={`addr-${name}`} className="form-label">{label}</label>
      <input id={`addr-${name}`} className={`form-control ${errors[name] ? 'is-invalid' : ''}`} value={form[name] || ''} placeholder={props.placeholder} onChange={(e) => set(name, e.target.value)} />
      <div className="invalid-feedback">{errors[name]}</div>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="row g-3">
        <div className="col-12">
          <span className="form-label d-block">Label</span>
          <div className="btn-group" role="group" aria-label="Address label">
            {['Home', 'Office', 'Other'].map((l) => (
              <button key={l} type="button" className={`btn btn-sm ${form.label === l ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => set('label', l)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="col-sm-6">
          <label htmlFor="addr-estate" className="form-label">Estate</label>
          <select id="addr-estate" className={`form-select ${errors.estate ? 'is-invalid' : ''}`} value={form.estate} onChange={(e) => handleEstate(e.target.value)}>
            <option value="">Choose estate…</option>
            {ESTATES.map((e) => <option key={e.name} value={e.name}>{e.name}</option>)}
          </select>
          <div className="invalid-feedback">{errors.estate}</div>
        </div>
        {input('house_no', 'House / door no.', { col: 'col-sm-6', placeholder: 'e.g. C12' })}
        {input('building', 'Building or street', { placeholder: 'e.g. Jamii Apartments, Block C' })}
        {input('landmark', 'Landmark for the rider', { placeholder: 'e.g. Opposite Naivas' })}
        <div className="col-12">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={useMyLocation} disabled={gps === 'locating'}>
              <i className="bi bi-crosshair me-1" />{gps === 'locating' ? 'Finding you…' : 'Use my current location'}
            </button>
            <small className="text-secondary">
              {gps === 'gps' && <span className="text-success"><i className="bi bi-check-circle me-1" />GPS location saved</span>}
              {gps === 'denied' && 'Location permission denied. We’ll use the estate centre.'}
              {gps === 'unsupported' && 'Your browser cannot share location.'}
              {!gps && 'Optional: makes the delivery fee more accurate.'}
            </small>
          </div>
        </div>
        <div className="col-12">
          <div className="form-check">
            <input id="addr-default" type="checkbox" className="form-check-input" checked={form.is_default} onChange={(e) => set('is_default', e.target.checked)} />
            <label htmlFor="addr-default" className="form-check-label">Make this my default address</label>
          </div>
        </div>
      </div>
      <div className="d-flex justify-content-end gap-2 mt-4">
        {onCancel && <button type="button" className="btn btn-light" onClick={onCancel} disabled={busy}>Cancel</button>}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}Save address
        </button>
      </div>
    </form>
  );
}
