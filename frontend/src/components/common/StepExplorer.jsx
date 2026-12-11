// Clickable step-by-step explainer: a numbered list of steps on one side and
// the selected step's details on the other. Works with mouse, touch and the
// keyboard (arrow keys move between steps, as in a tab list).
// Used for "How it works" (landing) and "Our story" (About).
import { useRef, useState } from 'react';

export default function StepExplorer({ steps, label, idPrefix }) {
  const [active, setActive] = useState(0);
  const tabsRef = useRef([]);
  const step = steps[active];

  const select = (i) => {
    const next = (i + steps.length) % steps.length;
    setActive(next);
    tabsRef.current[next]?.focus();
  };
  const onKeyDown = (e) => {
    const moves = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (e.key in moves) { e.preventDefault(); select(active + moves[e.key]); }
    if (e.key === 'Home') { e.preventDefault(); select(0); }
    if (e.key === 'End') { e.preventDefault(); select(steps.length - 1); }
  };

  return (
    <div className="explorer">
      <ol className="explorer-list" role="tablist" aria-label={label} aria-orientation="vertical">
        {steps.map((s, i) => (
          <li key={s.title} role="presentation">
            <button type="button" role="tab" id={`${idPrefix}-tab-${i}`} aria-controls={`${idPrefix}-panel`} aria-selected={i === active}
              tabIndex={i === active ? 0 : -1} ref={(el) => { tabsRef.current[i] = el; }}
              className={`explorer-tab ${i < active ? 'is-past' : ''}`} onClick={() => setActive(i)} onKeyDown={onKeyDown}>
              <span className="explorer-num" aria-hidden="true">{i < active ? <i className="bi bi-check-lg" /> : i + 1}</span>
              <span className="min-w-0">
                <span className="explorer-title">{s.short || s.title}</span>
                {s.sub && <span className="explorer-sub">{s.sub}</span>}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="explorer-panel" role="tabpanel" id={`${idPrefix}-panel`} aria-labelledby={`${idPrefix}-tab-${active}`}>
        <div className="explorer-panel-body flex-grow-1" key={active}>
          <div className="d-flex align-items-center gap-3 mb-3">
            <span className="explorer-visual" aria-hidden="true"><i className={`bi bi-${step.icon}`} /></span>
            <div>
              <p className="small-caps mb-1">Step {active + 1} of {steps.length}</p>
              <h3 className="h4 fw-bold mb-0">{step.title}</h3>
            </div>
          </div>
          <p className="text-secondary">{step.text}</p>
          {step.points && (
            <ul className="explorer-points mb-0">
              {step.points.map((pt) => <li key={pt}><i className="bi bi-check-circle-fill" aria-hidden="true" /><span>{pt}</span></li>)}
            </ul>
          )}
        </div>
        <div className="mt-4">
          <div className="explorer-progress mb-3" aria-hidden="true"><span style={{ width: `${((active + 1) / steps.length) * 100}%` }} /></div>
          <div className="d-flex justify-content-between">
            <button type="button" className="btn btn-light" onClick={() => setActive(active - 1)} disabled={active === 0}>
              <i className="bi bi-arrow-left me-1" aria-hidden="true" />Previous
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setActive(active + 1)} disabled={active === steps.length - 1}>
              Next<i className="bi bi-arrow-right ms-1" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
