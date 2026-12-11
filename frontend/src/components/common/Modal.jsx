// A Bootstrap-styled modal controlled by React state:
//   <Modal show={open} title="Add address" onClose={() => setOpen(false)}>...</Modal>
// We render it ourselves instead of using Bootstrap's JS so React stays in
// charge of what is shown.
import { useEffect, useRef } from 'react';

export default function Modal({ show, title, onClose, children, footer, size = '' }) {
  const dialogRef = useRef(null);
  // Keep the latest onClose without re-running the effect (which would steal focus while typing).
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!show) return undefined;
    // Move keyboard focus into the dialog, and give it back when it closes.
    const previouslyFocused = document.activeElement;
    dialogRef.current?.focus();
    document.body.classList.add('modal-open');
    const onKey = (e) => { if (e.key === 'Escape') onCloseRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', onKey);
      previouslyFocused?.focus?.();
    };
  }, [show]);

  if (!show) return null;
  return (
    <>
      <div ref={dialogRef} className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable ${size ? `modal-${size}` : ''}`}>
          <div className="modal-content border-0 rounded-4">
            <div className="modal-header">
              <h2 className="modal-title h5">{title}</h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
            </div>
            <div className="modal-body">{children}</div>
            {footer && <div className="modal-footer">{footer}</div>}
          </div>
        </div>
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}
