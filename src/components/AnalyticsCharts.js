import React, { useEffect, useRef, useState } from 'react';
import StarMark from './StarMark';
import './AnalyticsCharts.css';

/*
 * The progress page's data: one main chart (average test score per week, the
 * last 8 weeks) and, next to it, the four topics in the order they are
 * learned, each bar in its lesson's colour.
 *
 * Drawn as SVG sized to its container, so text stays crisp, the colors come
 * straight from the theme tokens (light, dark and high contrast all follow),
 * and the figures use the interface font with tabular numbers.
 *
 * The "skills radar" that used to sit here was removed: its five values were
 * not measured, they were the alphabet and colors percentages multiplied by
 * 0.8 and 0.9 and labelled Writing and Speaking.
 */

const translations = {
  en: {
    progressTrend: 'Progress trend',
    trendCaption: 'Average test score per week, last 8 weeks',
    topicPerformance: 'Topics',
    topicCaption: 'Share of each topic learned',
    noTrend: 'No tests in the last 8 weeks. After a test in Test yourself, its score appears here',
    tests: (n) => (n === 1 ? '1 test' : `${n} tests`),
    noTestWeek: 'No tests',
    weekOf: 'Week of',
    score: 'Average score',
    topics: { alphabet: 'Alphabet', colors: 'Colors', words: 'Words', sentences: 'Sentences' },
    done: 'Finished'
  },
  ar: {
    progressTrend: 'مسار التقدم',
    trendCaption: 'متوسط درجة الاختبار في كل أسبوع، آخر 8 أسابيع',
    topicPerformance: 'المواضيع',
    topicCaption: 'نسبة ما تعلّمته من كل موضوع',
    noTrend: 'لا اختبارات في آخر 8 أسابيع. بعد أول اختبار تظهر درجته هنا',
    tests: (n) => (n === 1 ? 'اختبار واحد' : n === 2 ? 'اختباران' : n <= 10 ? `${n} اختبارات` : `${n} اختبارًا`),
    noTestWeek: 'لا اختبارات',
    weekOf: 'أسبوع',
    score: 'متوسط الدرجة',
    topics: { alphabet: 'الحروف', colors: 'الألوان', words: 'الكلمات', sentences: 'الجمل' },
    done: 'مكتمل'
  }
};

const TOPIC_COLORS = {
  alphabet: '#8b5cf6',
  colors: '#ec4899',
  words: '#10b981',
  sentences: '#0ea5e9'
};

const HEIGHT = 280;
const PAD = { top: 16, right: 16, bottom: 32, left: 44 };

/* Monotone cubic path through points — smooth without overshooting 0–100. */
const smoothPath = (pts) => {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`;
  const n = pts.length;
  const dx = [];
  const m = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x);
    m.push((pts[i + 1].y - pts[i].y) / dx[i]);
  }
  const tan = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    tan.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  }
  tan.push(m[n - 2]);
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pts[i].x + h},${pts[i].y + tan[i] * h} ${pts[i + 1].x - h},${pts[i + 1].y - tan[i + 1] * h} ${pts[i + 1].x},${pts[i + 1].y}`;
  }
  return d;
};

const TrendChart = ({ points, t, locale }) => {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const measure = () => setWidth(Math.max(260, Math.round(el.clientWidth)));
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const step = points.length > 1 ? innerW / (points.length - 1) : 0;
  const xAt = (i) => PAD.left + step * i;
  const yAt = (v) => PAD.top + innerH - (v / 100) * innerH;
  const fmtDate = (iso) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' });

  // Weeks without a test break the line instead of dropping it to 0.
  const segments = [];
  let current = [];
  points.forEach((p, i) => {
    if (p.score === null) {
      if (current.length) segments.push(current);
      current = [];
    } else {
      current.push({ x: xAt(i), y: yAt(p.score) });
    }
  });
  if (current.length) segments.push(current);

  const hasData = points.some((p) => p.score !== null);
  const lastIdx = points.reduce((acc, p, i) => (p.score !== null ? i : acc), -1);
  const narrow = width < 420;
  const hovered = hover !== null ? points[hover] : null;

  return (
    <div className="trend-wrap" ref={wrapRef} onMouseLeave={() => setHover(null)}>
      <svg
        className="trend-svg"
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        aria-hidden="true"
        focusable="false"
      >
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line className="trend-grid" x1={PAD.left} x2={width - PAD.right} y1={yAt(v)} y2={yAt(v)} />
            <text className="trend-tick" x={PAD.left - 8} y={yAt(v) + 4} textAnchor="end">{v}%</text>
          </g>
        ))}

        {points.map((p, i) => ((!narrow || i % 2 === 1) ? (
          <text key={p.start} className="trend-tick" x={xAt(i)} y={HEIGHT - 8} textAnchor="middle">
            {fmtDate(p.start)}
          </text>
        ) : null))}

        {hovered && (
          <line className="trend-guide" x1={xAt(hover)} x2={xAt(hover)} y1={PAD.top} y2={PAD.top + innerH} />
        )}

        {segments.map((seg, i) => (
          <path key={i} className="trend-line" d={smoothPath(seg)} />
        ))}

        {points.map((p, i) => (p.score === null ? null : (
          <circle
            key={p.start}
            className={`trend-dot ${i === lastIdx ? 'latest' : ''} ${i === hover ? 'hover' : ''}`}
            cx={xAt(i)}
            cy={yAt(p.score)}
            r={i === lastIdx || i === hover ? 5 : 3.5}
          />
        )))}

        {lastIdx >= 0 && hover === null && (
          <text
            className="trend-value"
            x={xAt(lastIdx)}
            y={yAt(points[lastIdx].score) - 12}
            textAnchor={lastIdx === points.length - 1 ? 'end' : 'middle'}
          >
            {points[lastIdx].score}%
          </text>
        )}

        {/* Hover targets, one column per week */}
        {points.map((p, i) => (
          <rect
            key={`hit-${p.start}`}
            className="trend-hit"
            x={xAt(i) - Math.max(step, 24) / 2}
            y={PAD.top}
            width={Math.max(step, 24)}
            height={innerH}
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>

      {!hasData && <p className="trend-empty"><span>{t.noTrend}</span></p>}

      {hovered && (() => {
        // Above the point, or below it when the point is near the top edge
        const y = hovered.score !== null ? yAt(hovered.score) : PAD.top + innerH / 2;
        const below = y < 96;
        return (
          <div
            className={`trend-tooltip ${below ? 'below' : 'above'}`}
            style={{
              left: Math.min(Math.max(xAt(hover), 76), width - 76),
              top: below ? y + 14 : y - 14
            }}
          >
            <div className="trend-tooltip-date">{t.weekOf} {fmtDate(hovered.start)}</div>
            <div className="trend-tooltip-value">
              {hovered.score !== null ? `${hovered.score}%` : '—'}
            </div>
            <div className="trend-tooltip-meta">
              {hovered.count ? t.tests(hovered.count) : t.noTestWeek}
            </div>
          </div>
        );
      })()}

      {/* The same numbers as a table for screen readers */}
      <table className="mz-visually-hidden-table">
        <caption>{t.trendCaption}</caption>
        <thead>
          <tr><th scope="col">{t.weekOf}</th><th scope="col">{t.score}</th></tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.start}>
              <td>{fmtDate(p.start)}</td>
              <td>{p.score !== null ? `${p.score}%` : t.noTestWeek}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const AnalyticsCharts = ({ data, language = 'en' }) => {
  const t = translations[language] || translations.en;
  const locale = language === 'ar' ? 'ar-u-nu-latn' : 'en-GB';

  const trend = data?.progressTrend || [];
  // In the order they are learned, each in its lesson's colour (the same
  // colour as its tile on the home page and in the Learn hub)
  const topics = data?.topicScores || [];

  return (
    <div className="analytics-charts">
      <div className="chart-container chart-main">
        <div className="chart-head">
          <h3 className="chart-title">{t.progressTrend}</h3>
          <p className="chart-caption">{t.trendCaption}</p>
        </div>
        <TrendChart points={trend} t={t} locale={locale} />
      </div>

      <div className="chart-container chart-side">
        <div className="chart-head">
          <h3 className="chart-title">{t.topicPerformance}</h3>
          <p className="chart-caption">{t.topicCaption}</p>
        </div>
        <ol className="topic-rank">
          {topics.map((topic) => {
            const name = t.topics[topic.id] || topic.id;
            const finished = topic.score >= 100;
            return (
              <li key={topic.id} className="topic-row">
                <div className="topic-line">
                  <span className="topic-name">{name}</span>
                  <span className="topic-value">
                    {finished && <StarMark size={14} className="topic-star" title={t.done} />}
                    {topic.score}%
                  </span>
                </div>
                <div
                  className="topic-track"
                  role="progressbar"
                  aria-label={name}
                  aria-valuenow={topic.score}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="topic-fill"
                    style={{
                      width: `${Math.min(100, Math.max(0, topic.score))}%`,
                      background: TOPIC_COLORS[topic.id] || 'var(--mz-accent)'
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
};

export default AnalyticsCharts;
