import { useState } from 'react';
import AsyncState from '../../components/common/AsyncState';
import ConfirmModal from '../../components/common/ConfirmModal';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import AddressForm from '../../components/forms/AddressForm';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { addressService } from '../../services/addressService';
import { getErrorMessage } from '../../services/apiClient';

export default function AddressesPage() {
  const { showToast } = useToast();
  const { data: addresses, loading, error, reload } = useAsync(() => addressService.list(), [], { initialData: [] });
  const [editing, setEditing] = useState(null); // {} = new, address = edit
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async (form) => {
    setBusy(true);
    try {
      await addressService.save(form);
      showToast(form.id ? 'Address updated' : 'Address added');
      setEditing(null);
      reload({ silent: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await addressService.remove(deleting.id);
      showToast('Address deleted');
      setDeleting(null);
      reload({ silent: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const makeDefault = async (a) => {
    try {
      await addressService.save({ ...a, is_default: true });
      showToast(`${a.label} is now your default address`);
      reload({ silent: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    }
  };

  return (
    <>
      <PageHeader title="Delivery addresses" subtitle="Riders use the landmark to find you." actions={<button type="button" className="btn btn-primary" onClick={() => setEditing({})}><i className="bi bi-plus-lg me-1" />Add address</button>} />
      <AsyncState loading={loading} error={error} onRetry={reload} />
      {!loading && !error && (addresses.length === 0 ? (
        <EmptyState icon="geo-alt" title="No addresses yet" text="Add your home or office so we can work out delivery fees." action={<button type="button" className="btn btn-primary" onClick={() => setEditing({})}>Add address</button>} />
      ) : (
        <div className="row g-3">
          {addresses.map((a) => (
            <div className="col-md-6" key={a.id}>
              <div className={`card p-3 h-100 ${a.is_default ? 'border-primary' : ''}`}>
                <div className="d-flex justify-content-between mb-2">
                  <span className="fw-bold"><i className={`bi bi-${a.label === 'Office' ? 'building' : 'house'} me-2 text-primary`} />{a.label}</span>
                  {a.is_default && <span className="badge bg-primary">Default</span>}
                </div>
                <p className="mb-1">{a.building}, House {a.house_no}</p>
                <p className="mb-1">{a.estate}</p>
                <p className="small text-secondary mb-3"><i className="bi bi-signpost me-1" />{a.landmark}</p>
                <div className="d-flex gap-2 mt-auto">
                  <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setEditing(a)}><i className="bi bi-pencil me-1" />Edit</button>
                  {!a.is_default && <button type="button" className="btn btn-sm btn-light" onClick={() => makeDefault(a)}>Make default</button>}
                  <button type="button" className="btn btn-sm btn-outline-danger ms-auto" onClick={() => setDeleting(a)} aria-label={`Delete ${a.label}`}><i className="bi bi-trash" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
      <Modal show={Boolean(editing)} title={editing?.id ? 'Edit address' : 'New address'} onClose={() => setEditing(null)}>
        {editing && <AddressForm initial={editing} onSubmit={save} onCancel={() => setEditing(null)} busy={busy} />}
      </Modal>
      <ConfirmModal show={Boolean(deleting)} title="Delete this address?" message={deleting && `${deleting.label}: ${deleting.building}, ${deleting.estate}`} confirmLabel="Delete" variant="danger" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)} />
    </>
  );
}
