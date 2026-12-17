/**
 * Points used to be write-only; rewards give them a purpose. The invariant
 * that matters is that a reward can never be applied unless it has been
 * earned — including when the stored selection is stale, which happens if
 * points are reset or the catalogue changes under a saved choice.
 */
import {
  ACCENT_THEMES,
  BACKGROUNDS,
  getSelection,
  isRewardUnlocked,
  selectReward,
  applyRewards,
  getCelebrationStyle,
  getRewardsOverview
} from './rewardsStore';
import { initializeUserStats, recordLearningPoints } from './leaderboardUtils';

const LEARNER = 'kid@x.com';

/** Give the learner a points total, through the real scoring path. */
const givePoints = (points) => {
  initializeUserStats(LEARNER, 'Kid');
  recordLearningPoints(LEARNER, points, 'test');
};

beforeEach(() => {
  localStorage.clear();
  document.documentElement.style.cssText = '';
  ['data-stellar-bg', 'data-stellar-celebration', 'data-stellar-frame', 'data-stellar-accent']
    .forEach((attr) => document.documentElement.removeAttribute(attr));
});

describe('defaults', () => {
  it('starts every learner on the free options', () => {
    expect(getSelection(LEARNER)).toEqual({
      accent: 'default',
      background: 'none',
      celebration: 'calm',
      avatarFrame: 'none'
    });
  });

  it('treats a zero-cost option as always unlocked', () => {
    expect(isRewardUnlocked(LEARNER, 'accent', 'default')).toBe(true);
    expect(isRewardUnlocked(LEARNER, 'background', 'none')).toBe(true);
    expect(isRewardUnlocked(LEARNER, 'celebration', 'calm')).toBe(true);
  });

  it('defaults the celebration to calm, not to a louder style', () => {
    // The calm popup is the deliberate default — the loud ones are opt-in.
    expect(getCelebrationStyle(LEARNER)).toBe('calm');
  });
});

describe('thresholds', () => {
  const ocean = ACCENT_THEMES.find((t) => t.id === 'ocean');

  it('keeps a reward locked below its cost', () => {
    givePoints(ocean.cost - 1);
    expect(isRewardUnlocked(LEARNER, 'accent', ocean.id)).toBe(false);
  });

  it('unlocks a reward at exactly its cost', () => {
    givePoints(ocean.cost);
    expect(isRewardUnlocked(LEARNER, 'accent', ocean.id)).toBe(true);
  });

  it('does not deduct the cost when the reward is used', () => {
    // Saving up for a theme must not push the learner down the leaderboard.
    givePoints(ocean.cost);
    selectReward(LEARNER, 'accent', ocean.id);
    expect(getRewardsOverview(LEARNER).totalPoints).toBe(ocean.cost);
  });

  it('reports how many more points a locked reward needs', () => {
    givePoints(100);
    const row = getRewardsOverview(LEARNER).accent.find((r) => r.id === ocean.id);
    expect(row.unlocked).toBe(false);
    expect(row.remaining).toBe(ocean.cost - 100);
  });

  it('never reports a negative remaining', () => {
    givePoints(99999);
    getRewardsOverview(LEARNER).accent.forEach((row) => {
      expect(row.remaining).toBe(0);
      expect(row.unlocked).toBe(true);
    });
  });
});

describe('selecting', () => {
  const ocean = ACCENT_THEMES.find((t) => t.id === 'ocean');

  it('refuses a selection that has not been earned', () => {
    selectReward(LEARNER, 'accent', ocean.id);
    expect(getSelection(LEARNER).accent).toBe('default');
  });

  it('stores a selection that has been earned', () => {
    givePoints(ocean.cost);
    selectReward(LEARNER, 'accent', ocean.id);
    expect(getSelection(LEARNER).accent).toBe(ocean.id);
  });

  it('ignores an unknown category', () => {
    givePoints(99999);
    selectReward(LEARNER, 'nonsense', 'whatever');
    expect(getSelection(LEARNER).nonsense).toBeUndefined();
  });

  it('keeps each learner\'s choices separate', () => {
    givePoints(ocean.cost);
    selectReward(LEARNER, 'accent', ocean.id);
    expect(getSelection('other@x.com').accent).toBe('default');
  });
});

describe('applying to the document', () => {
  const ocean = ACCENT_THEMES.find((t) => t.id === 'ocean');
  const sparkles = BACKGROUNDS.find((b) => b.id === 'sparkles');

  it('marks the chosen app color on <html> for the stylesheet', () => {
    givePoints(ocean.cost);
    selectReward(LEARNER, 'accent', ocean.id);
    applyRewards(LEARNER);

    expect(document.documentElement.getAttribute('data-stellar-accent')).toBe('ocean');
  });

  it('never writes the colors as inline styles (they would beat dark mode)', () => {
    givePoints(ocean.cost);
    selectReward(LEARNER, 'accent', ocean.id);
    applyRewards(LEARNER);

    // Inline custom properties outrank :root.dark-mode, which left a light
    // theme on a dark page. The stylesheet owns the colours now.
    expect(document.documentElement.style.getPropertyValue('--mz-accent')).toBe('');
    expect(document.documentElement.style.getPropertyValue('--mz-accent-soft')).toBe('');
  });

  it('clears inline accent values left by an older version', () => {
    document.documentElement.style.setProperty('--mz-accent', '#0ea5e9');
    document.documentElement.style.setProperty('--mz-accent-soft', '#e0f2fe');
    applyRewards(LEARNER);

    expect(document.documentElement.style.getPropertyValue('--mz-accent')).toBe('');
    expect(document.documentElement.style.getPropertyValue('--mz-accent-soft')).toBe('');
  });

  it('switches back to the default color cleanly', () => {
    givePoints(99999);
    selectReward(LEARNER, 'accent', ocean.id);
    applyRewards(LEARNER);
    selectReward(LEARNER, 'accent', 'default');
    applyRewards(LEARNER);

    expect(document.documentElement.getAttribute('data-stellar-accent')).toBe('default');
  });

  it('gives every app color a swatch dark enough for white text', () => {
    // WCAG relative luminance; white on the swatch must reach 4.5:1.
    const channel = (c) => {
      const v = parseInt(c, 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (hex) => {
      const [r, g, b] = [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)].map(channel);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    ACCENT_THEMES.forEach((theme) => {
      const ratio = 1.05 / (luminance(theme.swatch) + 0.05);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('does not show a frame that has not been earned', () => {
    localStorage.setItem('stellar_rewards_selection', JSON.stringify({
      [LEARNER]: { avatarFrame: 'gold' }
    }));
    applyRewards(LEARNER);

    expect(document.documentElement.getAttribute('data-stellar-frame')).toBe('none');
    expect(document.documentElement.style.getPropertyValue('--mz-avatar-ring')).toBe('');
  });

  it('sets the background attribute the stylesheet keys off', () => {
    givePoints(sparkles.cost);
    selectReward(LEARNER, 'background', sparkles.id);
    applyRewards(LEARNER);

    expect(document.documentElement.getAttribute('data-stellar-bg')).toBe('sparkles');
  });

  it('falls back to the free option when a stored choice is no longer earned', () => {
    // Earn it, choose it, then lose the points (a reset, or a different device
    // with a lower total). A stale selection must not keep applying.
    givePoints(99999);
    selectReward(LEARNER, 'accent', ocean.id);
    selectReward(LEARNER, 'background', sparkles.id);

    localStorage.removeItem('stellar_user_stats');
    applyRewards(LEARNER);

    expect(document.documentElement.getAttribute('data-stellar-accent')).toBe('default');
    expect(document.documentElement.getAttribute('data-stellar-bg')).toBe('none');
    expect(getCelebrationStyle(LEARNER)).toBe('calm');
  });

  it('applies nothing for a signed-out visitor', () => {
    applyRewards(null);
    expect(document.documentElement.getAttribute('data-stellar-bg')).toBe('none');
    expect(document.documentElement.getAttribute('data-stellar-accent')).toBe('default');
  });
});

describe('the overview the screen renders', () => {
  it('marks the active choice in each category', () => {
    givePoints(99999);
    selectReward(LEARNER, 'accent', 'ocean');
    const overview = getRewardsOverview(LEARNER);

    expect(overview.accent.find((r) => r.active).id).toBe('ocean');
    expect(overview.background.find((r) => r.active).id).toBe('none');
  });

  it('does not mark a saved choice "in use" once it is no longer earned', () => {
    localStorage.setItem('stellar_rewards_selection', JSON.stringify({
      [LEARNER]: { background: 'sparkles', accent: 'ocean' }
    }));
    givePoints(100);
    const overview = getRewardsOverview(LEARNER);

    expect(overview.background.find((r) => r.active).id).toBe('none');
    expect(overview.accent.find((r) => r.active).id).toBe('default');
    expect(overview.background.filter((r) => r.active)).toHaveLength(1);
  });

  it('returns every category', () => {
    const overview = getRewardsOverview(LEARNER);
    ['accent', 'background', 'celebration', 'avatarFrame'].forEach((key) => {
      expect(Array.isArray(overview[key])).toBe(true);
      expect(overview[key].length).toBeGreaterThan(0);
    });
  });
});
