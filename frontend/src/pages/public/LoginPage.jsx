import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../services/apiClient';
import { ROLE_HOME } from '../../utils/constants';
import { validateEmail, validateRequired } from '../../utils/validators';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const goHome = (user) => {
    // Return the user to the page they tried to open, if it belongs to their role.
    const from = location.state?.from?.pathname;
    const home = ROLE_HOME[user.role];
    const fromIsAllowed = from && (from.startsWith(home) || from.startsWith('/shops'));
    navigate(fromIsAllowed ? from : home, { replace: true });
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const submit = async (credentials) => {
    setServerError('');
    setSubmitting(true);
    try {
      const user = await login(credentials);
      goHome(user);
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {
      email: validateEmail(form.email),
      password: validateRequired(form.password, 'Password'),
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    submit(form);
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-8 col-lg-5">
          <div className="card p-4 p-md-5">
            <h1 className="h3 mb-1">Welcome back</h1>
            <p className="text-secondary mb-4">Log in to order water, manage your shop or see your deliveries.</p>

            {serverError && <div className="alert alert-danger py-2" role="alert">{serverError}</div>}

            <form onSubmit={handleSubmit} noValidate>
              <div className="mb-3">
                <label htmlFor="email" className="form-label">Email</label>
                <input id="email" name="email" type="email" autoComplete="email"
                  className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                  value={form.email} onChange={handleChange} />
                <div className="invalid-feedback">{errors.email}</div>
              </div>
              <div className="mb-4">
                <label htmlFor="password" className="form-label">Password</label>
                <div className="input-group has-validation">
                  <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
                    className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                    value={form.password} onChange={handleChange} />
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowPassword((s) => !s)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    <i className={`bi bi-eye${showPassword ? '-slash' : ''}`} />
                  </button>
                  <div className="invalid-feedback">{errors.password}</div>
                </div>
              </div>
              <button type="submit" className="btn btn-primary w-100 btn-lg" disabled={submitting}>
                {submitting && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                Log in
              </button>
            </form>

            <p className="text-center text-secondary mt-4 mb-0">
              New to MajiKaribu? <Link to="/register">Create an account</Link>
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}
