import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../services/apiClient';
import { ROLE_HOME, ROLES } from '../../utils/constants';
import { validateEmail, validatePassword, validatePhone, validateRequired } from '../../utils/validators';

const ROLE_OPTIONS = [
  { value: ROLES.CUSTOMER, icon: 'house-heart', title: 'I need water', text: 'Order for my home or office' },
  { value: ROLES.SHOP_OWNER, icon: 'shop', title: 'I run a refill shop', text: 'Receive orders and get paid' },
];

const EMPTY_FORM = { first_name: '', last_name: '', email: '', phone: '', password: '', confirm_password: '', accept_terms: false };

function validate(form) {
  return {
    first_name: validateRequired(form.first_name, 'First name'),
    last_name: validateRequired(form.last_name, 'Last name'),
    email: validateEmail(form.email),
    phone: validatePhone(form.phone),
    password: validatePassword(form.password),
    confirm_password: form.confirm_password === form.password ? '' : 'Passwords do not match.',
    accept_terms: form.accept_terms ? '' : 'Please accept the terms to continue.',
  };
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [role, setRole] = useState(searchParams.get('role') === ROLES.SHOP_OWNER ? ROLES.SHOP_OWNER : ROLES.CUSTOMER);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;

    setServerError('');
    setSubmitting(true);
    try {
      const { confirm_password: _c, accept_terms: _t, ...payload } = form;
      const user = await register({ ...payload, role });
      navigate(ROLE_HOME[user.role], { replace: true });
    } catch (error) {
      const fieldErrors = error?.response?.data || {};
      setErrors((prev) => ({ ...prev, email: fieldErrors.email?.[0] || '', phone: fieldErrors.phone?.[0] || '' }));
      setServerError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const field = (name, label, props = {}) => (
    <div className={props.col || 'col-12'}>
      <label htmlFor={name} className="form-label">{label}</label>
      <input id={name} name={name} className={`form-control ${errors[name] ? 'is-invalid' : ''}`}
        value={form[name]} onChange={handleChange} type={props.type || 'text'} autoComplete={props.autoComplete}
        placeholder={props.placeholder} aria-describedby={props.help ? `${name}-help` : undefined} />
      {props.help && <div id={`${name}-help`} className="form-text">{props.help}</div>}
      <div className="invalid-feedback">{errors[name]}</div>
    </div>
  );

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-10 col-lg-6">
          <div className="card p-4 p-md-5">
            <h1 className="h3 mb-1">Create your account</h1>
            <p className="text-secondary mb-4">It takes a minute. No payment details needed.</p>

            <div className="row g-2 mb-4" role="radiogroup" aria-label="Account type">
              {ROLE_OPTIONS.map((option) => (
                <div className="col-sm-6" key={option.value}>
                  <input type="radio" className="btn-check" name="role" id={`role-${option.value}`}
                    checked={role === option.value} onChange={() => setRole(option.value)} />
                  <label className="btn btn-outline-primary w-100 text-start p-3 h-100" htmlFor={`role-${option.value}`}>
                    <i className={`bi bi-${option.icon} fs-4 d-block mb-1`} />
                    <span className="d-block">{option.title}</span>
                    <small className="fw-normal">{option.text}</small>
                  </label>
                </div>
              ))}
            </div>

            {serverError && <div className="alert alert-danger py-2" role="alert">{serverError}</div>}

            <form onSubmit={handleSubmit} noValidate>
              <div className="row g-3">
                {field('first_name', 'First name', { col: 'col-sm-6', autoComplete: 'given-name' })}
                {field('last_name', 'Last name', { col: 'col-sm-6', autoComplete: 'family-name' })}
                {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
                {field('phone', 'M-Pesa phone number', { type: 'tel', autoComplete: 'tel', placeholder: '0712 345 678', help: 'We send the payment prompt to this number after delivery.' })}
                {field('password', 'Password', { col: 'col-sm-6', type: 'password', autoComplete: 'new-password', help: 'At least 8 characters, letters and numbers.' })}
                {field('confirm_password', 'Confirm password', { col: 'col-sm-6', type: 'password', autoComplete: 'new-password' })}
                <div className="col-12">
                  <div className="form-check">
                    <input id="accept_terms" name="accept_terms" type="checkbox" className={`form-check-input ${errors.accept_terms ? 'is-invalid' : ''}`}
                      checked={form.accept_terms} onChange={handleChange} />
                    <label htmlFor="accept_terms" className="form-check-label small">
                      I agree to pay for delivered orders via M-Pesa and to the terms of use.
                    </label>
                    <div className="invalid-feedback">{errors.accept_terms}</div>
                  </div>
                </div>
              </div>
              {role === ROLES.SHOP_OWNER && (
                <div className="alert alert-info small mt-3 mb-0">
                  <i className="bi bi-info-circle me-1" />
                  After sign-up you’ll add your shop details and licences. Your shop appears to customers once our team verifies it.
                </div>
              )}
              <button type="submit" className="btn btn-primary btn-lg w-100 mt-4" disabled={submitting}>
                {submitting && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                Create account
              </button>
            </form>
            <p className="text-center text-secondary mt-4 mb-0">Already have an account? <Link to="/login">Log in</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}
