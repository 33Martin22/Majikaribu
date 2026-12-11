// Reads build-time settings from Vite env variables (see .env.example).
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

// Mock mode (offline sandbox) is ON unless explicitly turned off, so the
// app runs even without a backend. Set VITE_USE_MOCK=false in production.
export const USE_MOCK = String(import.meta.env.VITE_USE_MOCK ?? 'true').toLowerCase() !== 'false';
