import { splitByScript } from './useVoiceOver';

describe('splitByScript', () => {
  it('keeps one-script text as a single run', () => {
    expect(splitByScript('The letter alif', 'en')).toEqual([{ text: 'The letter alif', lang: 'en' }]);
    expect(splitByScript('حرف الألف', 'en')).toEqual([{ text: 'حرف الألف', lang: 'ar' }]);
  });

  it('splits Arabic inside English so each part gets its own voice', () => {
    expect(splitByScript('أسد means lion', 'en')).toEqual([
      { text: 'أسد', lang: 'ar' },
      { text: 'means lion', lang: 'en' }
    ]);
    expect(splitByScript('The word أسد means lion.', 'en')).toEqual([
      { text: 'The word', lang: 'en' },
      { text: 'أسد', lang: 'ar' },
      { text: 'means lion.', lang: 'en' }
    ]);
  });

  it('keeps numbers and punctuation with the run they sit in', () => {
    expect(splitByScript('5 نقاط', 'en')).toEqual([{ text: '5 نقاط', lang: 'ar' }]);
    expect(splitByScript('Score: 80%', 'ar')).toEqual([{ text: 'Score: 80%', lang: 'en' }]);
  });

  it('falls back to the interface language for text with no letters', () => {
    expect(splitByScript('3 + 4', 'ar')).toEqual([{ text: '3 + 4', lang: 'ar' }]);
    expect(splitByScript('   ', 'en')).toEqual([]);
  });
});
