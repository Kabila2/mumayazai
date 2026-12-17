/**
 * Font and text size are changed from two screens (Comfort and Profile
 * settings). They now share one module, so the same setting moves the same
 * way from both, and it is applied to <html> and remembered.
 */
import {
  FONTS,
  DEFAULT_FONT,
  getFont,
  getTextSize,
  setFont,
  setTextSize,
  stepTextSize,
  normaliseTextSize,
  APPEARANCE_CHANGED_EVENT,
  TEXT_SIZE_MAX,
  TEXT_SIZE_MIN
} from './appearanceSettings';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.style.cssText = '';
});

describe('font', () => {
  it('defaults to Readex Pro', () => {
    expect(getFont()).toBe(DEFAULT_FONT);
  });

  it('applies and remembers a chosen font', () => {
    const od = FONTS.find((f) => f.id === 'opendyslexic').value;
    setFont(od);
    expect(localStorage.getItem('stellar_font')).toBe(od);
    expect(document.documentElement.style.getPropertyValue('--font-sans')).toBe(od);
    expect(getFont()).toBe(od);
  });

  it('matches an older save spelled differently by its first family', () => {
    localStorage.setItem('stellar_font', '"OpenDyslexic", Cairo, sans-serif');
    expect(getFont()).toBe(FONTS.find((f) => f.id === 'opendyslexic').value);
  });

  it('refuses an unknown font and falls back to the default', () => {
    expect(setFont('Comic Sans MS')).toBe(DEFAULT_FONT);
  });
});

describe('text size', () => {
  it('defaults to 100%', () => {
    expect(getTextSize()).toBe(100);
  });

  it('steps by ten and scales the root', () => {
    expect(stepTextSize(1)).toBe(110);
    expect(document.documentElement.style.fontSize).toBe('110%');
    expect(stepTextSize(-1)).toBe(100);
  });

  it('stays inside the allowed range', () => {
    setTextSize(TEXT_SIZE_MAX);
    expect(stepTextSize(1)).toBe(TEXT_SIZE_MAX);
    setTextSize(TEXT_SIZE_MIN);
    expect(stepTextSize(-1)).toBe(TEXT_SIZE_MIN);
    expect(normaliseTextSize('999')).toBe(TEXT_SIZE_MAX);
    expect(normaliseTextSize('nonsense')).toBe(100);
  });

  it('keeps an older 5% step as it was', () => {
    localStorage.setItem('stellar_text_size', '105');
    expect(getTextSize()).toBe(105);
  });

  it('tells the other screen that it changed', () => {
    const heard = jest.fn();
    window.addEventListener(APPEARANCE_CHANGED_EVENT, heard);
    setTextSize(120);
    window.removeEventListener(APPEARANCE_CHANGED_EVENT, heard);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(heard.mock.calls[0][0].detail.textSize).toBe(120);
  });
});
