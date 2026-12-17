// src/utils/rewardsStore.js — Turning points into something you can use
//
// WHY THIS EXISTS
// Points were write-only: every module awarded them, three leaderboards ranked
// them, and there was nothing a learner could ever do with them. This file
// gives them a purpose — reach a total and you unlock a way to change how the
// app looks, then pick whichever unlocked reward you want.
//
// UNLOCK, NOT SPEND
// Rewards unlock at a points *threshold* and are never deducted. Two reasons:
// a child who saves up for the gold theme should not be pushed down the
// leaderboard for buying it, and a deduction ledger would mean the number on
// the points bar no longer matches the number everything else ranks by. So
// "500 points" means "once you have earned 500", and the reward stays yours.
//
// HOW THE REWARDS REACH THE PAGE
// `applyRewards()` sets `data-stellar-accent`, `data-stellar-bg`,
// `data-stellar-frame` and `data-stellar-celebration` on <html>;
// rewards-effects.css turns them into the --mz-* tokens theme.css already
// defines (with a dark-mode ramp, standing down for high contrast and
// reduced motion). Nothing re-styles components
// individually, so a reward covers every screen at once — the same approach
// dark mode and high contrast use.

import { getTotalPoints } from './leaderboardUtils';

const SELECTION_KEY = 'stellar_rewards_selection';
export const REWARDS_CHANGED_EVENT = 'stellar:rewards-changed';

/**
 * Accent themes ('app color'). The colours themselves live in
 * rewards-effects.css, keyed by `data-stellar-accent` on <html>, with a light
 * and a dark ramp each. They used to be written here as inline styles, which
 * beat dark mode, so a theme stayed light on a dark page (unreadable text).
 * `swatch` is only the dot shown in the rewards screen: the theme's fill
 * colour, which carries white text at 4.5:1 or better.
 */
export const ACCENT_THEMES = [
  { id: 'default', cost: 0, nameEn: 'Stellar Indigo', nameAr: 'نيلي مميّز', swatch: '#4f46e5' },
  { id: 'ocean', cost: 500, nameEn: 'Ocean Blue', nameAr: 'أزرق المحيط', swatch: '#0369a1' },
  { id: 'forest', cost: 500, nameEn: 'Forest Green', nameAr: 'أخضر الغابة', swatch: '#047857' },
  { id: 'sunset', cost: 750, nameEn: 'Sunset Orange', nameAr: 'برتقالي الغروب', swatch: '#c2410c' },
  { id: 'bubblegum', cost: 1000, nameEn: 'Bubblegum Pink', nameAr: 'وردي العلكة', swatch: '#be185d' },
  { id: 'galaxy', cost: 2000, nameEn: 'Galaxy Gold', nameAr: 'ذهبي المجرة', swatch: '#b45309' }
];

/**
 * Background effects. These are decoration only — each one is skipped entirely
 * under `prefers-reduced-motion` and under high contrast, where ambient layers
 * only cost legibility.
 */
export const BACKGROUNDS = [
  { id: 'none', cost: 0, nameEn: 'Plain', nameAr: 'عادي', icon: '⬜' },
  { id: 'sparkles', cost: 750, nameEn: 'Sparkles', nameAr: 'لمعات', icon: '✨' },
  { id: 'bubbles', cost: 1200, nameEn: 'Floating Bubbles', nameAr: 'فقاعات طائرة', icon: '🫧' },
  { id: 'stars', cost: 1500, nameEn: 'Night Sky', nameAr: 'سماء الليل', icon: '🌟' },
  { id: 'confetti', cost: 2500, nameEn: 'Party Confetti', nameAr: 'قصاصات حفلة', icon: '🎊' }
];

/**
 * Celebration styles — how the "great job" popup behaves. `calm` is the
 * default on purpose (see CelebrationPopup); the louder ones are opt-in.
 */
export const CELEBRATION_STYLES = [
  { id: 'calm', cost: 0, nameEn: 'Calm', nameAr: 'هادئ', icon: '🌙' },
  { id: 'cheerful', cost: 300, nameEn: 'Cheerful', nameAr: 'مبهج', icon: '🎈' },
  { id: 'fireworks', cost: 1000, nameEn: 'Fireworks', nameAr: 'ألعاب نارية', icon: '🎆' }
];

/** Avatar rings shown around the profile picture in the nav. */
export const AVATAR_FRAMES = [
  { id: 'none', cost: 0, nameEn: 'No frame', nameAr: 'بدون إطار', ring: 'transparent' },
  { id: 'bronze', cost: 300, nameEn: 'Bronze', nameAr: 'برونزي', ring: '#cd7f32' },
  { id: 'silver', cost: 900, nameEn: 'Silver', nameAr: 'فضي', ring: '#c0c0c0' },
  { id: 'gold', cost: 1800, nameEn: 'Gold', nameAr: 'ذهبي', ring: '#ffd700' },
  { id: 'rainbow', cost: 3000, nameEn: 'Rainbow', nameAr: 'قوس قزح', ring: 'conic-gradient(#ef4444,#f59e0b,#10b981,#0ea5e9,#8b5cf6,#ec4899,#ef4444)' }
];

/** Every catalogue, keyed by the selection field it fills. */
export const CATALOGUES = {
  accent: ACCENT_THEMES,
  background: BACKGROUNDS,
  celebration: CELEBRATION_STYLES,
  avatarFrame: AVATAR_FRAMES
};

const DEFAULT_SELECTION = {
  accent: 'default',
  background: 'none',
  celebration: 'calm',
  avatarFrame: 'none'
};

const keyOf = (userEmail) => (userEmail || 'guest').toLowerCase();

const readAll = () => {
  try {
    return JSON.parse(localStorage.getItem(SELECTION_KEY)) || {};
  } catch (error) {
    return {};
  }
};

/** The rewards this user currently has switched on. */
export const getSelection = (userEmail) => ({
  ...DEFAULT_SELECTION,
  ...(readAll()[keyOf(userEmail)] || {})
});

/** Whether a given reward's points threshold has been reached. */
export const isRewardUnlocked = (userEmail, category, id) => {
  const item = (CATALOGUES[category] || []).find((r) => r.id === id);
  if (!item) return false;
  if (item.cost === 0) return true;
  return getTotalPoints(userEmail) >= item.cost;
};

/**
 * Switch a reward on. Refuses silently if the threshold has not been reached,
 * so a stale UI cannot apply something that is not earned.
 */
export const selectReward = (userEmail, category, id) => {
  if (!CATALOGUES[category]) return getSelection(userEmail);
  if (!isRewardUnlocked(userEmail, category, id)) return getSelection(userEmail);

  const all = readAll();
  const k = keyOf(userEmail);
  all[k] = { ...DEFAULT_SELECTION, ...(all[k] || {}), [category]: id };

  try {
    localStorage.setItem(SELECTION_KEY, JSON.stringify(all));
  } catch (error) {
    // Storage full or unavailable — apply it for this session anyway.
  }

  applyRewards(userEmail);
  window.dispatchEvent(
    new CustomEvent(REWARDS_CHANGED_EVENT, { detail: { userEmail, category, id } })
  );

  return all[k];
};

/**
 * Accent variables older versions wrote inline on <html>. Cleared on every
 * apply, so a page that still carries them from before an update (or from a
 * previous account in the same tab) cannot override the stylesheet.
 */
const LEGACY_INLINE_ACCENT_VARS = [
  '--mz-accent', '--mz-accent-2', '--mz-accent-hover', '--mz-accent-press',
  '--mz-accent-text', '--mz-accent-soft', '--mz-accent-grad', '--mz-ring'
];

/**
 * Push the current selection onto <html>. Call once on start-up and whenever
 * the selection or the points total changes.
 */
export const applyRewards = (userEmail) => {
  const root = document.documentElement;
  if (!root) return;

  const selection = getSelection(userEmail);

  LEGACY_INLINE_ACCENT_VARS.forEach((name) => root.style.removeProperty(name));

  // Accent: an attribute the stylesheet keys off (light, dark and high
  // contrast each handled there). Re-checked against the points, so a
  // selection that is no longer earned (points reset, catalogue changed)
  // falls back to the default.
  const accent = ACCENT_THEMES.some((t) => t.id === selection.accent) &&
    isRewardUnlocked(userEmail, 'accent', selection.accent)
    ? selection.accent
    : 'default';
  root.setAttribute('data-stellar-accent', accent);

  const background = isRewardUnlocked(userEmail, 'background', selection.background)
    ? selection.background
    : 'none';
  const celebration = isRewardUnlocked(userEmail, 'celebration', selection.celebration)
    ? selection.celebration
    : 'calm';
  const frame = AVATAR_FRAMES.find((f) => f.id === selection.avatarFrame);

  root.setAttribute('data-stellar-bg', background);
  root.setAttribute('data-stellar-celebration', celebration);
  const frameEarned = !!frame && isRewardUnlocked(userEmail, 'avatarFrame', frame.id);
  root.setAttribute('data-stellar-frame', frameEarned ? frame.id : 'none');

  if (frameEarned && frame.id !== 'none') {
    root.style.setProperty('--mz-avatar-ring', frame.ring);
  } else {
    root.style.removeProperty('--mz-avatar-ring');
  }

  return selection;
};

/** The celebration style in force, for CelebrationPopup to read. */
export const getCelebrationStyle = (userEmail) => {
  const selection = getSelection(userEmail);
  return isRewardUnlocked(userEmail, 'celebration', selection.celebration)
    ? selection.celebration
    : 'calm';
};

/**
 * Catalogue rows ready for rendering: each carries whether it is unlocked, how
 * many more points are needed, and whether it is the active choice.
 */
export const getRewardsOverview = (userEmail) => {
  const total = getTotalPoints(userEmail);
  const selection = getSelection(userEmail);

  // "In use" must match what applyRewards actually applies: a saved choice
  // that is no longer earned (points reset, a restored backup) is not in use,
  // the free option is. It used to stay marked "In use" while locked.
  const inUse = (category) => {
    const chosen = CATALOGUES[category].find((item) => item.id === selection[category]);
    if (chosen && (chosen.cost === 0 || total >= chosen.cost)) return chosen.id;
    return CATALOGUES[category].find((item) => item.cost === 0)?.id;
  };

  const decorate = (category) => {
    const activeId = inUse(category);
    return CATALOGUES[category].map((item) => ({
      ...item,
      category,
      unlocked: item.cost === 0 || total >= item.cost,
      remaining: Math.max(0, item.cost - total),
      active: item.id === activeId
    }));
  };

  return {
    totalPoints: total,
    selection,
    accent: decorate('accent'),
    background: decorate('background'),
    celebration: decorate('celebration'),
    avatarFrame: decorate('avatarFrame')
  };
};

const rewardsStore = {
  ACCENT_THEMES,
  BACKGROUNDS,
  CELEBRATION_STYLES,
  AVATAR_FRAMES,
  CATALOGUES,
  REWARDS_CHANGED_EVENT,
  getSelection,
  isRewardUnlocked,
  selectReward,
  applyRewards,
  getCelebrationStyle,
  getRewardsOverview
};

export default rewardsStore;
