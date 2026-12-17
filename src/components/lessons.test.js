/**
 * Lesson behaviour that broke before and must not again:
 *  - the LAST word of a category could not be learned (Next was the only way
 *    to mark a word, and it is disabled on the last one);
 *  - every single word/letter raised the full-screen "Well done" popup — it now
 *    comes once, at the end of a set, with a chime in between;
 *  - learning the same item twice paid twice;
 *  - a learner already past the pass mark, but missing the badge, stayed
 *    locked out of the next lesson until they learned yet another item.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ArabicWordsLearning, { wordCategories } from './ArabicWordsLearning';
import ArabicAlphabetLearning from './ArabicAlphabetLearning';
import ArabicColorsLearning from './ArabicColorsLearning';
import { getLearnedItems, syncModuleLearned } from '../utils/progressUtils';
import { isSectionUnlocked } from '../utils/moduleUnlockUtils';

const EMAIL = 'kid@example.com';

const totalPoints = () => {
  const stats = JSON.parse(localStorage.getItem('stellar_user_stats') || '{}');
  return stats[EMAIL]?.totalPoints || 0;
};

/** The celebration popup's own button is the one called "Continue". */
const popupCount = () => screen.queryAllByRole('button', { name: 'Continue' }).length;

/** A span whose whole text (including <bdi> children) is exactly `text`. */
const spanWithText = (text) => (_, element) => element?.tagName === 'SPAN' && element.textContent === text;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('stellar_session', JSON.stringify({ email: EMAIL }));
  localStorage.setItem('stellar_users', JSON.stringify({ [EMAIL]: { name: 'Kid', email: EMAIL, role: 'student' } }));
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Words lesson', () => {
  it('lets the learner learn the last word of a category, and celebrates the category once', () => {
    render(<ArabicWordsLearning language="en" />);
    const category = wordCategories[0];
    const popupsAfterEachWord = [];

    fireEvent.click(screen.getByText(category.nameEn));

    category.words.forEach((_, i) => {
      fireEvent.click(screen.getByRole('button', { name: /I learned it/ }));
      popupsAfterEachWord.push(popupCount());
      if (i < category.words.length - 1) {
        fireEvent.click(screen.getByRole('button', { name: /^Next$/ }));
      }
    });

    // No popup for single words; exactly one when the category is done.
    expect(popupsAfterEachWord).toEqual([0, 0, 0, 1]);
    expect(getLearnedItems(EMAIL, 'words')).toEqual(category.words.map((_, i) => `${category.id}_${i}`));
    expect(screen.getByRole('heading', { name: `You finished ${category.nameEn}: ${category.words.length} words` })).toBeInTheDocument();
    // The last word's next step leads on to the next category.
    expect(screen.getByRole('button', { name: `Next: ${wordCategories[1].nameEn}` })).toBeInTheDocument();
  });

  it('never pays twice for the same word', () => {
    render(<ArabicWordsLearning language="en" />);
    fireEvent.click(screen.getByText(wordCategories[0].nameEn));
    fireEvent.click(screen.getByRole('button', { name: /I learned it/ }));
    const after = totalPoints();
    expect(after).toBe(10);
    // Away and back again: the word stays learned and the button is gone.
    fireEvent.click(screen.getByRole('button', { name: /^Next$/ }));
    fireEvent.click(screen.getByRole('button', { name: /Previous/ }));
    expect(screen.queryByRole('button', { name: /I learned it/ })).toBeNull();
    expect(totalPoints()).toBe(after);
  });

  it('shows the word on picture paper while the photo loads, and keeps it if the photo fails', () => {
    render(<ArabicWordsLearning language="en" />);
    const word = wordCategories[0].words[0];
    fireEvent.click(screen.getByText(wordCategories[0].nameEn));

    const photo = screen.getByRole('img', { name: word.english });
    expect(screen.getByText(word.emoji)).toBeInTheDocument();
    fireEvent.error(photo);

    // The paper now stands in for the photo, with the same description.
    expect(screen.getByRole('img', { name: word.english })).not.toBe(photo);
    expect(screen.getByText(word.emoji)).toBeInTheDocument();
  });
});

describe('Alphabet lesson', () => {
  it('chimes per letter and pays once per letter', () => {
    render(<ArabicAlphabetLearning language="en" />);
    fireEvent.click(screen.getByRole('button', { name: /I learned it/ }));
    expect(totalPoints()).toBe(5);
    expect(popupCount()).toBe(0);
    expect(screen.queryByRole('button', { name: /I learned it/ })).toBeNull();
    expect(screen.getByText('1/28')).toBeInTheDocument();
  });

  it('awards a missing badge on open, so a learner past the mark is not stranded', () => {
    const letters = ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف'];
    localStorage.setItem(`alphabet_learned_${EMAIL}`, JSON.stringify(letters));
    expect(isSectionUnlocked(EMAIL, 'colors')).toBe(false);
    render(<ArabicAlphabetLearning language="en" />);
    expect(isSectionUnlocked(EMAIL, 'colors')).toBe(true);
    expect(screen.getByText('Colors is open now')).toBeInTheDocument();
  });

  it('tells the learner how far the next lesson is, and offers the way there once open', () => {
    const onNavigate = jest.fn();
    const { unmount } = render(<ArabicAlphabetLearning language="en" onNavigate={onNavigate} />);
    expect(screen.getByText(spanWithText('Learn 20 more letters to open Colors'))).toBeInTheDocument();
    unmount();

    syncModuleLearned(EMAIL, 'alphabet', Array.from({ length: 20 }, (_, i) => `l${i}`), 28);
    localStorage.setItem(`stellar_achievements_${EMAIL}`, JSON.stringify([{ id: 'alphabet_intermediate' }]));
    render(<ArabicAlphabetLearning language="en" onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('button', { name: /Go to Colors/ }));
    expect(onNavigate).toHaveBeenCalledWith('colors');
  });
});

describe('Colors lesson', () => {
  it('opens a color page, learns it once, and moves on with Next color', async () => {
    render(<ArabicColorsLearning language="en" />);
    fireEvent.click(screen.getByRole('button', { name: /Red/ }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('أحمر');
    fireEvent.click(screen.getByRole('button', { name: /I learned it/ }));
    expect(totalPoints()).toBe(5);
    expect(popupCount()).toBe(0);
    expect(getLearnedItems(EMAIL, 'colors')).toEqual(['Red']);
    fireEvent.click(screen.getByRole('button', { name: /Next color/ }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('أزرق');
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
