import {
  hasCompletedOnboarding,
  markOnboardingComplete,
  resetOnboarding,
  sessionEmail,
  ONBOARDING_DONE_KEY,
  LEGACY_ONBOARDING_KEY
} from './onboardingState';

describe('onboardingState (per-account tutorial flag)', () => {
  beforeEach(() => localStorage.clear());

  it('a new account has not finished the tutorial; finishing records it', () => {
    resetOnboarding('Sara@Example.com');
    expect(hasCompletedOnboarding('sara@example.com')).toBe(false);
    markOnboardingComplete('sara@example.com');
    expect(hasCompletedOnboarding('SARA@example.com')).toBe(true);
  });

  it("one sibling signing up does not reset another sibling's tutorial", () => {
    resetOnboarding('omar@example.com');
    markOnboardingComplete('omar@example.com');

    resetOnboarding('lina@example.com'); // Lina signs up on the same tablet

    expect(hasCompletedOnboarding('omar@example.com')).toBe(true);
    expect(hasCompletedOnboarding('lina@example.com')).toBe(false);
  });

  it('migrates the old device-wide flag for the signed-in account', () => {
    localStorage.setItem(LEGACY_ONBOARDING_KEY, 'true');
    expect(hasCompletedOnboarding('omar@example.com')).toBe(true);
    expect(JSON.parse(localStorage.getItem(ONBOARDING_DONE_KEY))).toEqual(['omar@example.com']);
  });

  it('keeps existing accounts done when the first sign-up happens after the update', () => {
    localStorage.setItem(LEGACY_ONBOARDING_KEY, 'true');
    localStorage.setItem('stellar_users', JSON.stringify({
      'omar@example.com': { role: 'student' },
      'lina@example.com': { role: 'student' }
    }));

    resetOnboarding('lina@example.com'); // Lina is the new account

    expect(hasCompletedOnboarding('omar@example.com')).toBe(true);
    expect(hasCompletedOnboarding('lina@example.com')).toBe(false);
  });

  it('the old flag cannot mark a brand-new account as done', () => {
    localStorage.setItem(LEGACY_ONBOARDING_KEY, 'true');
    resetOnboarding('new@example.com');
    localStorage.setItem(LEGACY_ONBOARDING_KEY, 'true'); // e.g. written by an old tab
    expect(hasCompletedOnboarding('new@example.com')).toBe(false);
  });

  it('reads the signed-in email from the session', () => {
    localStorage.setItem('stellar_session', JSON.stringify({ email: ' Sara@Example.com ' }));
    expect(sessionEmail()).toBe('sara@example.com');
  });
});
