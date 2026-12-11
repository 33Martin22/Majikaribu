// Seed data for the offline sandbox (VITE_USE_MOCK=true). Names, estates and
// prices are realistic but invented. Timestamps are generated relative to
// "now" so there are always orders from today.
//
// SANDBOX ONLY: these accounts exist only in the browser's localStorage while
// VITE_USE_MOCK=true. They are never sent to, or created on, the real backend.
export const SANDBOX_PASSWORD = 'maji1234';

const user = (id, role, first_name, last_name, phone, joined = '2026-09-01T08:00:00Z') => ({
  id, role, first_name, last_name, phone, password: SANDBOX_PASSWORD, date_joined: joined,
  email: `${first_name.toLowerCase()}@example.com`,
});

export const seedUsers = [
  user(1, 'customer', 'Wanjiku', 'Kamau', '254712345678', '2026-10-02T08:00:00Z'),
  user(2, 'shop_owner', 'Otieno', 'Ouma', '254722111222', '2026-09-15T08:00:00Z'),
  user(3, 'rider', 'Brian', 'Mwangi', '254733444555', '2026-09-20T08:00:00Z'),
  user(4, 'customer', 'Achieng', 'Odhiambo', '254711222333', '2026-11-11T08:00:00Z'),
  user(5, 'shop_owner', 'Mercy', 'Njeri', '254722000005'),
  user(6, 'shop_owner', 'Hassan', 'Ali', '254722000006'),
  user(7, 'shop_owner', 'Joseph', 'Kiprono', '254722000007'),
  user(8, 'shop_owner', 'Lucy', 'Wairimu', '254722000008'),
  user(9, 'shop_owner', 'Peter', 'Mutua', '254722000009'),
  user(10, 'shop_owner', 'Esther', 'Chebet', '254722000010'),
  user(11, 'shop_owner', 'Daniel', 'Kariuki', '254722000011'),
  user(12, 'rider', 'Kevin', 'Omondi', '254733000012'),
  user(13, 'rider', 'Faith', 'Akinyi', '254733000013'),
  user(14, 'customer', 'Grace', 'Wambui', '254711000014', '2026-10-20T08:00:00Z'),
  user(15, 'customer', 'Samuel', 'Kimani', '254711000015', '2026-11-01T08:00:00Z'),
  user(16, 'customer', 'Bidii', 'Office', '254711000016', '2026-10-05T08:00:00Z'),
];

// Quick sign-in accounts offered by the sandbox tools panel.
export const SANDBOX_ACCOUNTS = [
  { role: 'customer', email: seedUsers[0].email, label: 'Customer', name: 'Wanjiku', icon: 'person' },
  { role: 'shop_owner', email: seedUsers[1].email, label: 'Shop owner', name: 'Otieno', icon: 'shop' },
  { role: 'rider', email: seedUsers[2].email, label: 'Rider', name: 'Brian', icon: 'bicycle' },
];

const shop = (id, owner_id, name, estate, lat, lng, extra = {}) => ({
  id, owner_id, name, estate, lat, lng,
  description: `Clean, UV-treated and reverse-osmosis purified drinking water in ${estate}.`,
  address: `Shop ${id + 3}, Main stage, ${estate}`,
  phone: `2547220000${String(id).padStart(2, '0')}`,
  opening_time: '07:00', closing_time: '20:00',
  delivery_base_fee: 30, delivery_base_km: 1, delivery_fee_per_km: 20, delivery_radius_km: 5,
  till_number: String(5100000 + id * 1371),
  verification_status: 'verified', rejection_reason: '',
  rating: 4.5, reviews_count: 40,
  documents: [
    { type: 'Public health certificate', file: 'health-certificate.pdf', uploaded_at: '2026-09-16T09:00:00Z' },
    { type: 'KEBS water quality report', file: 'kebs-report.pdf', uploaded_at: '2026-09-16T09:00:00Z' },
    { type: 'KRA excise licence', file: 'excise-licence.pdf', uploaded_at: '2026-09-16T09:00:00Z' },
  ],
  created_at: '2026-09-16T09:00:00Z',
  ...extra,
});

export const seedShops = [
  shop(1, 2, 'Kahawa Pure Water', 'Kahawa West', -1.1849, 36.9192, { rating: 4.8, reviews_count: 126, opening_time: '06:30', closing_time: '21:00' }),
  shop(2, 5, 'Zimmerman Springs', 'Zimmerman', -1.2069, 36.8960, { rating: 4.6, reviews_count: 88, delivery_base_fee: 40 }),
  shop(3, 6, 'Roysambu AquaFresh', 'Roysambu', -1.2179, 36.8897, { rating: 4.4, reviews_count: 51, delivery_radius_km: 4 }),
  shop(4, 7, 'Githurai Crystal Drops', 'Githurai 44', -1.2016, 36.9121, { rating: 4.7, reviews_count: 97, delivery_fee_per_km: 15 }),
  shop(5, 8, 'Kasarani Blue Wave', 'Kasarani', -1.2228, 36.9031, { rating: 4.3, reviews_count: 33, opening_time: '08:00', closing_time: '19:00' }),
  shop(6, 9, 'Wendani Fountain Refill', 'Kahawa Wendani', -1.1796, 36.9331, { rating: 4.5, reviews_count: 62, delivery_base_km: 1.5 }),
  shop(7, 10, 'Thome Pure Refill', 'Thome', -1.2101, 36.8762, { verification_status: 'pending', rating: 0, reviews_count: 0 }),
  shop(8, 11, 'Mwiki Fresh Point', 'Mwiki', -1.2099, 36.9338, { verification_status: 'rejected', rejection_reason: 'Health certificate expired in August 2026. Upload the renewed certificate.', rating: 0, reviews_count: 0 }),
];

// Prices per shop: [size, water_price, bottle_price, available]
const PRICE_TABLE = {
  1: [[5, 50, 150, true], [10, 100, 250, true], [18.9, 180, 450, true], [20, 200, 500, true]],
  2: [[5, 60, 160, true], [10, 110, 260, true], [20, 220, 520, true]],
  3: [[5, 50, 150, true], [10, 90, 240, true], [18.9, 170, 430, false], [20, 190, 480, true]],
  4: [[5, 45, 140, true], [10, 90, 240, true], [20, 180, 480, true]],
  5: [[10, 100, 260, true], [18.9, 190, 460, true], [20, 210, 500, true]],
  6: [[5, 55, 150, true], [10, 100, 250, true], [20, 200, 500, false]],
  7: [[5, 50, 150, true], [20, 200, 500, true]],
  8: [[20, 170, 450, true]],
};

export const seedProducts = Object.entries(PRICE_TABLE).flatMap(([shopId, rows]) =>
  rows.map(([size, water, bottle, available]) => ({
    shop_id: Number(shopId),
    name: `${size} L drinking water`,
    size_litres: size,
    water_price: water,
    bottle_price: bottle,
    is_available: available,
    bottles_in_stock: available ? 12 : 0,
    description: size >= 18.9
      ? 'Dispenser-size bottle for homes and offices. Purified by reverse osmosis, UV treated and sealed.'
      : 'Handy size for small households and travel. Purified by reverse osmosis, UV treated and sealed.',
  })),
).map((p, index) => ({ id: index + 1, ...p }));

export const seedRiders = [
  { id: 1, user_id: 3, shop_id: 1, vehicle: 'Motorbike KMEX 214B', is_active: true },
  { id: 2, user_id: 12, shop_id: 1, vehicle: 'Bicycle', is_active: true },
  { id: 3, user_id: 13, shop_id: 1, vehicle: 'Motorbike KMFA 091C', is_active: false },
];

export const seedAddresses = [
  { id: 1, customer_id: 1, label: 'Home', estate: 'Kahawa West', building: 'Jamii Apartments, Block C', house_no: 'C12', landmark: 'Opposite Naivas Kahawa West', lat: -1.1871, lng: 36.9221, is_default: true },
  { id: 2, customer_id: 1, label: 'Office', estate: 'Roysambu', building: 'Lumumba Drive Plaza, 2nd floor', house_no: 'Room 4', landmark: 'Behind TRM mall', lat: -1.2192, lng: 36.8899, is_default: false },
  { id: 3, customer_id: 4, label: 'Home', estate: 'Githurai 44', building: 'Mama Ngina Flats', house_no: 'B7', landmark: 'Near Githurai market', lat: -1.2003, lng: 36.9140, is_default: true },
  { id: 4, customer_id: 14, label: 'Home', estate: 'Kahawa Wendani', building: 'Wendani Court', house_no: '14', landmark: 'Next to KU gate C', lat: -1.1810, lng: 36.9300, is_default: true },
  { id: 5, customer_id: 15, label: 'Home', estate: 'Kahawa West', building: 'Kamakis Flats', house_no: 'A3', landmark: 'Near the chief’s camp', lat: -1.1833, lng: 36.9150, is_default: true },
  { id: 6, customer_id: 16, label: 'Office', estate: 'Kahawa West', building: 'Bidii House', house_no: 'Ground floor', landmark: 'Next to Equity agent', lat: -1.1862, lng: 36.9210, is_default: true },
];

export const seedSchedules = [
  { id: 1, customer_id: 1, shop_id: 1, address_id: 1, frequency: 'weekly', weekdays: ['Mon', 'Thu'], day_of_month: null,
    time_slot: '07:00-09:00', items: [{ product_id: 4, quantity: 2, with_bottle: false }],
    start_date: '2026-11-02', end_date: null, is_active: true, created_at: '2026-11-01T10:00:00Z' },
  { id: 2, customer_id: 1, shop_id: 1, address_id: 2, frequency: 'monthly', weekdays: [], day_of_month: 1,
    time_slot: '09:00-12:00', items: [{ product_id: 3, quantity: 4, with_bottle: false }],
    start_date: '2026-11-01', end_date: null, is_active: false, created_at: '2026-10-25T10:00:00Z' },
];

// Seed orders are described compactly, then expanded (prices, timeline,
// payments) by mockDb.buildOrderFromSpec so the numbers always add up.
// hoursAgo = when the order was placed.
export const seedOrderSpecs = [
  { customer_id: 1, address_id: 1, hoursAgo: 0.6, status: 'out_for_delivery', rider_user_id: 3, items: [[4, 2, false]], timing: 'on_delivery', notes: 'Call when at the gate.' },
  { customer_id: 4, address_id: 3, hoursAgo: 0.2, status: 'pending', items: [[4, 1, true], [1, 2, false]], timing: 'on_delivery' },
  { customer_id: 14, address_id: 4, hoursAgo: 0.4, status: 'pending', items: [[3, 2, false]], timing: 'on_delivery' },
  { customer_id: 15, address_id: 5, hoursAgo: 0.9, status: 'accepted', items: [[4, 1, false]], timing: 'pay_now' },
  { customer_id: 16, address_id: 6, hoursAgo: 1.3, status: 'ready', rider_user_id: 3, items: [[3, 4, false]], timing: 'on_delivery', notes: 'Deliver to reception.' },
  { customer_id: 4, address_id: 3, hoursAgo: 3, status: 'delivered', rider_user_id: 3, items: [[4, 2, false]], timing: 'on_delivery', paymentFailed: true },
  { customer_id: 14, address_id: 4, hoursAgo: 5, status: 'paid', rider_user_id: 12, items: [[4, 2, false]], timing: 'on_delivery' },
  { customer_id: 1, address_id: 1, hoursAgo: 26, status: 'paid', rider_user_id: 3, items: [[4, 2, false]], timing: 'on_delivery', schedule_id: 1 },
  { customer_id: 16, address_id: 6, hoursAgo: 30, status: 'paid', rider_user_id: 12, items: [[3, 4, false], [1, 2, false]], timing: 'on_delivery' },
  { customer_id: 15, address_id: 5, hoursAgo: 50, status: 'rejected', items: [[2, 1, false]], timing: 'on_delivery', reason: 'Out of 10 L bottles today.' },
  { customer_id: 1, address_id: 2, hoursAgo: 75, status: 'paid', rider_user_id: 3, items: [[3, 2, false]], timing: 'on_delivery' },
  { customer_id: 1, address_id: 1, hoursAgo: 98, status: 'cancelled', items: [[4, 1, false]], timing: 'on_delivery', reason: 'Ordered by mistake.' },
  { customer_id: 14, address_id: 4, hoursAgo: 120, status: 'failed_delivery', rider_user_id: 12, items: [[4, 1, false]], timing: 'on_delivery', reason: 'Customer not at home, phone off.' },
  { customer_id: 1, address_id: 1, hoursAgo: 170, status: 'paid', rider_user_id: 3, items: [[4, 2, false]], timing: 'on_delivery', schedule_id: 1 },
  { customer_id: 4, address_id: 3, hoursAgo: 200, status: 'paid', rider_user_id: 12, items: [[4, 1, true]], timing: 'pay_now' },
  { customer_id: 16, address_id: 6, hoursAgo: 240, status: 'paid', rider_user_id: 3, items: [[3, 4, false]], timing: 'on_delivery' },
  { customer_id: 1, address_id: 1, hoursAgo: 340, status: 'paid', rider_user_id: 3, items: [[4, 1, true], [1, 1, true]], timing: 'pay_now' },
  { customer_id: 15, address_id: 5, hoursAgo: 400, status: 'paid', rider_user_id: 12, items: [[4, 1, true]], timing: 'pay_now' },
  // Orders at other shops, so customers see variety (shop_id overrides default 1)
  { shop_id: 4, customer_id: 1, address_id: 1, hoursAgo: 500, status: 'paid', items: [[14, 1, false]], timing: 'on_delivery' },
];
