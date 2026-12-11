// Profile and password, shared by customer, shop owner and rider.
import { useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getErrorMessage } from '../../services/apiClient';
import { userService } from '../../services/userService';
import { ROLE_LABELS } from '../../utils/constants';
import { formatDate, formatPhone, initials } from '../../utils/formatters';
import { validateEmail, validatePassword, validatePhone, validateRequired } from '../../utils/validators';

// Rough password strength for the meter: length, mixed case, digits, symbols.
function strength(pw) {
  if (!pw) return { score: 0, label: '', color: '' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  const levels = [['Too short', '#b83232'], ['Weak', '#b83232'], ['Fair', '#b26a00'], ['Good', '#0b8aa9'], ['Strong', '#0e8040'], ['Very strong', '#0e8040']];
  const [label, color] = levels[score];
  return { score, label, color };
}

export default function ProfilePage({ children }) {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const saved = { first_name: user.first_name, last_name: user.last_name, email: user.email, phone: formatPhone(user.phone) };
  const [form, setForm] = useState(saved);
  const [tab, setTab] = useState('details');
  const [showPw, setShowPw] = useState(false);
  const dirty = Object.keys(saved).some((k) => form[k] !== saved[k]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [pwSaving, setPwSaving] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    const next = { first_name: validateRequired(form.first_name, 'First name'), last_name: validateRequired(form.last_name, 'Last name'), email: validateEmail(form.email), phone: validatePhone(form.phone) };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setSaving(true);
    try {
      updateUser(await userService.updateProfile(form));
      showToast('Profile saved');
    } catch (err) {
      const data = err?.response?.data || {};
      setErrors({ email: data.email?.[0] || '', phone: data.phone?.[0] || '' });
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    const next = { current_password: validateRequired(pw.current_password, 'Current password'), new_password: validatePassword(pw.new_password), confirm: pw.confirm === pw.new_password ? '' : 'Passwords do not match.' };
    setPwErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setPwSaving(true);
    try {
      await userService.changePassword(pw);
      setPw({ current_password: '', new_password: '', confirm: '' });
      showToast('Password changed');
    } catch (err) {
      setPwErrors({ current_password: err?.response?.data?.current_password?.[0] || '' });
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setPwSaving(false);
    }
  };

  const field = (state, setState, errs, name, label, type = 'text', col = 'col-md-6') => (
    <div className={col}>
      <label htmlFor={`pf-${name}`} className="form-label">{label}</label>
      <input id={`pf-${name}`} type={type} className={`form-control ${errs[name] ? 'is-invalid' : ''}`} value={state[name]} onChange={(e) => setState((s) => ({ ...s, [name]: e.target.value }))} />
      <div className="invalid-feedback">{errs[name]}</div>
    </div>
  );

  return (
    <>
      <PageHeader title="My profile" subtitle="Your details, M-Pesa number and password." />
      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card profile-hero p-4 text-center">
            <span className="profile-avatar mx-auto mb-3" aria-hidden="true">{initials(`${user.first_name} ${user.last_name}`)}</span>
            <h2 className="h5 mb-0">{user.first_name} {user.last_name}</h2>
            <p className="text-white-50 mb-3">{ROLE_LABELS[user.role]}</p>
            <ul className="list-unstyled small mb-0 d-grid gap-1 text-start mx-auto">
              <li><i className="bi bi-phone me-2" aria-hidden="true" />{formatPhone(user.phone)} <span className="text-white-50">(M-Pesa)</span></li>
              <li><i className="bi bi-envelope me-2" aria-hidden="true" />{user.email}</li>
              <li><i className="bi bi-calendar-check me-2" aria-hidden="true" />Member since {formatDate(user.date_joined)}</li>
            </ul>
          </div>
          {children}
        </div>
        <div className="col-lg-8 d-grid gap-3 align-content-start">
          <div className="seg align-self-start" role="group" aria-label="Profile sections">
            <button type="button" aria-pressed={tab === 'details'} onClick={() => setTab('details')}><i className="bi bi-person me-1" aria-hidden="true" />Personal details</button>
            <button type="button" aria-pressed={tab === 'security'} onClick={() => setTab('security')}><i className="bi bi-shield-lock me-1" aria-hidden="true" />Password</button>
          </div>
          {tab === 'details' ? (
          <form className="card p-4" onSubmit={saveProfile} noValidate>
            <h2 className="h6 fw-bold mb-1">Personal details</h2>
            <p className="small text-secondary mb-3">Your M-Pesa number is where payment prompts are sent.</p>
            <div className="row g-3">
              {field(form, setForm, errors, 'first_name', 'First name')}
              {field(form, setForm, errors, 'last_name', 'Last name')}
              {field(form, setForm, errors, 'email', 'Email', 'email')}
              {field(form, setForm, errors, 'phone', 'M-Pesa phone number', 'tel')}
            </div>
            <div className="d-flex flex-wrap justify-content-end align-items-center gap-2 mt-3">
              {dirty && <span className="small text-secondary me-auto" aria-live="polite"><i className="bi bi-pencil-square me-1" aria-hidden="true" />Unsaved changes</span>}
              {dirty && <button type="button" className="btn btn-light" onClick={() => { setForm(saved); setErrors({}); }}>Undo</button>}
              <button type="submit" className="btn btn-primary" disabled={saving || !dirty}>{saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}Save changes</button>
            </div>
          </form>
          ) : (
          <form className="card p-4" onSubmit={savePassword} noValidate>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-bold mb-0">Change password</h2>
              <div className="form-check form-switch mb-0">
                <input className="form-check-input" type="checkbox" role="switch" id="pf-showpw" checked={showPw} onChange={(e) => setShowPw(e.target.checked)} />
                <label className="form-check-label small" htmlFor="pf-showpw">Show passwords</label>
              </div>
            </div>
            <div className="row g-3">
              {field(pw, setPw, pwErrors, 'current_password', 'Current password', showPw ? 'text' : 'password', 'col-12')}
              {field(pw, setPw, pwErrors, 'new_password', 'New password', showPw ? 'text' : 'password')}
              {field(pw, setPw, pwErrors, 'confirm', 'Confirm new password', showPw ? 'text' : 'password')}
            </div>
            {pw.new_password && (() => {
              const st = strength(pw.new_password);
              return (
                <div className="mt-3" aria-live="polite">
                  <div className="strength" aria-hidden="true"><span style={{ width: `${(st.score / 5) * 100}%`, background: st.color }} /></div>
                  <small className="text-secondary">Strength: <strong style={{ color: st.color }}>{st.label}</strong>. Use 8+ characters with letters and numbers.</small>
                </div>
              );
            })()}
            <div className="text-end mt-3">
              <button type="submit" className="btn btn-primary" disabled={pwSaving}>{pwSaving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}Change password</button>
            </div>
          </form>
          )}
        </div>
      </div>
    </>
  );
}
