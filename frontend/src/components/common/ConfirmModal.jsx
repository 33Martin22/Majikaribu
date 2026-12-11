// "Are you sure?" dialog, optionally asking for a reason.
import { useState } from 'react';
import Modal from './Modal';

export default function ConfirmModal({
  show, title, message, confirmLabel = 'Confirm', variant = 'primary',
  reasonLabel, reasonRequired = false, busy = false, onConfirm, onClose,
}) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const invalid = reasonRequired && !reason.trim();

  const handleConfirm = () => {
    setTouched(true);
    if (invalid) return;
    onConfirm(reason.trim());
  };
  const handleClose = () => {
    setReason('');
    setTouched(false);
    onClose();
  };

  return (
    <Modal
      show={show}
      title={title}
      onClose={handleClose}
      footer={(
        <>
          <button type="button" className="btn btn-light" onClick={handleClose} disabled={busy}>Go back</button>
          <button type="button" className={`btn btn-${variant}`} onClick={handleConfirm} disabled={busy}>
            {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}{confirmLabel}
          </button>
        </>
      )}
    >
      {message && <p className="mb-3">{message}</p>}
      {reasonLabel && (
        <>
          <label htmlFor="confirm-reason" className="form-label">{reasonLabel}</label>
          <textarea id="confirm-reason" rows="3" className={`form-control ${touched && invalid ? 'is-invalid' : ''}`} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="invalid-feedback">Please give a reason.</div>
        </>
      )}
    </Modal>
  );
}
