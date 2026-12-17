/* eslint-disable testing-library/no-node-access, testing-library/no-container */
// These tests check visual STATES the learner sees — a phonetic line held back
// until the question is answered, the revealed right option, matched cards —
// which live in class names with no accessible-role equivalent, so they read
// the DOM directly.
import React from 'react';
import { render, screen, fireEvent, act, within } from '@testing-library/react';
import QuizCenter from './QuizCenter';

// Framer's animations wait on frames jsdom never paints; plain elements keep
// the screens in step with the clicks.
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
});

const renderQuiz = (props = {}) => render(
  <QuizCenter language="en" userEmail={EMAIL} userRole="student" onSectionSelect={jest.fn()} {...props} />
);

const buttonWithText = (text) => screen.getAllByRole('button').find((b) => b.textContent.trim() === text);
const learningPoints = (type) => {
  const stats = JSON.parse(localStorage.getItem('stellar_user_stats') || '{}')[EMAIL] || {};
  return (stats.learningActivities || {})[type] || 0;
};

test('a fresh learner sees the two generated tests locked, with a way to the lessons', () => {
  const onSectionSelect = jest.fn();
  renderQuiz({ onSectionSelect });
  const review = screen.getByText('Quick Review').closest('[role="button"]');
  const unit = screen.getByText('Unit Test').closest('[role="button"]');
  expect(review).toHaveAttribute('aria-disabled', 'true');
  expect(unit).toHaveAttribute('aria-disabled', 'true');
  expect(review).toHaveTextContent('you have 0');
  fireEvent.click(review);
  // Still on the list: a locked tile does not open.
  expect(screen.getByText('Test Yourself')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Go to the lessons'));
  expect(onSectionSelect).toHaveBeenCalledWith('learn');
});

test('multiple choice: a mixed run scores 60%, lists both misses with their answers, and pays once', () => {
  renderQuiz();
  fireEvent.click(screen.getByText('Multiple Choice'));
  fireEvent.click(screen.getByText('Alphabet'));

  // Right on 1, 3 and 5; "ba" on 2 (answer ta) and 4 (answer ja).
  const picks = ['ba', 'ba', 'tha', 'ba', 'ha'];
  const answer = (i) => {
    expect(screen.getByText(`Question ${i + 1} of 5`)).toBeInTheDocument();
    fireEvent.click(buttonWithText(picks[i]));
  };
  // A clear "Next", focused for the keyboard; nothing moves on by itself.
  const next = (label) => {
    const button = screen.getByRole('button', { name: label });
    expect(button).toHaveFocus();
    fireEvent.click(button);
  };
  answer(0);
  next(/Next question/);
  answer(1);
  // A miss: the chosen option is marked wrong and the right one revealed.
  expect(buttonWithText('ba')).toHaveClass('incorrect');
  expect(buttonWithText('ta')).toHaveClass('reveal');
  expect(screen.getByText(/Not quite, the answer is/)).toBeInTheDocument();
  next(/Next question/);
  [2, 3].forEach((i) => {
    answer(i);
    next(/Next question/);
  });
  answer(4);
  next(/See my result/);

  expect(screen.getByText('60%')).toBeInTheDocument();
  expect(screen.getByText('3 of 5 correct')).toBeInTheDocument();
  expect(screen.getByText('You need 70% to pass')).toBeInTheDocument();
  const review = screen.getByRole('list');
  const rows = within(review).getAllByRole('listitem');
  expect(rows).toHaveLength(2);
  expect(rows[0]).toHaveTextContent('Answer:ta');
  expect(rows[1]).toHaveTextContent('Answer:ja');
  // 10 per right answer, no pass bonus below 70%.
  expect(learningPoints('QUIZ_QUESTION_CORRECT')).toBe(30);
  expect(learningPoints('QUIZ_COMPLETED')).toBe(0);
  expect(screen.getByText('+30 points')).toBeInTheDocument();
  const history = JSON.parse(localStorage.getItem(`stellar_quiz_history_${EMAIL}`));
  expect(history).toHaveLength(1);
  expect(history[0]).toMatchObject({ score: 60, correctAnswers: 3, totalQuestions: 5 });
  // No celebration for a result below the pass mark.
  expect(document.querySelector('.celebration-popup-overlay')).toBeNull();
});

test('Match Pairs: "Try again" deals a full board (it used to open empty)', () => {
  jest.useFakeTimers();
  try {
    const { container } = renderQuiz();
    fireEvent.click(screen.getByText('Match Pairs'));
    fireEvent.click(screen.getByText('Alphabet'));
    const pairs = { 'أ': 'alif', 'ب': 'ba', 'ت': 'ta', 'ث': 'tha', 'ج': 'jeem', 'ح': 'ha' };
    const cards = () => [...container.querySelectorAll('.matching-card')];
    const text = (card) => card.querySelector('.card-content > span').textContent;
    expect(cards()).toHaveLength(12);
    Object.entries(pairs).forEach(([arabic, english]) => {
      fireEvent.click(cards().find((c) => text(c) === arabic));
      fireEvent.click(cards().find((c) => text(c) === english));
      act(() => { jest.advanceTimersByTime(450); });
    });
    act(() => { jest.advanceTimersByTime(700); });
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(learningPoints('MEMORY_PAIR_FOUND')).toBe(48);
    expect(learningPoints('QUIZ_COMPLETED')).toBe(20);

    fireEvent.click(screen.getByRole('button', { name: /Try again/ }));
    expect(cards()).toHaveLength(12);
    expect(container.querySelectorAll('.matching-card.matched')).toHaveLength(0);
    // Leaving straight after a match must not let its timer finish anything.
    act(() => { jest.advanceTimersByTime(2000); });
    expect(screen.getByText('0 of 6 pairs')).toBeInTheDocument();
  } finally {
    jest.useRealTimers();
  }
});

test('fill in the blanks: an answer that IS the Arabic prompt is heard, not printed', () => {
  const { container } = renderQuiz();
  fireEvent.click(screen.getByText('Fill in the Blanks'));
  fireEvent.click(screen.getByText('Alphabet'));

  // Q1 "The first letter of Arabic is ___" (answer alif): أ is shown, but its
  // phonetic line "alif" is the answer, so it waits.
  expect(container.querySelector('.quiz-arabic')).toHaveTextContent('أ');
  expect(container.querySelector('.quiz-phonetic')).toHaveClass('is-hidden');
  fireEvent.click(buttonWithText('alif'));
  expect(container.querySelector('.quiz-phonetic')).not.toHaveClass('is-hidden');
  fireEvent.click(screen.getByRole('button', { name: /Next question/ }));

  // Q2 "The sound ba is written as ___" (answer ب): a listen button instead of
  // ب, and the options' phonetic lines hidden until the answer is in.
  expect(container.querySelector('.quiz-arabic')).toBeNull();
  expect(screen.getByRole('button', { name: /Listen/ })).toBeInTheDocument();
  container.querySelectorAll('.option-phonetic').forEach((line) => expect(line).toHaveClass('is-hidden'));
  const options = [...container.querySelectorAll('.option-btn')];
  fireEvent.click(options.find((b) => b.querySelector('.option-arabic').textContent === 'ب'));
  expect(container.querySelector('.quiz-arabic')).toHaveTextContent('ب');
  container.querySelectorAll('.option-phonetic').forEach((line) => expect(line).not.toHaveClass('is-hidden'));
});

test('unscramble: Check waits for every letter, and the tiles never start in order', () => {
  const { container } = renderQuiz();
  fireEvent.click(screen.getByText('Unscramble Words'));
  fireEvent.click(screen.getByText('Alphabet'));
  // "alif": the tiles must not already spell it.
  const tiles = () => [...container.querySelectorAll('.scrambled-letters .letter-btn')];
  expect(tiles().map((t) => t.textContent).join('')).not.toBe('alif');
  const check = screen.getByRole('button', { name: /Check/ });
  fireEvent.click(tiles().find((t) => t.textContent === 'a'));
  expect(check).toBeDisabled();
  ['l', 'i', 'f'].forEach((letter) => fireEvent.click(tiles().find((t) => t.textContent === letter)));
  expect(check).not.toBeDisabled();
  fireEvent.click(check);
  expect(screen.getByText('Correct')).toBeInTheDocument();
});

test('Back from a quick review returns to the list, not to a topic picker', () => {
  localStorage.setItem('stellar_module_progress', JSON.stringify({
    [EMAIL]: { alphabet: { learned: Array.from('ابتثج'), total: 28 } }
  }));
  renderQuiz();
  const review = screen.getByText('Quick Review').closest('[role="button"]');
  expect(review).toHaveAttribute('aria-disabled', 'false');
  fireEvent.click(review);
  expect(screen.getByText(/Question 1 of/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Back/ }));
  expect(screen.getByText('Test Yourself')).toBeInTheDocument();
  expect(screen.queryByText('Pick a topic')).toBeNull();
});
