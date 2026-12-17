/**
 * Arabic changes the counted noun with the number. "30 أيام" (what the streak
 * card used to print) is wrong; it is "30 يومًا".
 */
import { arPluralCategory, arUnit, arCount } from './arabicCounts';

describe('arPluralCategory', () => {
  it.each([
    [0, 'zero'], [1, 'one'], [2, 'two'], [3, 'few'], [10, 'few'],
    [11, 'many'], [30, 'many'], [99, 'many'], [100, 'other'], [101, 'other'],
    [103, 'few'], [111, 'many']
  ])('%i is %s', (n, category) => {
    expect(arPluralCategory(n)).toBe(category);
  });
});

describe('arCount', () => {
  it('uses the special words for one and two', () => {
    expect(arCount(1, 'day')).toBe('يوم واحد');
    expect(arCount(2, 'day')).toBe('يومان');
    expect(arCount(2, 'point')).toBe('نقطتان');
  });

  it('uses the plural for three to ten', () => {
    expect(arCount(7, 'day')).toBe('7 أيام');
    expect(arCount(5, 'point')).toBe('5 نقاط');
  });

  it('uses the accusative singular for eleven to ninety-nine', () => {
    expect(arCount(30, 'day')).toBe('30 يومًا');
    expect(arCount(71, 'point')).toBe('71 نقطة');
  });

  it('uses the plain singular for hundreds', () => {
    expect(arCount(100, 'day')).toBe('100 يوم');
  });
});

describe('arUnit', () => {
  it('never repeats the number in the word (for a figure shown on its own)', () => {
    expect(arUnit(2, 'day')).toBe('يوم');
    expect(arUnit(4, 'day')).toBe('أيام');
    expect(arUnit(12, 'day')).toBe('يومًا');
  });

  it('returns nothing for an unknown noun', () => {
    expect(arUnit(3, 'banana')).toBe('');
  });
});
