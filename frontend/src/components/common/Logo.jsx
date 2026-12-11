// MajiKaribu logo: a water drop with a small house ("Karibu" = welcome home).
export default function Logo({ size = 32, light = false, showText = true }) {
  const id = light ? 'mk-logo-light' : 'mk-logo';
  return (
    <span className="d-inline-flex align-items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#22c3e6" />
            <stop offset="1" stopColor={light ? '#ffffff' : '#0a4d8c'} stopOpacity={light ? 0.9 : 1} />
          </linearGradient>
        </defs>
        <path d="M32 4C32 4 10 28 10 42a22 22 0 0 0 44 0C54 28 32 4 32 4z" fill={`url(#${id})`} />
        <path d="M21 42l11-9 11 9v10H21z" fill={light ? '#0a4d8c' : '#fff'} />
        <rect x="29" y="44" width="6" height="8" fill={light ? '#22c3e6' : '#0a4d8c'} />
      </svg>
      {showText && (
        <span className={`fw-bold fs-5 ${light ? 'text-white' : 'text-primary'}`} style={{ letterSpacing: '-0.03em' }}>
          Maji<span className={light ? 'text-aqua' : 'text-aqua-dark'}>Karibu</span>
        </span>
      )}
    </span>
  );
}
