// Small SVG illustration of a water bottle, sized by litres. Used instead of
// photos so every shop and product looks consistent and loads instantly.
// variant: "refill" (water only) or "new" (comes with a new bottle).
const SHAPES = {
  // [body width, body height, neck width] in a 100 × 120 box
  small: [46, 56, 18],   // 5 L
  medium: [56, 70, 20],  // 10 L
  large: [66, 86, 22],   // 18.9–20 L
};

export default function BottleArt({ litres, variant = 'refill', size = 72, className = '' }) {
  const [w, h, neck] = litres <= 5 ? SHAPES.small : litres <= 10 ? SHAPES.medium : SHAPES.large;
  const x = (100 - w) / 2;
  const y = 116 - h;
  const fill = variant === 'new' ? '#0a4d8c' : '#22c3e6';
  return (
    <svg className={className} width={size} height={size * 1.2} viewBox="0 0 100 120" aria-hidden="true" focusable="false">
      <rect x={(100 - neck) / 2} y={y - 14} width={neck} height="10" rx="3" fill="#0a4d8c" />
      <rect x={(100 - neck) / 2 + 2} y={y - 6} width={neck - 4} height="8" fill="#cfe8f3" />
      <rect x={x} y={y} width={w} height={h} rx="12" fill="#e9f7fc" stroke="#9fd8ea" strokeWidth="2" />
      <rect x={x + 3} y={y + h * 0.28} width={w - 6} height={h * 0.72 - 3} rx="9" fill={fill} opacity={variant === 'new' ? 0.85 : 0.75} />
      <rect x={x + 7} y={y + 8} width="5" height={h - 20} rx="2.5" fill="#fff" opacity="0.6" />
      <text x="50" y={y + h * 0.66} textAnchor="middle" fontSize={litres >= 18 ? 15 : 13} fontWeight="800" fill="#fff" fontFamily="inherit">{litres}L</text>
      {variant === 'new' && (
        <g>
          <circle cx={x + w - 2} cy={y + 4} r="11" fill="#0e8040" stroke="#fff" strokeWidth="2" />
          <path d={`M${x + w - 7} ${y + 4} l3.5 3.5 l6 -7`} stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}
