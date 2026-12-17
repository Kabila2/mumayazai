/**
 * The central lesson-progress store. Every lesson writes here and the unlock
 * rules, the Progress Dashboard and the Quiz Centre read from it, so the
 * cases that matter are: repeats never double-count, totals survive a sync
 * that does not pass one, and a damaged entry cannot crash a reader.
 */
import {
  getLearnedItems,
  recordModuleItemLearned,
  syncModuleLearned,
  getModulePercent,
  getModuleProgress
} from './progressUtils';

const KEY = 'stellar_module_progress';
const ME = 'Kid@X.com';

beforeEach(() => localStorage.clear());

describe('recordModuleItemLearned', () => {
  it('records an item once, however often it is learned', () => {
    recordModuleItemLearned(ME, 'alphabet', 'ب', 28);
    recordModuleItemLearned(ME, 'alphabet', 'ب', 28);
    expect(getLearnedItems(ME, 'alphabet')).toEqual(['ب']);
    expect(getModulePercent(ME, 'alphabet')).toBe(4); // 1/28
  });

  it('keys progress by lower-cased email', () => {
    recordModuleItemLearned(ME, 'colors', 'Red', 12);
    expect(getLearnedItems('kid@x.com', 'colors')).toEqual(['Red']);
  });

  it('ignores modules that are not on the learning path', () => {
    expect(recordModuleItemLearned(ME, 'quiz', 'q1', 10)).toBeNull();
    expect(JSON.parse(localStorage.getItem(KEY) || '{}')).toEqual({});
  });

  it('files progress without an email under "guest" rather than throwing', () => {
    recordModuleItemLearned(null, 'words', 'learning_0', 16);
    expect(getLearnedItems(null, 'words')).toEqual(['learning_0']);
  });

  it('repairs an entry whose learned list was damaged', () => {
    localStorage.setItem(KEY, JSON.stringify({ 'kid@x.com': { words: { learned: 'oops', total: 16 } } }));
    recordModuleItemLearned(ME, 'words', 'learning_0', 16);
    expect(getLearnedItems(ME, 'words')).toEqual(['learning_0']);
  });
});

describe('syncModuleLearned', () => {
  it('merges legacy items without duplicates', () => {
    recordModuleItemLearned(ME, 'alphabet', 'ا', 28);
    syncModuleLearned(ME, 'alphabet', ['ا', 'ب', 'ت'], 28);
    expect(getLearnedItems(ME, 'alphabet').sort()).toEqual(['ا', 'ب', 'ت'].sort());
  });

  it('keeps the stored total when none is passed (it used to reset progress to 0%)', () => {
    syncModuleLearned(ME, 'colors', ['Red', 'Blue', 'Green'], 12);
    syncModuleLearned(ME, 'colors', ['Yellow']);
    expect(getModulePercent(ME, 'colors')).toBe(33); // 4/12
  });

  it('rejects a non-array list', () => {
    expect(syncModuleLearned(ME, 'colors', 'Red', 12)).toBeNull();
  });
});

describe('getModulePercent', () => {
  it('is 0 for a module never opened', () => {
    expect(getModulePercent(ME, 'sentences')).toBe(0);
  });

  it('caps at 100 even if stale ids push the count past the total', () => {
    syncModuleLearned(ME, 'colors', Array.from({ length: 14 }, (_, i) => `c${i}`), 12);
    expect(getModulePercent(ME, 'colors')).toBe(100);
  });

  it('reads 0 (and does not throw) for a damaged entry', () => {
    localStorage.setItem(KEY, JSON.stringify({ 'kid@x.com': { colors: { total: 12 } } }));
    expect(getModulePercent(ME, 'colors')).toBe(0);
  });

  it('survives unreadable storage', () => {
    localStorage.setItem(KEY, '{not json');
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(getModulePercent(ME, 'colors')).toBe(0);
    spy.mockRestore();
  });
});

describe('getModuleProgress', () => {
  it('reports every lesson in the shape the dashboard reads', () => {
    syncModuleLearned(ME, 'alphabet', Array.from({ length: 14 }, (_, i) => `l${i}`), 28);
    expect(getModuleProgress(ME)).toEqual({
      alphabetProgress: 50,
      colorsProgress: 0,
      wordsProgress: 0,
      sentencesProgress: 0
    });
  });
});
