// The three steps of ordering, shown at the top of the shop page and the
// checkout: 1 Choose water → 2 Delivery details → 3 Review and confirm.
// Earlier steps can be clicked to go back.
const STEPS = ['Choose water', 'Delivery details', 'Review and confirm'];

export default function OrderSteps({ current, onStepClick }) {
  return (
    <nav aria-label="Order progress" className="mb-3">
      <ol className="order-steps">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const state = n < current ? 'done' : n === current ? 'current' : 'todo';
          const content = (
            <>
              <span className="order-steps-dot" aria-hidden="true">{state === 'done' ? <i className="bi bi-check-lg" /> : n}</span>
              <span className="order-steps-label">{label}</span>
            </>
          );
          return (
            <li key={label} className={`order-steps-item is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              {state === 'done' && onStepClick
                ? <button type="button" className="order-steps-btn" onClick={() => onStepClick(n)}>{content}<span className="visually-hidden"> (completed, go back)</span></button>
                : <span className="order-steps-btn">{content}</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
