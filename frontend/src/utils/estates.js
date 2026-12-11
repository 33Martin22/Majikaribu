// Approximate centre points of estates around Thika Road, Nairobi.
// Used to place addresses on the map when the customer picks an estate
// instead of sharing GPS location. (Real coordinates come from the browser's
// geolocation or a map picker later.)
export const ESTATES = [
  { name: 'Kahawa West', lat: -1.1857, lng: 36.9178 },
  { name: 'Kahawa Wendani', lat: -1.1790, lng: 36.9340 },
  { name: 'Githurai 44', lat: -1.2010, lng: 36.9135 },
  { name: 'Zimmerman', lat: -1.2076, lng: 36.8946 },
  { name: 'Roysambu', lat: -1.2187, lng: 36.8886 },
  { name: 'Kasarani', lat: -1.2235, lng: 36.9020 },
  { name: 'Mwiki', lat: -1.2105, lng: 36.9345 },
  { name: 'Thome', lat: -1.2105, lng: 36.8755 },
  { name: 'Garden Estate', lat: -1.2290, lng: 36.8700 },
  { name: 'Lucky Summer', lat: -1.2305, lng: 36.8935 },
];

export const findEstate = (name) => ESTATES.find((e) => e.name === name);
