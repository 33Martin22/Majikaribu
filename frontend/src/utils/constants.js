// Shared constants. Values match what the Django API will use, so the
// frontend and backend speak the same language.

export const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  SHOP_OWNER: 'shop_owner',
  RIDER: 'rider',
  ADMIN: 'admin',
});

export const ROLE_LABELS = {
  [ROLES.CUSTOMER]: 'Customer',
  [ROLES.SHOP_OWNER]: 'Shop owner',
  [ROLES.RIDER]: 'Rider',
  [ROLES.ADMIN]: 'Administrator',
};

// Where each role lands after logging in.
export const ROLE_HOME = {
  [ROLES.CUSTOMER]: '/app',
  [ROLES.SHOP_OWNER]: '/shop',
  [ROLES.RIDER]: '/rider',
  [ROLES.ADMIN]: '/unauthorized', // admins use Django Admin, not the React app
};

export const ORDER_STATUS = Object.freeze({
  AWAITING_PAYMENT: 'awaiting_payment', // pay-now orders, before M-Pesa confirms
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  PREPARING: 'preparing',
  READY: 'ready',
  OUT_FOR_DELIVERY: 'out_for_delivery',
  DELIVERED: 'delivered',
  PAID: 'paid',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  FAILED_DELIVERY: 'failed_delivery',
});

export const ORDER_STATUS_META = {
  awaiting_payment: { label: 'Awaiting payment', color: 'warning', icon: 'phone-vibrate' },
  pending: { label: 'Pending', color: 'warning', icon: 'hourglass-split' },
  accepted: { label: 'Accepted', color: 'info', icon: 'check2-circle' },
  preparing: { label: 'Preparing', color: 'info', icon: 'droplet-half' },
  ready: { label: 'Ready for pickup', color: 'primary', icon: 'box-seam' },
  out_for_delivery: { label: 'Out for delivery', color: 'primary', icon: 'bicycle' },
  delivered: { label: 'Delivered', color: 'secondary', icon: 'house-check' },
  paid: { label: 'Paid', color: 'success', icon: 'patch-check-fill' },
  rejected: { label: 'Rejected', color: 'danger', icon: 'x-circle' },
  cancelled: { label: 'Cancelled', color: 'dark', icon: 'slash-circle' },
  failed_delivery: { label: 'Delivery failed', color: 'danger', icon: 'exclamation-triangle' },
};

// payment_status on an Order
export const PAYMENT_STATUS_META = {
  unpaid: { label: 'Unpaid', color: 'secondary', icon: 'hourglass' },
  pending: { label: 'Awaiting PIN', color: 'warning', icon: 'phone-vibrate' },
  pending_verification: { label: 'Checking till payment', color: 'info', icon: 'search' },
  paid: { label: 'Paid', color: 'success', icon: 'patch-check-fill' },
  failed: { label: 'Payment failed', color: 'danger', icon: 'x-octagon' },
  refund_due: { label: 'Refund due', color: 'dark', icon: 'arrow-counterclockwise' },
};

// status of one Payment attempt
export const PAYMENT_ATTEMPT_META = {
  pending: { label: 'Waiting for PIN', color: 'warning' },
  success: { label: 'Successful', color: 'success' },
  failed: { label: 'Failed', color: 'danger' },
  timeout: { label: 'Timed out', color: 'secondary' },
  pending_verification: { label: 'Awaiting shop check', color: 'info' },
  rejected: { label: 'Code rejected', color: 'danger' },
};

export const PAYMENT_METHOD_LABELS = { stk_push: 'M-Pesa prompt', manual_till: 'Till number (manual)' };

export const PAYMENT_TIMING = { PAY_NOW: 'pay_now', ON_DELIVERY: 'on_delivery' };
export const PAYMENT_TIMING_LABELS = { pay_now: 'Paid before delivery', on_delivery: 'Pay on delivery' };

// Orders the customer can still cancel (default rule, Phase 0 section 8a)
export const CANCELLABLE_STATUSES = ['awaiting_payment', 'pending'];
// Orders still "in progress" for dashboards
export const ACTIVE_STATUSES = ['awaiting_payment', 'pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'delivered'];

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const TIME_SLOTS = ['07:00-09:00', '09:00-12:00', '12:00-15:00', '15:00-18:00', '18:00-20:00'];
export const MAX_STK_ATTEMPTS = 3;

export const WATER_SIZES = [5, 10, 18.9, 20];
