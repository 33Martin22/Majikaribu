// Discover verified shops near a chosen address/estate, with search,
// size and "open now" filter chips, and sorting.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AsyncState from '../../components/common/AsyncState';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import ShopCard from '../../components/shops/ShopCard';
import useAsync from '../../hooks/useAsync';
import useDeliveryLocation from '../../hooks/useDeliveryLocation';
import { shopService } from '../../services/shopService';
import { WATER_SIZES } from '../../utils/constants';
import { deliveryFee, distanceKm, isShopOpen } from '../../utils/pricing';

export default function ShopsPage() {
  const [search, setSearch] = useState('');
  const [size, setSize] = useState('');
  const [openNow, setOpenNow] = useState(false);
  const [sort, setSort] = useState('distance');
  const { location, options, selectedValue, selectByValue, isCustomer } = useDeliveryLocation();
  const { data: shops, loading, error, reload } = useAsync(() => shopService.list({ size }), [size], { initialData: [] });

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    const enriched = (shops || []).map((shop) => {
      const km = location ? distanceKm(location, shop) : null;
      const fee = deliveryFee(shop, km);
      return { ...shop, distance_km: km, delivery_fee: fee, in_range: km == null ? null : fee != null, is_open: isShopOpen(shop) };
    })
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.estate.toLowerCase().includes(q))
      .filter((s) => !openNow || s.is_open);
    const sorters = {
      distance: (a, b) => (a.in_range === false) - (b.in_range === false) || (a.distance_km ?? 99) - (b.distance_km ?? 99),
      rating: (a, b) => b.rating - a.rating,
      price: (a, b) => (a.starting_price ?? 9999) - (b.starting_price ?? 9999),
    };
    return enriched.sort(sorters[sort]);
  }, [shops, search, openNow, sort, location]);

  const clearFilters = () => { setSearch(''); setSize(''); setOpenNow(false); };

  return (
    <div className="container py-4">
      <PageHeader title="Find water near you" subtitle="Only shops whose licences we have checked are listed." />

      <div className="card p-3 mb-3">
        <div className="row g-2 align-items-end">
          <div className="col-md-5">
            <label htmlFor="deliver-to" className="form-label small">Deliver to</label>
            <select id="deliver-to" className="form-select" value={selectedValue} onChange={(e) => selectByValue(e.target.value)}>
              {!location && <option value="">Choose your estate…</option>}
              {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="col-md-4">
            <label htmlFor="shop-search" className="form-label small">Search</label>
            <div className="input-group">
              <span className="input-group-text bg-white"><i className="bi bi-search" aria-hidden="true" /></span>
              <input id="shop-search" className="form-control" placeholder="Shop name or estate" value={search} onChange={(e) => setSearch(e.target.value)} />
              {search && <button type="button" className="btn btn-outline-secondary" onClick={() => setSearch('')} aria-label="Clear search"><i className="bi bi-x-lg" /></button>}
            </div>
          </div>
          <div className="col-md-3">
            <label htmlFor="sort" className="form-label small">Sort by</label>
            <select id="sort" className="form-select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="distance">Nearest</option>
              <option value="rating">Top rated</option>
              <option value="price">Cheapest refill</option>
            </select>
          </div>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2 mt-3" role="group" aria-label="Filters">
          <span className="small text-secondary me-1">Size:</span>
          <button type="button" className="filter-chip" aria-pressed={size === ''} onClick={() => setSize('')}>Any</button>
          {WATER_SIZES.map((s) => (
            <button key={s} type="button" className="filter-chip" aria-pressed={size === String(s)} onClick={() => setSize(size === String(s) ? '' : String(s))}>{s} L</button>
          ))}
          <span className="vr mx-1 d-none d-sm-inline-block" />
          <button type="button" className="filter-chip" aria-pressed={openNow} onClick={() => setOpenNow((v) => !v)}><i className="bi bi-clock me-1" aria-hidden="true" />Open now</button>
        </div>
        {isCustomer && (
          <small className="text-secondary mt-2"><i className="bi bi-info-circle me-1" aria-hidden="true" />Delivery fees are worked out from your saved address. <Link to="/app/addresses">Manage addresses</Link></small>
        )}
      </div>

      <AsyncState loading={loading} error={error} onRetry={reload} />
      {!loading && !error && (
        results.length === 0 ? (
          <EmptyState icon="search" title="No shops match" text="Try another size, turn off “Open”, or clear the search." action={<button type="button" className="btn btn-outline-primary" onClick={clearFilters}>Clear filters</button>} />
        ) : (
          <>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <p className="small text-secondary mb-0" aria-live="polite">
                <strong className="text-body">{results.length}</strong> verified shop{results.length === 1 ? '' : 's'}{location && ` near ${location.label}`}
                {size && ` with ${size} L`}{openNow && ', open now'}
              </p>
              {(search || size || openNow) && <button type="button" className="btn btn-link btn-sm p-0" onClick={clearFilters}>Clear filters</button>}
            </div>
            <div className="row g-3">
              {results.map((shop) => <div className="col-sm-6 col-lg-4" key={shop.id}><ShopCard shop={shop} highlightSize={size} /></div>)}
            </div>
          </>
        )
      )}
    </div>
  );
}
