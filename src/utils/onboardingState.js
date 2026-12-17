/**
 * Whether an account has finished (or skipped) the first-time tutorial.
 *
 * This used to be one device-wide flag, `stellar_onboarding_completed`. On a
 * shared family tablet that meant one child signing up reset the tutorial for
 * everyone, and a sibling who had already done it saw it again. It is now kept
 * per account, as a list of the emails that have finished it.
 *
 * The old flag is still written when an account finishes, and still read once
 * as a migration: a device that had it set belonged to someone who had
 * finished the tutorial, so the signed-in account is counted as done.
 */

export const ONBOARDING_DONE_KEY = 'stellar_onboarding_done';
export const LEGACY_ONBOARDING_KEY = 'stellar_onboarding_completed';

const readDone = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(ONBOARDING_DONE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeDone = (emails) => {
  try {
    localStorage.setItem(ONBOARDING_DONE_KEY, JSON.stringify(emails));
  } catch {
    // Storage unavailable (private mode) — the tutorial may show again.
  }
};

const norm = (email) => (email || '').trim().toLowerCase();

/** True once this account has finished or skipped the tutorial. */
export const hasCompletedOnboarding = (email) => {
  const key = norm(email);
  if (!key) return true; // no account, nothing to tour
  const done = readDone();
  if (done.includes(key)) return true;

  // Migration from the device-wide flag.
  try {
    if (localStorage.getItem(LEGACY_ONBOARDING_KEY) === 'true' && localStorage.getItem(ONBOARDING_DONE_KEY) === null) {
      writeDone([key]);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
};

/** Record that this account has finished or skipped the tutorial. */
export const markOnboardingComplete = (email) => {
  const key = norm(email);
  if (key) {
    const done = readDone();
    if (!done.includes(key)) writeDone([...done, key]);
  }
  try {
    localStorage.setItem(LEGACY_ONBOARDING_KEY, 'true');
  } catch {
    // ignore
  }
};

/** The signed-in account's email, if any. */
export const sessionEmail = () => {
  try {
    return norm(JSON.parse(localStorage.getItem('stellar_session') || '{}').email);
  } catch {
    return '';
  }
};

/** A new account starts with the tutorial still to do. */
export const resetOnboarding = (email) => {
  const key = norm(email);
  let done = readDone();

  // First sign-up since the per-account list existed: the accounts already on
  // this device were using it while the old flag said "finished", so they
  // keep counting as done rather than all seeing the tutorial again.
  try {
    if (localStorage.getItem(ONBOARDING_DONE_KEY) === null
      && localStorage.getItem(LEGACY_ONBOARDING_KEY) === 'true') {
      const users = JSON.parse(localStorage.getItem('stellar_users') || '{}');
      done = Object.keys(users).map(norm).filter(Boolean);
    }
  } catch {
    // ignore
  }

  // Writing the list (even empty) also closes the migration path, so the old
  // flag can never mark this new account as done.
  writeDone(done.filter((value) => value !== key));
  try {
    localStorage.removeItem(LEGACY_ONBOARDING_KEY);
  } catch {
    // ignore
  }
};
