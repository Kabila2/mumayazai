import React from 'react';
import StarMark from './StarMark';
import './SkyConstellation.css';

/**
 * The learner's path through the core lessons, drawn as a constellation on the
 * home sky. Each lesson is a star: gold once finished (earned), outlined gold
 * for the one they are on now, a soft white point while still locked. A thin
 * line joins them in order — solid behind finished stars, dotted ahead.
 *
 * Every star is a real button (locked ones are disabled), so the picture is
 * also a way in. Still; nothing twinkles.
 */

// Positions in percent of the drawing area: a gentle zig-zag that rises
// from the first lesson to the last, like a path climbing into the sky.
const POINTS = [
  { x: 10, y: 72 },
  { x: 36, y: 40 },
  { x: 62, y: 60 },
  { x: 88, y: 22 }
];

const SkyConstellation = ({ steps = [], language = 'en', onSelect }) => {
  const ar = language === 'ar';
  const points = POINTS.slice(0, steps.length);

  return (
    <div className="sky-path" aria-label={ar ? 'طريق دروسك' : 'Your lesson path'} role="group">
      <svg className="sky-path-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {points.slice(1).map((point, i) => {
          const from = points[i];
          const done = steps[i]?.complete;
          return (
            <line
              key={i}
              x1={from.x} y1={from.y} x2={point.x} y2={point.y}
              className={done ? 'is-done' : 'is-ahead'}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>

      {steps.map((step, i) => {
        const state = step.complete ? 'done' : step.isNext ? 'current' : step.unlocked ? 'open' : 'locked';
        const name = ar ? step.titleAr : step.titleEn;
        const detail = step.complete
          ? (ar ? 'انتهيت منه' : 'Finished')
          : state === 'locked'
          ? (ar ? 'مقفل' : 'Locked')
          : `${step.percent}%`;
        return (
          <button
            key={step.id}
            type="button"
            className={`sky-star is-${state}`}
            style={{ insetInlineStart: `${points[i].x}%`, top: `${points[i].y}%` }}
            onClick={() => onSelect?.(step.id)}
            disabled={state === 'locked'}
            aria-label={`${name}, ${detail}`}
            aria-current={state === 'current' ? 'step' : undefined}
          >
            <span className="sky-star-mark" aria-hidden="true">
              {state === 'locked' ? <span className="sky-star-dot" /> : <StarMark size={state === 'open' ? 18 : 26} />}
            </span>
            <span className="sky-star-label" aria-hidden="true">
              <span className="sky-star-name">{name}</span>
              <span className="sky-star-detail">{detail}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default SkyConstellation;
