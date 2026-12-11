// Tells the owner why customers can or can't see their shop.
import { Link } from 'react-router-dom';

export default function VerificationBanner({ shop, showLink = true }) {
  if (!shop || shop.verification_status === 'verified') return null;
  const rejected = shop.verification_status === 'rejected';
  return (
    <div className={`alert ${rejected ? 'alert-danger' : 'alert-warning'} d-flex flex-wrap gap-2 align-items-center justify-content-between`}>
      <span>
        <i className={`bi bi-${rejected ? 'x-octagon' : 'hourglass-split'} me-2`} />
        {rejected
          ? <>Verification rejected: {shop.rejection_reason} Customers can’t see your shop until you fix this.</>
          : <>Your shop is waiting for verification. Customers will see it once our team has checked your licences.</>}
      </span>
      {showLink && <Link to="/shop/profile" className={`btn btn-sm ${rejected ? 'btn-danger' : 'btn-warning'}`}>{rejected ? 'Upload new documents' : 'View documents'}</Link>}
    </div>
  );
}
