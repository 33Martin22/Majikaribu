// Developer tools for the offline sandbox (VITE_USE_MOCK=true only).
// A small floating button opens a panel to:
//  - choose how the simulated Safaricom answers the next M-Pesa prompt,
//  - sign in quickly as a sample customer, shop owner or rider,
//  - reset all sandbox data.
// With VITE_USE_MOCK=false (production) this component renders nothing.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { USE_MOCK } from '../../services/config';
import { getMockSettings, resetDb, setMockSettings, STK_OUTCOMES } from '../../services/mock/mockDb';
import { SANDBOX_ACCOUNTS, SANDBOX_PASSWORD } from '../../services/mock/seed';
import { tokenStorage } from '../../services/tokenStorage';
import { ROLE_HOME } from '../../utils/constants';

function SandboxPanel({ onClose }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [outcome, setOutcome] = useState(() => getMockSettings().stkOutcome);
  const [busy, setBusy] = useState('');

  const handleOutcome = (value) => {
    setOutcome(value);
    setMockSettings({ stkOutcome: value });
  };

  const signInAs = async (account) => {
    setBusy(account.role);
    try {
      const user = await login({ email: account.email, password: SANDBOX_PASSWORD });
      onClose();
      navigate(ROLE_HOME[user.role], { replace: true });
    } finally {
      setBusy('');
    }
  };

  const handleReset = () => {
    resetDb();
    tokenStorage.clear();
    localStorage.removeItem('mk_order_draft');
    localStorage.removeItem('mk_location_choice');
    window.location.assign('/');
  };

  return (
    <div id="sandbox-panel" className="sandbox-panel card shadow-lg" role="dialog" aria-label="Sandbox tools">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <span className="fw-bold"><i className="bi bi-tools me-1" />Sandbox tools</span>
          <button type="button" className="btn-close" aria-label="Close sandbox tools" onClick={onClose} />
        </div>
        <p className="text-secondary mb-3">Offline mode: data is stored in this browser only.</p>

        <label htmlFor="stk-outcome" className="form-label fw-semibold mb-1">Next M-Pesa prompt</label>
        <select id="stk-outcome" className="form-select form-select-sm mb-3" value={outcome} onChange={(e) => handleOutcome(e.target.value)}>
          {Object.entries(STK_OUTCOMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>

        <p className="fw-semibold mb-1">Quick sign-in</p>
        <div className="d-grid gap-1 mb-3">
          {SANDBOX_ACCOUNTS.map((account) => (
            <button key={account.role} type="button" className="btn btn-light btn-sm text-start" disabled={Boolean(busy)} onClick={() => signInAs(account)}>
              {busy === account.role
                ? <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                : <i className={`bi bi-${account.icon} me-2 text-primary`} />}
              {account.label} <span className="text-secondary">· {account.name}</span>
            </button>
          ))}
        </div>

        <button type="button" className="btn btn-outline-danger btn-sm w-100" onClick={handleReset}>
          <i className="bi bi-arrow-counterclockwise me-1" />Reset sandbox data
        </button>
      </div>
    </div>
  );
}

export default function SandboxTools() {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  // Close on Escape or on a click outside the panel.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onClick = (e) => { if (!wrapperRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  if (!USE_MOCK) return null;
  return (
    <div ref={wrapperRef}>
      <button type="button" className="sandbox-fab" aria-label="Sandbox tools" title="Sandbox tools"
        aria-expanded={open} aria-controls="sandbox-panel" onClick={() => setOpen((o) => !o)}>
        <i className="bi bi-sliders" />
      </button>
      {open && <SandboxPanel onClose={() => setOpen(false)} />}
    </div>
  );
}
