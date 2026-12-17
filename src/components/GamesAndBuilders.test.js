/* eslint-disable testing-library/no-node-access, testing-library/no-container */
// These tests check visual STATES the learner sees — a phonetic line held back
// until the question is answered, the revealed right option, matched cards —
// which live in class names with no accessible-role equivalent, so they read
// the DOM directly.
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import ColorMatchingGame from './ColorMatchingGame';
import NumberLearningGame from './NumberLearningGame';
import MemoryGame from './MemoryGame';
import ArabicWordBuilder from './ArabicWordBuilder';
import LetterWordBuilder from './LetterWordBuilder';
import SentenceBuilder from './SentenceBuilder';

jest.mock('framer-motion', () => {
  const React = require('react');
  const strip = ({ initial, animate, exit, transition, whileTap, whileHover, layout, ...rest }) => rest;
  const cache = {};
  const motion = new Proxy({}, {
    get: (_, tag) => {
      if (!cache[tag]) cache[tag] = React.forwardRef((props, ref) => React.createElement(tag, { ...strip(props), ref }));
      return cache[tag];
    }
  });
  return { motion, AnimatePresence: ({ children }) => React.createElement(React.Fragment, null, children) };
});
// jsdom has no AudioContext; the chimes are not what these tests are about.
jest.mock('../utils/soundEffects', () => new Proxy({}, { get: (_, key) => (key === '__esModule' ? true : () => {}) }));

const EMAIL = 'sara@example.com';
const ENGLISH = { 'أحمر': 'Red', 'أزرق': 'Blue', 'أخضر': 'Green', 'أصفر': 'Yellow', 'بنفسجي': 'Purple', 'برتقالي': 'Orange', 'وردي': 'Pink', 'بني': 'Brown', 'أسود': 'Black', 'أبيض': 'White' };

beforeAll(() => {
  window.speechSynthesis = {
    getVoices: () => [], speak: jest.fn(), cancel: jest.fn(), pause: jest.fn(), resume: jest.fn(),
    addEventListener: jest.fn(), removeEventListener: jest.fn(), onvoiceschanged: null
  };
  window.SpeechSynthesisUtterance = function SpeechSynthesisUtterance(text) { this.text = text; };
});

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('stellar_session', JSON.stringify({ email: EMAIL }));
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

// One act per step: a clock that re-arms itself from an effect needs React to
// render between its ticks.
const tick = (ms, step = 250) => {
  for (let done = 0; done < ms; done += step) act(() => { jest.advanceTimersByTime(Math.min(step, ms - done)); });
};

describe('Color Matching on hard', () => {
  const answerRight = (container) => {
    const arabic = container.querySelector('.target-color-arabic').textContent;
    fireEvent.click(screen.getByRole('button', { name: ENGLISH[arabic] }));
  };

  test('the clock restarts after an answer given in the first second (it used to freeze at 10)', () => {
    const { container } = render(<ColorMatchingGame language="en" difficulty="hard" />);
    expect(screen.getByText('10s left')).toBeInTheDocument();
    answerRight(container);
    tick(1600);
    expect(screen.getByText('Round 2 of 15')).toBeInTheDocument();
    tick(3000);
    expect(screen.getByText('7s left')).toBeInTheDocument();
  });

  test('running out of time shows the right color, then moves on', () => {
    const { container } = render(<ColorMatchingGame language="en" difficulty="hard" />);
    tick(10000);
    expect(screen.getByText(/Time is up, this is/)).toBeInTheDocument();
    expect(container.querySelectorAll('.color-option.is-correct')).toHaveLength(1);
    tick(2600);
    expect(screen.getByText('Round 2 of 15')).toBeInTheDocument();
  });

  test('the end screen counts right-first-time rounds and lists the color that was missed', () => {
    const onSectionSelect = jest.fn();
    const { container } = render(<ColorMatchingGame language="en" difficulty="easy" onSectionSelect={onSectionSelect} />);
    for (let round = 0; round < 5; round += 1) {
      const arabic = container.querySelector('.target-color-arabic').textContent;
      if (round === 0) {
        const wrong = [...container.querySelectorAll('.color-option')].find((b) => b.getAttribute('aria-label') !== ENGLISH[arabic]);
        fireEvent.click(wrong);
      }
      answerRight(container);
      tick(1600);
    }
    expect(screen.getByText('4/5')).toBeInTheDocument();
    expect(container.querySelectorAll('.practise-item')).toHaveLength(1);
    // 5 per round + 15 for finishing, said once on the screen.
    expect(screen.getByText('+40 points')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Change level/ }));
    expect(onSectionSelect).toHaveBeenCalledWith('color-matching');
  });
});

test('Numbers on hard asks numbers up to 15', () => {
  const { container } = render(<NumberLearningGame language="en" difficulty="hard" />);
  const seen = new Set();
  for (let round = 0; round < 15; round += 1) {
    const count = container.querySelectorAll('.emoji-item').length;
    seen.add(count);
    const option = [...container.querySelectorAll('.number-option')].find((b) => b.querySelector('.option-numeral').firstChild.textContent === String(count));
    fireEvent.click(option);
    tick(1600);
  }
  // A full pass of 1–15: every number came up once.
  expect(Math.max(...seen)).toBe(15);
  expect(seen.size).toBe(15);
});

test('Memory Match shows Arabic word cards in the English interface too', () => {
  const { container } = render(<MemoryGame language="en" difficulty="easy" />);
  const words = [...container.querySelectorAll('.word-card .card-word')].map((w) => w.textContent);
  expect(words).toHaveLength(4);
  words.forEach((w) => expect(w).toMatch(/[؀-ۿ]/));
});

test('Word Builder: Hard + Animals opens a game (it crashed: no animal had 6+ letters)', () => {
  render(<ArabicWordBuilder language="en" />);
  fireEvent.click(screen.getByText('Hard'));
  fireEvent.click(screen.getByText('Animals'));
  expect(screen.getByText('Word 1 of 3')).toBeInTheDocument();
});

test('Letter Builder picks up at the first word not built yet', () => {
  localStorage.setItem(`stellar_letterbuilder_${EMAIL}`, JSON.stringify([0, 1, 2]));
  render(<LetterWordBuilder language="en" />);
  expect(screen.getByText('Word 4 of 16')).toBeInTheDocument();
  expect(screen.getByText('3 of 16 built')).toBeInTheDocument();
});

test('Sentence Builder: the last sentence opens the summary and the one celebration', () => {
  localStorage.setItem(`stellar_sentencebuilder_${EMAIL}`, JSON.stringify(Array.from({ length: 15 }, (_, i) => i)));
  const { container } = render(<SentenceBuilder language="en" />);
  expect(screen.getByText('Sentence 16 of 16')).toBeInTheDocument();
  // "أَكْتُبُ الدَّرْس": tap the two words in reading order, then Check.
  ['أَكْتُبُ', 'الدَّرْس'].forEach((word) => {
    fireEvent.click([...container.querySelectorAll('.available-words-container .sentence-chip')].find((b) => b.textContent === word));
  });
  fireEvent.click(screen.getByRole('button', { name: /Check/ }));
  expect(screen.getByText('You built all 16 sentences')).toBeInTheDocument();
  expect(document.querySelectorAll('.celebration-popup-overlay')).toHaveLength(1);
});
