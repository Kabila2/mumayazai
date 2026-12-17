// src/utils/learningTime.js — Minutes spent learning today
//
// The "Study time" daily task (30 minutes) had nothing measuring it, so it sat
// at 0 forever. BreakNudge already counts time on the learning and practice
// screens while the tab is visible (that is how it knows when to suggest a
// break), so it now also adds that time here, per learner, per day. The Daily
// tasks list reads it.
//
// Stored as `stellar_learning_time_<email>` = { date, seconds }. The key ends
// in the email, so the storage registry exports and clears it with the
// learner's other data.

const keyOf = (email) => `stellar_learning_time_${String(email).toLowerCase()}`;
const today = () => new Date().toDateString();

const read = (email) => {
  try {
    const saved = JSON.parse(localStorage.getItem(keyOf(email)) || 'null');
    return saved && saved.date === today() ? saved : { date: today(), seconds: 0 };
  } catch (error) {
    return { date: today(), seconds: 0 };
  }
};

/** Add some seconds to today's total. A new day starts again from zero. */
export const addLearningSeconds = (email, seconds) => {
  if (!email || !(seconds > 0)) return 0;
  const current = read(email);
  const next = { date: today(), seconds: current.seconds + Math.round(seconds) };
  try {
    localStorage.setItem(keyOf(email), JSON.stringify(next));
  } catch (error) {
    // Storage unavailable: nothing to keep.
  }
  return next.seconds;
};

/** Whole minutes learned today. */
export const getLearningMinutesToday = (email) => {
  if (!email) return 0;
  return Math.floor(read(email).seconds / 60);
};

const learningTime = { addLearningSeconds, getLearningMinutesToday };

export default learningTime;
