// Where should we measure distance from when listing shops?
// - Logged-in customer: one of their saved addresses (default first).
// - Guest: an estate they pick.
// The choice is remembered in localStorage.
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { addressService } from '../services/addressService';
import { ESTATES, findEstate } from '../utils/estates';
import { ROLES } from '../utils/constants';

const KEY = 'mk_location_choice';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

export default function useDeliveryLocation() {
  const { user } = useAuth();
  const isCustomer = user?.role === ROLES.CUSTOMER;
  const [addresses, setAddresses] = useState([]);
  const [choice, setChoice] = useState(read);

  useEffect(() => {
    if (!isCustomer) return;
    addressService.list().then(setAddresses).catch(() => setAddresses([]));
  }, [isCustomer]);

  const choose = useCallback((value) => {
    setChoice(value);
    localStorage.setItem(KEY, JSON.stringify(value));
  }, []);

  let location = null;
  if (isCustomer && addresses.length) {
    const picked = choice?.type === 'address' && addresses.find((a) => a.id === choice.id);
    const address = picked || addresses.find((a) => a.is_default) || addresses[0];
    location = { type: 'address', id: address.id, label: `${address.label} · ${address.estate}`, lat: address.lat, lng: address.lng, address };
  } else if (choice?.type === 'estate' && findEstate(choice.name)) {
    const e = findEstate(choice.name);
    location = { type: 'estate', id: e.name, label: e.name, lat: e.lat, lng: e.lng };
  }

  const options = isCustomer && addresses.length
    ? addresses.map((a) => ({ value: `address:${a.id}`, label: `${a.label} · ${a.estate}` }))
    : ESTATES.map((e) => ({ value: `estate:${e.name}`, label: e.name }));

  const selectByValue = (value) => {
    const [type, id] = value.split(':');
    if (!type) return choose(null);
    return choose(type === 'address' ? { type, id: Number(id) } : { type, name: id });
  };

  return { location, options, selectedValue: location ? `${location.type}:${location.id}` : '', selectByValue, addresses, isCustomer };
}
