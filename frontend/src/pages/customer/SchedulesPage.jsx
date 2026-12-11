// Recurring deliveries: see each schedule's days at a glance, pause or resume
// with a switch, and expand to see the next delivery dates.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import ConfirmModal from '../../components/common/ConfirmModal';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { getErrorMessage } from '../../services/apiClient';
import { scheduleService, upcomingRunDates } from '../../services/scheduleService';
import { WEEKDAYS } from '../../utils/constants';
import { describeFrequency, formatDate, formatKES } from '../../utils/formatters';

export default function SchedulesPage() {
  const { showToast } = useToast();
  const { data: schedules, loading, error, reload } = useAsync(() => scheduleService.list(), [], { initialData: [] });
  const [deleting, setDeleting] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState(null);

  const toggle = async (s) => {
    setBusyId(s.id);
    try {
      await scheduleService.setActive(s.id, !s.is_active);
      showToast(s.is_active ? 'Schedule paused' : 'Schedule resumed');
      reload({ silent: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    try {
      await scheduleService.remove(deleting.id);
      showToast('Schedule deleted');
      reload({ silent: true });
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <>
      <PageHeader title="Recurring deliveries" subtitle="We create the order for you the evening before each delivery day. You still pay on delivery."
        actions={<Link to="/app/schedules/new" className="btn btn-primary"><i className="bi bi-plus-lg me-1" />New schedule</Link>} />
      <AsyncState loading={loading} error={error} onRetry={reload} />
      {!loading && !error && (schedules.length === 0 ? (
        <EmptyState icon="calendar2-week" title="No schedules yet" text="Never run out: get two 20 L bottles every Monday, or a monthly office delivery." action={<Link to="/app/schedules/new" className="btn btn-primary">Create a schedule</Link>} />
      ) : (
        <>
        <div className="seg mb-3" role="group" aria-label="Show schedules">
          {[['all', 'All', () => true], ['active', 'Active', (x) => x.is_active], ['paused', 'Paused', (x) => !x.is_active]].map(([key, text, match]) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{text}<span className="count">{schedules.filter(match).length}</span></button>
          ))}
        </div>
        <div className="row g-3">
          {schedules.filter((x) => filter === 'all' || (filter === 'active' ? x.is_active : !x.is_active)).map((s) => {
            const estimate = s.items.reduce((sum, i) => sum + i.quantity * (i.water_price + (i.with_bottle ? i.bottle_price : 0)), 0);
            const open = openId === s.id;
            const dates = open ? upcomingRunDates(s, 4) : [];
            return (
              <div className="col-md-6" key={s.id}>
                <div className={`card schedule-card p-3 h-100 ${s.is_active ? '' : 'is-paused'}`}>
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div className="min-w-0">
                      <div className="fw-bold">{describeFrequency(s)}</div>
                      <small className="text-secondary">{s.time_slot} · {s.address?.label} ({s.address?.estate})</small>
                    </div>
                    <div className="form-check form-switch mb-0 flex-shrink-0">
                      <input className="form-check-input" type="checkbox" role="switch" id={`sch-active-${s.id}`} checked={s.is_active} disabled={busyId === s.id} onChange={() => toggle(s)} />
                      <label className="form-check-label small" htmlFor={`sch-active-${s.id}`}>{s.is_active ? 'Active' : 'Paused'}</label>
                    </div>
                  </div>
                  {s.frequency === 'weekly' ? (
                    <div className="week-dots mb-2" role="img" aria-label={describeFrequency(s)}>
                      {WEEKDAYS.map((d) => <span key={d} className={s.weekdays.includes(d) ? 'on' : ''}>{d.slice(0, 2)}</span>)}
                    </div>
                  ) : (
                    <div className="week-dots mb-2" aria-hidden="true"><span className="on" style={{ width: 'auto', padding: '0 0.6rem' }}>Day {s.day_of_month} of each month</span></div>
                  )}
                  <ul className="small mb-2 ps-3">
                    {s.items.map((i) => <li key={`${i.product_id}-${i.with_bottle}`}>{i.quantity} × {i.size_litres} L {i.with_bottle ? 'new bottle + water' : 'refill'}</li>)}
                  </ul>
                  <div className="small text-secondary mb-2">
                    {s.shop.name} · about {formatKES(estimate)} + delivery
                    <br />{s.is_active && s.next_run_date ? <>Next: <strong className="text-body">{formatDate(s.next_run_date)}</strong></> : 'Paused: no upcoming deliveries'}
                  </div>
                  {open && (
                    <div className="card-details small" id={`sch-dates-${s.id}`}>
                      <p className="small-caps mb-1">Upcoming deliveries</p>
                      {dates.length ? (
                        <ol className="schedule-dates list-unstyled mb-0">
                          {dates.map((d, i) => <li key={d} className={i === 0 ? 'is-first' : ''}>{new Date(`${d}T00:00`).toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'short' })}</li>)}
                        </ol>
                      ) : <p className="text-secondary mb-0">None while the schedule is paused.</p>}
                    </div>
                  )}
                  <div className="d-flex gap-2 mt-auto pt-2 align-items-center">
                    <Link to={`/app/schedules/${s.id}/edit`} className="btn btn-sm btn-outline-primary"><i className="bi bi-pencil me-1" aria-hidden="true" />Edit</Link>
                    <button type="button" className="btn btn-sm btn-link details-toggle px-1" onClick={() => setOpenId(open ? null : s.id)} aria-expanded={open} aria-controls={`sch-dates-${s.id}`}>
                      {open ? 'Hide dates' : 'Upcoming dates'} <i className="bi bi-chevron-down" aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-danger ms-auto" onClick={() => setDeleting(s)} aria-label={`Delete schedule: ${describeFrequency(s)}`}><i className="bi bi-trash" aria-hidden="true" /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        </>
      ))}
      <ConfirmModal show={Boolean(deleting)} title="Delete this schedule?" message="Future deliveries from it will stop. Orders already created are not affected." confirmLabel="Delete" variant="danger" onConfirm={remove} onClose={() => setDeleting(null)} />
    </>
  );
}
