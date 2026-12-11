// Small helpers shared by the service files.
import { USE_MOCK } from './config';

/** Choose the mock or real implementation of a service once, at startup. */
export const pick = (mockImpl, realImpl) => (USE_MOCK ? mockImpl : realImpl);

/** DRF paginated responses look like { count, results }. Return the list either way. */
export const unwrap = (data) => (Array.isArray(data) ? data : data?.results ?? []);
