// Steps 2 and 3 of ordering (step 1 is choosing water on the shop page):
//   2. Delivery details: address, time, notes, M-Pesa number, when to pay
//   3. Review and confirm: everything on one screen, then place the order.
// New customers must pay now (trust rule); after one paid order they can
// choose Pay on delivery.
import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import AddressForm from '../../components/forms/AddressForm';
import OrderSteps from '../../components/orders/OrderSteps';
import PriceBreakdown from '../../components/orders/PriceBreakdown';
import { useAuth } from '../../context/AuthContext';
import { useOrderDraft } from '../../context/OrderDraftContext';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { addressService } from '../../services/addressService';
import { getErrorMessage } from '../../services/apiClient';
import { orderService } from '../../services/orderService';
import { TIME_SLOTS } from '../../utils/constants';
import { formatKES, formatPhone, toLocalISODate } from '../../utils/formatters';
import { isShopOpen, quoteOrder } from '../../utils/pricing';
import { validatePhone } from '../../utils/validators';

const todayISO = () => toLocalISODate();
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toLocalISODate(d); };

export default function CheckoutPage() {
  const { user } = useAuth();
  const { draft, count, clearDraft } = useOrderDraft();
  const [step, setStep] = useState(2);
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { data, setData, loading, error, reload } = useAsync(async () => {
    const [addresses, options] = await Promise.all([addressService.list(), orderService.paymentOptions()]);
    return { addresses, options };
  }, []);

  const [addressId, setAddressId] = useState(null);
  const [deliveryType, setDeliveryType] = useState('asap');
  const [scheduledDate, setScheduledDate] = useState(todayISO());
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[1]);
  const [phone, setPhone] = useState(formatPhone(user.phone));
  const [phoneError, setPhoneError] = useState('');
  const [timing, setTiming] = useState('on_delivery');
  const [notes, setNotes] = useState('');
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [serverError, setServerError] = useState('');
  const [placed, setPlaced] = useState(false); // stops the "nothing chosen" redirect after a successful order

  // Pick the default address once addresses load.
  useEffect(() => {
    if (data?.addresses?.length && !addressId) {
      // oxlint-disable-next-line react/set-state-in-effect
      setAddressId((data.addresses.find((a) => a.is_default) || data.addresses[0]).id);
    }
  }, [data, addressId]);

  if (!count) return placed ? null : <Navigate to="/shops" replace />;
  if (loading || error) return <AsyncState loading={loading} error={error} onRetry={reload} />;

  const { addresses, options } = data;
  const payOnDeliveryAllowed = options.pay_on_delivery_allowed;
  const effectiveTiming = payOnDeliveryAllowed ? timing : 'pay_now';
  const address = addresses.find((a) => a.id === addressId);
  const quote = quoteOrder(draft.shop, draft.items, address);
  const shopOpen = draft.shop.opening_time ? isShopOpen(draft.shop) : true;
  const effectiveDelivery = shopOpen ? deliveryType : 'scheduled';

  const saveAddress = async (form) => {
    setSavingAddress(true);
    try {
      const saved = await addressService.save(form);
      setData((d) => ({ ...d, addresses: [...d.addresses.map((a) => (saved.is_default ? { ...a, is_default: false } : a)), saved] }));
      setAddressId(saved.id);
      setShowAddressModal(false);
      showToast('Address saved');
    } catch (err) {
      showToast(getErrorMessage(err), 'danger');
    } finally {
      setSavingAddress(false);
    }
  };

  const detailsError = () => {
    if (!address) return 'Add a delivery address first.';
    if (quote.in_range === false) return `${draft.shop.name} doesn’t deliver to this address (${quote.distance_km} km away).`;
    return '';
  };

  const goToReview = () => {
    setServerError('');
    const pErr = validatePhone(phone);
    setPhoneError(pErr);
    const dErr = detailsError();
    if (pErr || dErr) { setServerError(dErr || 'Check your M-Pesa number.'); return; }
    setStep(3);
    window.scrollTo({ top: 0 });
  };

  const goToStep = (n) => {
    if (n === 1) navigate(`/shops/${draft.shop.id}`);
    else { setStep(n); window.scrollTo({ top: 0 }); }
  };

  const placeOrder = async () => {
    setServerError('');
    const dErr = detailsError();
    if (dErr || validatePhone(phone)) { setStep(2); setServerError(dErr || 'Check your M-Pesa number.'); return; }
    setPlacing(true);
    try {
      const order = await orderService.create({
        shop_id: draft.shop.id,
        address_id: address.id,
        items: draft.items.map((i) => ({ product_id: i.product.id, quantity: i.quantity, with_bottle: i.with_bottle })),
        delivery_type: effectiveDelivery,
        scheduled_date: effectiveDelivery === 'scheduled' ? scheduledDate : null,
        time_slot: effectiveDelivery === 'scheduled' ? timeSlot : null,
        mpesa_phone: phone,
        payment_timing: effectiveTiming,
        notes,
      });
      setPlaced(true);
      navigate(`/app/orders/${order.id}/confirmation`, { replace: true });
      clearDraft();
    } catch (err) {
      setServerError(getErrorMessage(err));
    } finally {
      setPlacing(false);
    }
  };

  return (
    <>
      <OrderSteps current={step} onStepClick={goToStep} />
      <PageHeader title={step === 2 ? 'Delivery details' : 'Review and confirm'} subtitle={`Your order from ${draft.shop.name}`} />
      {options.unpaid_order && (
        <div className="alert alert-danger">
          <i className="bi bi-exclamation-octagon me-2" />Order {options.unpaid_order.reference} was delivered but isn’t paid yet. Please <Link to={`/app/orders/${options.unpaid_order.id}`}>pay for it</Link> before ordering again.
        </div>
      )}
      {step === 2 ? (
      <div className="row g-4">
        <div className="col-lg-8 d-grid gap-3">
          {/* Address */}
          <section className="card p-3">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-bold mb-0"><i className="bi bi-geo-alt text-primary me-2" aria-hidden="true" />Delivery address</h2>
              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setShowAddressModal(true)}><i className="bi bi-plus me-1" />New address</button>
            </div>
            {addresses.length === 0 ? (
              <p className="text-secondary mb-0">You have no saved addresses yet. Add one to continue.</p>
            ) : (
              <div className="d-grid gap-2">
                {addresses.map((a) => (
                  <label key={a.id} className={`border rounded-3 p-3 d-flex gap-3 align-items-start ${a.id === addressId ? 'border-primary bg-aqua-soft' : ''}`} style={{ cursor: 'pointer' }}>
                    <input type="radio" className="form-check-input mt-1" name="address" checked={a.id === addressId} onChange={() => setAddressId(a.id)} />
                    <span>
                      <span className="fw-semibold">{a.label}</span>{a.is_default && <span className="badge bg-light text-dark ms-2">Default</span>}
                      <span className="d-block small">{a.building}, House {a.house_no}, {a.estate}</span>
                      <span className="d-block small text-secondary">{a.landmark}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
            {quote.in_range === false && <div className="alert alert-warning small mt-3 mb-0">This address is {quote.distance_km} km away. {draft.shop.name} delivers up to {draft.shop.delivery_radius_km} km.</div>}
          </section>

          {/* When */}
          <section className="card p-3">
            <h2 className="h6 fw-bold mb-3"><i className="bi bi-clock text-primary me-2" aria-hidden="true" />When</h2>
            <div className="btn-group mb-3" role="group" aria-label="Delivery time">
              <input type="radio" className="btn-check" id="when-asap" checked={effectiveDelivery === 'asap'} onChange={() => setDeliveryType('asap')} disabled={!shopOpen} />
              <label className="btn btn-outline-primary" htmlFor="when-asap"><i className="bi bi-lightning-charge me-1" />As soon as possible</label>
              <input type="radio" className="btn-check" id="when-later" checked={effectiveDelivery === 'scheduled'} onChange={() => setDeliveryType('scheduled')} />
              <label className="btn btn-outline-primary" htmlFor="when-later"><i className="bi bi-calendar-event me-1" />Choose a time</label>
            </div>
            {!shopOpen && <p className="small text-warning-emphasis">The shop is closed now, so choose a delivery time.</p>}
            {effectiveDelivery === 'scheduled' && (
              <div className="row g-2">
                <div className="col-sm-6">
                  <label htmlFor="sched-date" className="form-label small">Date</label>
                  <input id="sched-date" type="date" className="form-control" min={todayISO()} max={plusDays(7)} value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} />
                </div>
                <div className="col-sm-6">
                  <label htmlFor="sched-slot" className="form-label small">Time slot</label>
                  <select id="sched-slot" className="form-select" value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)}>
                    {TIME_SLOTS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>
            )}
            <label htmlFor="notes" className="form-label small mt-3">Notes for the rider (optional)</label>
            <input id="notes" className="form-control" maxLength={200} placeholder="e.g. Call when at the gate" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </section>

          {/* Payment */}
          <section className="card p-3">
            <h2 className="h6 fw-bold mb-3"><i className="bi bi-phone text-primary me-2" aria-hidden="true" />Payment</h2>
            <label htmlFor="mpesa-phone" className="form-label small">M-Pesa number</label>
            <input id="mpesa-phone" type="tel" className={`form-control mb-3 ${phoneError ? 'is-invalid' : ''}`} value={phone} onChange={(e) => { setPhone(e.target.value); setPhoneError(''); }} />
            {phoneError && <div className="invalid-feedback d-block mt-n2 mb-2">{phoneError}</div>}
            <div className="d-grid gap-2">
              <label className={`border rounded-3 p-3 d-flex gap-3 ${effectiveTiming === 'on_delivery' ? 'border-primary bg-aqua-soft' : ''} ${!payOnDeliveryAllowed ? 'opacity-50' : ''}`}>
                <input type="radio" className="form-check-input mt-1" name="timing" checked={effectiveTiming === 'on_delivery'} disabled={!payOnDeliveryAllowed} onChange={() => setTiming('on_delivery')} />
                <span>
                  <span className="fw-semibold">Pay on delivery</span>
                  <span className="d-block small text-secondary">The M-Pesa prompt comes when the rider hands over your water.</span>
                  {!payOnDeliveryAllowed && <span className="d-block small text-primary"><i className="bi bi-lock me-1" />Unlocks after your first paid order.</span>}
                </span>
              </label>
              <label className={`border rounded-3 p-3 d-flex gap-3 ${effectiveTiming === 'pay_now' ? 'border-primary bg-aqua-soft' : ''}`}>
                <input type="radio" className="form-check-input mt-1" name="timing" checked={effectiveTiming === 'pay_now'} onChange={() => setTiming('pay_now')} />
                <span>
                  <span className="fw-semibold">Pay now</span>
                  <span className="d-block small text-secondary">We send the M-Pesa prompt now. The shop starts once you’ve paid.</span>
                </span>
              </label>
            </div>
          </section>
        </div>

        <div className="col-lg-4">
          <div className="card p-3 position-sticky" style={{ top: 90 }}>
            <h2 className="h6 fw-bold">Your order</h2>
            <ul className="list-unstyled small mb-2">
              {draft.items.map((i) => <li key={i.key} className="d-flex justify-content-between"><span>{i.quantity} × {i.product.size_litres} L {i.with_bottle ? 'new bottle + water' : 'refill'}</span></li>)}
            </ul>
            <button type="button" className="btn btn-link btn-sm px-0 align-self-start mb-2" onClick={() => goToStep(1)}><i className="bi bi-pencil me-1" aria-hidden="true" />Change water</button>
            <PriceBreakdown water={quote.water_total} bottles={quote.bottle_total} delivery={quote.delivery_fee} distanceKm={quote.distance_km} total={quote.total}
              deliveryNote={!address ? 'Add an address' : quote.in_range === false ? 'Out of range' : undefined} />
            {serverError && <div className="alert alert-danger small mt-3 mb-0" role="alert">{serverError}</div>}
            <button type="button" className="btn btn-primary btn-lg w-100 mt-3" disabled={Boolean(options.unpaid_order)} onClick={goToReview}>
              Review order <i className="bi bi-arrow-right ms-1" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
      ) : (
      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card review-card">
            <section className="review-row">
              <div className="review-icon" aria-hidden="true"><i className="bi bi-droplet-fill" /></div>
              <div className="flex-grow-1">
                <p className="small-caps mb-1">Water from {draft.shop.name}</p>
                <ul className="list-unstyled mb-0">
                  {draft.items.map((i) => (
                    <li key={i.key} className="d-flex justify-content-between">
                      <span>{i.quantity} × {i.product.size_litres} L <span className="text-secondary">{i.with_bottle ? 'new bottle + water' : 'refill (swap your empty)'}</span></span>
                    </li>
                  ))}
                </ul>
              </div>
              <button type="button" className="btn btn-link btn-sm" onClick={() => goToStep(1)}>Change</button>
            </section>
            <section className="review-row">
              <div className="review-icon" aria-hidden="true"><i className="bi bi-geo-alt-fill" /></div>
              <div className="flex-grow-1">
                <p className="small-caps mb-1">Deliver to</p>
                <div className="fw-semibold">{address?.label}</div>
                <div className="small">{address && `${address.building}, House ${address.house_no}, ${address.estate}`}</div>
                {address?.landmark && <div className="small text-secondary">{address.landmark}</div>}
              </div>
              <button type="button" className="btn btn-link btn-sm" onClick={() => goToStep(2)}>Change</button>
            </section>
            <section className="review-row">
              <div className="review-icon" aria-hidden="true"><i className="bi bi-clock-fill" /></div>
              <div className="flex-grow-1">
                <p className="small-caps mb-1">When</p>
                <div>{effectiveDelivery === 'asap' ? 'As soon as possible' : `${new Date(`${scheduledDate}T00:00`).toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'short' })}, ${timeSlot}`}</div>
                {notes && <div className="small text-secondary">Note for the rider: “{notes}”</div>}
              </div>
              <button type="button" className="btn btn-link btn-sm" onClick={() => goToStep(2)}>Change</button>
            </section>
            <section className="review-row">
              <div className="review-icon" aria-hidden="true"><i className="bi bi-phone-fill" /></div>
              <div className="flex-grow-1">
                <p className="small-caps mb-1">Payment</p>
                <div className="fw-semibold">{effectiveTiming === 'pay_now' ? 'Pay now with M-Pesa' : 'M-Pesa on delivery'}</div>
                <div className="small text-secondary">Prompt sent to {phone}{effectiveTiming === 'on_delivery' ? ' when the rider hands over your water.' : ' as soon as you confirm.'}</div>
              </div>
              <button type="button" className="btn btn-link btn-sm" onClick={() => goToStep(2)}>Change</button>
            </section>
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card p-3 position-sticky" style={{ top: 90 }}>
            <h2 className="h6 fw-bold">Total</h2>
            <PriceBreakdown water={quote.water_total} bottles={quote.bottle_total} delivery={quote.delivery_fee} distanceKm={quote.distance_km} total={quote.total} />
            {serverError && <div className="alert alert-danger small mt-3 mb-0" role="alert">{serverError}</div>}
            <button type="button" className="btn btn-success btn-lg w-100 mt-3" disabled={placing || Boolean(options.unpaid_order)} onClick={placeOrder}>
              {placing && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
              {effectiveTiming === 'pay_now' ? `Pay ${formatKES(quote.total)} with M-Pesa` : 'Confirm order'}
            </button>
            <small className="text-secondary text-center mt-2">
              {effectiveTiming === 'pay_now' ? 'A PIN prompt will appear on your phone.' : 'You pay nothing until your water arrives.'}
            </small>
            <button type="button" className="btn btn-link btn-sm mt-1" onClick={() => goToStep(2)}><i className="bi bi-arrow-left me-1" aria-hidden="true" />Back to delivery details</button>
          </div>
        </div>
      </div>
      )}

      <Modal show={showAddressModal} title="New delivery address" onClose={() => setShowAddressModal(false)}>
        <AddressForm onSubmit={saveAddress} onCancel={() => setShowAddressModal(false)} busy={savingAddress} initial={{ is_default: addresses.length === 0 }} />
      </Modal>
    </>
  );
}
