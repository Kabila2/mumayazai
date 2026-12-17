import { POINT_VALUES, POINT_DESCRIPTIONS, getPointDescription } from './pointsUtils';

describe('getPointDescription', () => {
  // Every awardable type needs a label: one without fell back to its raw key,
  // so learners saw "VOICE_MESSAGE" pop up after each voice message.
  test.each(Object.keys(POINT_VALUES))('%s has an English and an Arabic label', (type) => {
    expect(POINT_DESCRIPTIONS.en[type]).toBeTruthy();
    expect(POINT_DESCRIPTIONS.ar[type]).toBeTruthy();
    expect(getPointDescription(type, 'en')).not.toBe(type);
    expect(getPointDescription(type, 'ar')).not.toBe(type);
  });

  test('the two tables cover the same types', () => {
    expect(Object.keys(POINT_DESCRIPTIONS.ar).sort()).toEqual(Object.keys(POINT_DESCRIPTIONS.en).sort());
  });

  test('Arabic labels are Arabic, English labels are sentence case', () => {
    Object.values(POINT_DESCRIPTIONS.ar).forEach((label) => {
      expect(label).toMatch(/[؀-ۿ]/);
    });
    Object.values(POINT_DESCRIPTIONS.en).forEach((label) => {
      // No Title Case: only the first word may start with a capital.
      const words = label.split(' ').slice(1).filter((w) => /^[A-Za-z]/.test(w) && w !== 'Arabic');
      words.forEach((w) => expect(w[0]).toBe(w[0].toLowerCase()));
    });
  });

  test('an unknown type falls back to its key, and an unknown language to English', () => {
    expect(getPointDescription('SOMETHING_NEW', 'ar')).toBe('SOMETHING_NEW');
    expect(getPointDescription('WORD_BUILT_CORRECT', 'fr')).toBe('Word built');
    expect(getPointDescription('VOICE_MESSAGE', 'ar')).toBe('تحدّثت بالعربية');
  });
});
