import React from 'react';
import './LessonArt.css';

/**
 * The top strip of a tile: a little exercise-book page showing the activity's
 * own material — the letters for Alphabet, real swatches for Colors, a picture
 * word for Words — instead of a coloured icon square. A child sees what is
 * inside before opening it, and no two tiles look alike.
 *
 * Purely decorative (aria-hidden): the tile's title and description carry the
 * meaning for screen readers. Everything is static.
 *
 * `id` is a section id (alphabet, colors, …) or a Test Yourself quiz type id
 * (multiple-choice, scrambled-letters, …). Unknown ids render nothing, so the
 * caller can fall back to its icon.
 */

const Ar = ({ children, className = '' }) => (
  <span className={`lesson-art-ar mz-arabic-display ${className}`} lang="ar" dir="rtl">{children}</span>
);

const Tiles = ({ letters, gapAt = -1 }) => (
  <span className="lesson-art-tiles" dir="rtl">
    {letters.map((letter, i) => (
      i === gapAt
        ? <span key={i} className="lesson-art-tile is-empty" />
        : <span key={i} className="lesson-art-tile"><Ar>{letter}</Ar></span>
    ))}
  </span>
);

const SWATCHES = ['#d94848', '#f2b632', '#3a9d5d', '#3b6fd6', '#2b2620'];

const ART = {
  alphabet: () => <Ar className="is-large">أ ب ت</Ar>,

  colors: () => (
    <span className="lesson-art-swatches">
      {SWATCHES.map((c) => <span key={c} className="lesson-art-swatch" style={{ background: c }} />)}
    </span>
  ),

  words: () => (
    <span className="lesson-art-pair">
      <span className="lesson-art-emoji" aria-hidden="true">🦁</span>
      <Ar className="is-large">أسد</Ar>
    </span>
  ),

  sentences: () => <Ar className="is-medium">أنا بخير</Ar>,

  handwriting: () => (
    <svg className="lesson-art-svg" viewBox="0 0 120 64" aria-hidden="true">
      <line x1="8" y1="46" x2="112" y2="46" className="lesson-art-guide" />
      <text x="56" y="46" textAnchor="middle" className="lesson-art-trace mz-arabic-display" fontSize="64">ب</text>
      <path d="M92 26 l14 -14" className="lesson-art-pencil" />
    </svg>
  ),

  story: () => <Ar className="is-medium">كان يا ما كان</Ar>,

  drawing: () => (
    <svg className="lesson-art-svg" viewBox="0 0 120 64" aria-hidden="true">
      <path d="M14 46 C 30 14, 46 14, 58 36 S 84 58, 104 22" className="lesson-art-stroke" style={{ stroke: '#3b6fd6' }} />
      <path d="M20 54 C 40 40, 70 60, 98 46" className="lesson-art-stroke" style={{ stroke: '#d94848' }} />
      <circle cx="96" cy="16" r="6" fill="#f2b632" />
    </svg>
  ),

  homework: () => (
    <span className="lesson-art-list">
      {[true, true, false].map((done, i) => (
        <span key={i} className="lesson-art-list-row">
          <span className={`lesson-art-box ${done ? 'is-done' : ''}`} />
          <span className="lesson-art-line" style={{ width: `${[64, 48, 56][i]}%` }} />
        </span>
      ))}
    </span>
  ),

  quiz: () => (
    <span className="lesson-art-options">
      <span className="lesson-art-option"><Ar>ب</Ar></span>
      <span className="lesson-art-option is-right"><Ar>ت</Ar></span>
      <span className="lesson-art-option"><Ar>ث</Ar></span>
    </span>
  ),

  'multiple-choice': () => ART.quiz(),

  'scrambled-letters': () => <Tiles letters={['م', 'ل', 'ق']} />,

  wordbuilder: () => <Tiles letters={['ق', 'ل', 'م']} />,

  letterwordbuilder: () => <Tiles letters={['ب', 'ا', 'ب']} gapAt={1} />,

  sentencebuilder: () => (
    <span className="lesson-art-chips" dir="rtl">
      <span className="lesson-art-chip"><Ar>أنا</Ar></span>
      <span className="lesson-art-chip"><Ar>بخير</Ar></span>
    </span>
  ),

  matching: () => (
    <svg className="lesson-art-svg" viewBox="0 0 120 64" aria-hidden="true">
      <text x="22" y="24" textAnchor="middle" className="lesson-art-svg-ar mz-arabic-display" fontSize="18">قط</text>
      <text x="22" y="52" textAnchor="middle" className="lesson-art-svg-ar mz-arabic-display" fontSize="18">باب</text>
      <text x="98" y="24" textAnchor="middle" className="lesson-art-svg-en" fontSize="12">door</text>
      <text x="98" y="52" textAnchor="middle" className="lesson-art-svg-en" fontSize="12">cat</text>
      <path d="M38 20 L80 48" className="lesson-art-link" />
      <path d="M38 48 L80 20" className="lesson-art-link is-faint" />
    </svg>
  ),

  'fill-blanks': () => (
    <span className="lesson-art-pair" dir="rtl">
      <Ar className="is-medium">أنا</Ar>
      <span className="lesson-art-blank" />
    </span>
  ),

  recall: () => (
    <span className="lesson-art-cards">
      <span className="lesson-art-card"><Ar>بيت</Ar></span>
      <span className="lesson-art-card is-back" />
    </span>
  ),

  'memory-game': () => (
    <span className="lesson-art-grid">
      <span className="lesson-art-mini is-open"><span aria-hidden="true">🐱</span></span>
      <span className="lesson-art-mini" />
      <span className="lesson-art-mini is-open"><span aria-hidden="true">🐱</span></span>
      <span className="lesson-art-mini" />
      <span className="lesson-art-mini" />
      <span className="lesson-art-mini" />
    </span>
  ),

  'color-matching': () => (
    <span className="lesson-art-pair">
      <span className="lesson-art-swatch is-big" style={{ background: '#3b6fd6' }} />
      <Ar className="is-medium">أزرق</Ar>
    </span>
  ),

  'number-learning': () => (
    <span className="lesson-art-pair">
      <Ar className="is-large">٣</Ar>
      <span className="lesson-art-dots"><span /><span /><span /></span>
    </span>
  ),

  chat: () => (
    <span className="lesson-art-bubbles">
      <span className="lesson-art-bubble"><Ar>مرحبا</Ar></span>
      <span className="lesson-art-bubble is-reply"><span className="lesson-art-line" style={{ width: '70%' }} /></span>
    </span>
  ),

  progress: () => (
    <svg className="lesson-art-svg" viewBox="0 0 120 64" aria-hidden="true">
      <path d="M12 50 C 34 46, 46 30, 64 32 S 96 14, 108 12" className="lesson-art-stroke is-ink" />
      <circle cx="108" cy="12" r="4" className="lesson-art-dot" />
    </svg>
  )
};

/** Map tile ids that share a drawing. */
const ALIASES = {
  assistant: 'chat',
  'quick-review': 'recall',
  'unit-test': 'quiz'
};

export const hasLessonArt = (id) => Boolean(ART[ALIASES[id] || id]);

const LessonArt = ({ id, className = '' }) => {
  const draw = ART[ALIASES[id] || id];
  if (!draw) return null;
  return (
    <div className={`lesson-art ${className}`} aria-hidden="true">
      <span className="lesson-art-page">{draw()}</span>
    </div>
  );
};

export default LessonArt;
