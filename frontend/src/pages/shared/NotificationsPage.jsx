// Notifications list, used by every role. `orderPath` turns an order id
// into the right link for that role.
import { Link } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import useAsync from '../../hooks/useAsync';
import { notificationService } from '../../services/notificationService';
import { formatDateTime } from '../../utils/formatters';

export default function NotificationsPage({ orderPath = (id) => `/app/orders/${id}` }) {
  const { data: items, setData, loading, error, reload } = useAsync(() => notificationService.list(), [], { initialData: [] });

  const markAll = async () => {
    await notificationService.markAllRead();
    setData(items.map((n) => ({ ...n, is_read: true })));
    window.dispatchEvent(new Event('mk:notifications'));
  };
  const markOne = async (n) => {
    if (n.is_read) return;
    await notificationService.markRead(n.id);
    setData(items.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
    window.dispatchEvent(new Event('mk:notifications'));
  };
  const unread = items.filter((n) => !n.is_read).length;

  return (
    <>
      <PageHeader title="Notifications" subtitle={unread ? `${unread} unread` : 'You’re all caught up'}
        actions={unread > 0 && <button type="button" className="btn btn-outline-primary btn-sm" onClick={markAll}><i className="bi bi-check2-all me-1" />Mark all as read</button>} />
      <AsyncState loading={loading} error={error} onRetry={reload} />
      {!loading && !error && (items.length === 0 ? <EmptyState icon="bell" title="No notifications" text="Order and payment updates will appear here." /> : (
        <div className="card">
          <ul className="list-group list-group-flush">
            {items.map((n) => (
              <li key={n.id} className={`list-group-item p-3 d-flex gap-3 ${n.is_read ? '' : 'bg-aqua-soft'}`}>
                <span className="icon-bubble"><i className={`bi bi-${n.type === 'payment' ? 'phone' : 'droplet'}`} /></span>
                <div className="flex-grow-1">
                  <div className="d-flex justify-content-between gap-2">
                    <span className={n.is_read ? 'fw-semibold' : 'fw-bold'}>{n.title}</span>
                    <small className="text-secondary text-nowrap">{formatDateTime(n.created_at)}</small>
                  </div>
                  <div className="small">{n.message}</div>
                  <div className="d-flex gap-3 mt-1 small">
                    {n.order_id && <Link to={orderPath(n.order_id)} onClick={() => markOne(n)}>View order</Link>}
                    {!n.is_read && <button type="button" className="btn btn-link btn-sm p-0" onClick={() => markOne(n)}>Mark as read</button>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
