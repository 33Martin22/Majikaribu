// Rider profile: the shared profile form plus which shop they ride for.
import ProfilePage from '../shared/ProfilePage';
import useAsync from '../../hooks/useAsync';
import { riderService } from '../../services/riderService';
import { formatPhone } from '../../utils/formatters';

export default function RiderProfilePage() {
  const { data: me, error } = useAsync(() => riderService.me(), []);
  return (
    <ProfilePage>
      <div className="card p-3 mt-3 small">
        <div className="small-caps mb-2">I deliver for</div>
        {error && <span className="text-danger">{error}</span>}
        {me && (
          <>
            <div className="fw-bold fs-6">{me.shop.name}</div>
            <div className="text-secondary">{me.shop.address}</div>
            <a href={`tel:+${me.shop.phone}`} className="d-block mt-1"><i className="bi bi-telephone me-1" />{formatPhone(me.shop.phone)}</a>
            <div className="mt-2"><i className="bi bi-bicycle me-1" />{me.vehicle} · <span className={me.is_active ? 'text-success' : 'text-danger'}>{me.is_active ? 'Active' : 'Inactive'}</span></div>
          </>
        )}
      </div>
    </ProfilePage>
  );
}
