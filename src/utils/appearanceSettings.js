// src/utils/appearanceSettings.js — The learner's font and text size
//
// Two screens change these (the Comfort panel and Profile settings), and they
// used to keep their own copies of the font list and their own text-size
// steps (10% in one, 5% in the other), so the same setting moved differently
// depending on where it was changed. Both now go through here.
//
// The font lands as an inline `--font-sans` on <html>; theme.css switches the
// heading face (--font-display) to follow it whenever it is not Readex Pro.
// The text size is the root font-size as a percentage, so every rem scales.

export const APPEARANCE_CHANGED_EVENT = 'stellar:appearance-changed';

const FONT_KEY = 'stellar_font';
const SIZE_KEY = 'stellar_text_size';

export const DEFAULT_FONT = "'Readex Pro', sans-serif";

export const FONTS = [
  { id: 'readex', label: 'Readex Pro', value: DEFAULT_FONT },
  { id: 'opendyslexic', label: 'OpenDyslexic', value: "'OpenDyslexic', sans-serif" },
  { id: 'cairo', label: 'Cairo', value: "'Cairo', sans-serif" },
  { id: 'roboto', label: 'Roboto', value: "'Roboto', sans-serif" },
  { id: 'system', label: 'System', labelAr: 'خط الجهاز', value: 'system-ui, sans-serif' }
];

export const TEXT_SIZE_MIN = 80;
export const TEXT_SIZE_MAX = 150;
export const TEXT_SIZE_STEP = 10;
export const TEXT_SIZE_DEFAULT = 100;

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
};

const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    // Storage unavailable: the setting still applies for this session.
  }
};

const emit = () => {
  try {
    window.dispatchEvent(new CustomEvent(APPEARANCE_CHANGED_EVENT, { detail: getAppearance() }));
  } catch (error) {
    // No window (tests / SSR).
  }
};

/** Clamp to the allowed range. Not snapped: an older 5%-step save (e.g. 105) stays as it was. */
export const normaliseTextSize = (value) => {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return TEXT_SIZE_DEFAULT;
  return Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, n));
};

/**
 * The saved font, matched to a known option. Older saves may differ in
 * spelling (e.g. with a Cairo fallback), so the first family name decides.
 */
export const getFont = () => {
  const saved = read(FONT_KEY);
  if (!saved) return DEFAULT_FONT;
  const family = saved.split(',')[0].replace(/['"]/g, '').trim().toLowerCase();
  const match = FONTS.find((f) => f.value.split(',')[0].replace(/['"]/g, '').trim().toLowerCase() === family);
  return match ? match.value : saved;
};

export const getTextSize = () => normaliseTextSize(read(SIZE_KEY) || TEXT_SIZE_DEFAULT);

export const getAppearance = () => ({ font: getFont(), textSize: getTextSize() });

/** Apply the saved appearance to <html>. Safe to call before React mounts. */
export const applyAppearance = ({ font, textSize } = getAppearance()) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (font) root.style.setProperty('--font-sans', font);
  root.style.fontSize = `${normaliseTextSize(textSize)}%`;
};

export const setFont = (value) => {
  const font = FONTS.some((f) => f.value === value) ? value : DEFAULT_FONT;
  write(FONT_KEY, font);
  applyAppearance({ font, textSize: getTextSize() });
  emit();
  return font;
};

export const setTextSize = (value) => {
  const size = normaliseTextSize(value);
  write(SIZE_KEY, String(size));
  applyAppearance({ font: getFont(), textSize: size });
  emit();
  return size;
};

/** One step bigger (+1) or smaller (-1). Returns the new size. */
export const stepTextSize = (direction) =>
  setTextSize(getTextSize() + (direction > 0 ? TEXT_SIZE_STEP : -TEXT_SIZE_STEP));

const appearanceSettings = {
  APPEARANCE_CHANGED_EVENT,
  FONTS,
  DEFAULT_FONT,
  TEXT_SIZE_MIN,
  TEXT_SIZE_MAX,
  TEXT_SIZE_STEP,
  getFont,
  getTextSize,
  getAppearance,
  applyAppearance,
  setFont,
  setTextSize,
  stepTextSize,
  normaliseTextSize
};

export default appearanceSettings;
