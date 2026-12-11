// Dropdown for the shop owner to assign or change the rider (Martin's rule:
// the shop owner assigns riders). Allowed until the rider picks the order up.
import { useState } from 'react';
import useOrderAction from '../../hooks/useOrderAction';
import { orderService } from '../../services/orderService';

export default function RiderAssign({ order, riders, onChange }) {
  const { run, busy } = useOrderAction(onChange);
  const [choice, setChoice] = useState(order.rider?.id ? String(order.rider.id) : '');
  const canAssign = ['accepted', 'preparing', 'ready'].includes(order.status);
  const active = riders.filter((r) => r.is_active);

  if (!canAssign) {
    return order.rider ? <span><i className="bi bi-bicycle me-1" />{order.rider.name}</span> : <span className="text-secondary">No rider</span>;
  }
  return (
    <div className="d-flex gap-2 align-items-center flex-wrap">
      <label htmlFor={`rider-${order.id}`} className="visually-hidden">Rider</label>
      <select id={`rider-${order.id}`} className="form-select form-select-sm" style={{ maxWidth: 240 }} value={choice} onChange={(e) => setChoice(e.target.value)}>
        <option value="">Choose rider…</option>
        {active.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.active_deliveries} on the road</option>)}
      </select>
      <button type="button" className="btn btn-sm btn-outline-primary" disabled={!choice || busy || String(order.rider?.id) === choice}
        onClick={() => run('assign', () => orderService.assignRider(order.id, Number(choice)), 'Rider assigned')}>
        {busy && <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />}{order.rider ? 'Change' : 'Assign'}
      </button>
      {active.length === 0 && <small className="text-danger">No active riders. Add one under Riders.</small>}
    </div>
  );
}
