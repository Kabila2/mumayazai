// src/utils/learnerSnapshot.js - One learner's progress, read the same way
// everywhere it is shown: the learner's own Progress page, the progress report
// a teacher or parent opens, and the parent dashboard.
//
// Read-only. Every figure comes from the per-learner stores the lessons,
// quizzes and streak already write (nothing here is estimated or invented):
//   stellar_module_progress      → how much of each topic is learned
//   stellar_quiz_history_<email> → test scores, newest first
//   stellar_streak_<email>       → days in a row, days learned, last visit
//   stellar_achievements_<email> → badges
//   points (leaderboardUtils)    → the one canonical points total
//   stellar_daily_activity       → today's activities towards the daily goal

import { getModulePercent } from './progressUtils';
import { getNextModule, PASS_PERCENT } from './moduleUnlockUtils';
import { getStreak } from './streakUtils';
import { getTotalPoints } from './leaderboardUtils';
import { getDailyActivity } from './pointsUtils';
import { ACHIEVEMENTS } from './achievementsSystem';

export const TOPIC_IDS = ['alphabet', 'colors', 'words', 'sentences'];

export const TOPIC_NAMES = {
  en: { alphabet: 'Alphabet', colors: 'Colors', words: 'Words', sentences: 'Sentences' },
  ar: { alphabet: 'الحروف', colors: 'الألوان', words: 'الكلمات', sentences: 'الجمل' }
};

const DAY_MS = 24 * 60 * 60 * 1000;

const readJSON = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
};

const timeOf = (value) => {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : t;
};

export const quizDate = (quiz) => timeOf(quiz?.completedAt || quiz?.timestamp);

/** Whole calendar days between a moment and now (0 = today). */
export const daysSince = (value, now = Date.now()) => {
  const t = timeOf(value);
  if (t === null) return null;
  const a = new Date(t); a.setHours(0, 0, 0, 0);
  const b = new Date(now); b.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((b - a) / DAY_MS));
};

const average = (list) => (list.length
  ? Math.round(list.reduce((sum, q) => sum + (Number(q.score) || 0), 0) / list.length)
  : null);

/* ---------------------------------------------------------------------------
   Test names. QuizCenter saves the English name ("Multiple Choice - Colors"),
   so the Arabic interface would show English. Each known part is translated,
   and the English is put in sentence case to match the rest of the interface.
   --------------------------------------------------------------------------- */
const QUIZ_PARTS = {
  'quick review': { en: 'Quick review', ar: 'مراجعة سريعة' },
  'unit test': { en: 'Unit test', ar: 'اختبار الوحدة' },
  'your unit test': { en: 'Your unit test', ar: 'اختبار وحدتك' },
  'multiple choice': { en: 'Multiple choice', ar: 'اختيار من متعدد' },
  'unscramble words': { en: 'Unscramble words', ar: 'ترتيب الحروف' },
  'match pairs': { en: 'Match pairs', ar: 'مطابقة الأزواج' },
  'fill in the blanks': { en: 'Fill in the blanks', ar: 'املأ الفراغات' },
  'memory recall': { en: 'Memory recall', ar: 'استدعاء الذاكرة' },
  'memory match': { en: 'Memory match', ar: 'لعبة الذاكرة' },
  'color matching': { en: 'Color matching', ar: 'مطابقة الألوان' },
  'number learning': { en: 'Number learning', ar: 'تعلّم الأرقام' },
  quiz: { en: 'Test', ar: 'اختبار' },
  alphabet: { en: 'Alphabet', ar: 'الحروف' },
  colors: { en: 'Colors', ar: 'الألوان' },
  words: { en: 'Words', ar: 'الكلمات' },
  sentences: { en: 'Sentences', ar: 'الجمل' }
};

export const translateQuizName = (name, language = 'en') => {
  if (!name || typeof name !== 'string') return '';
  const lang = language === 'ar' ? 'ar' : 'en';
  return name
    .split(/\s+-\s+/)
    .map((part) => QUIZ_PARTS[part.trim().toLowerCase()]?.[lang] || part.trim())
    .join(' · ');
};

/** A badge's name in the viewer's language, whichever shape it was saved in. */
export const badgeName = (badge, language = 'en') => {
  const lang = language === 'ar' ? 'ar' : 'en';
  const def = ACHIEVEMENTS[badge?.id];
  const name = badge?.name && typeof badge.name === 'object' ? badge.name : def?.name;
  if (name && typeof name === 'object') return name[lang] || name.en || '';
  return typeof badge?.name === 'string' ? badge.name : (badge?.id || '');
};

export const badgeDescription = (badge, language = 'en') => {
  const lang = language === 'ar' ? 'ar' : 'en';
  const def = ACHIEVEMENTS[badge?.id];
  const d = badge?.description && typeof badge.description === 'object' ? badge.description : def?.description;
  if (d && typeof d === 'object') return d[lang] || d.en || '';
  return typeof badge?.description === 'string' ? badge.description : '';
};

/**
 * Everything one learner has done, in one object.
 * `now` is injectable for tests.
 */
export const getLearnerSnapshot = (email, now = Date.now()) => {
  if (!email) return null;
  const key = email.toLowerCase();

  const topics = TOPIC_IDS.map((id) => ({ id, percent: getModulePercent(key, id) }));
  const topicsDone = topics.filter((t) => t.percent >= 100).length;
  const topicsStarted = topics.filter((t) => t.percent > 0).length;

  // Saved under the email as typed at sign-up; try that and the lower-case form
  const rawQuizzes = readJSON(`stellar_quiz_history_${email}`, null)
    ?? readJSON(`stellar_quiz_history_${key}`, []);
  const quizzes = (Array.isArray(rawQuizzes) ? rawQuizzes : [])
    .filter((q) => q && quizDate(q) !== null)
    .sort((a, b) => quizDate(b) - quizDate(a));
  const recentTests = quizzes.slice(0, 3);
  const recentAvg = average(recentTests);
  const lastTest = quizzes[0] || null;

  const streak = getStreak(email);
  const badgesRaw = readJSON(`stellar_achievements_${email}`, null) ?? readJSON(`stellar_achievements_${key}`, []);
  const badges = (Array.isArray(badgesRaw) ? badgesRaw : [])
    .filter(Boolean)
    .sort((a, b) => (timeOf(b.unlockedAt || b.earnedAt) || 0) - (timeOf(a.unlockedAt || a.earnedAt) || 0));
  const points = getTotalPoints(key);
  const today = getDailyActivity(key);

  let next = null;
  try {
    const n = getNextModule(key, 'student');
    next = n ? { id: n.id, percent: n.percent, complete: n.complete } : null;
  } catch (error) {
    next = null;
  }
  const allDone = TOPIC_IDS.every((id) => topics.find((t) => t.id === id).percent >= PASS_PERCENT)
    && !!next?.complete;

  const lastActiveTimes = [timeOf(streak.lastActiveDate), lastTest ? quizDate(lastTest) : null]
    .filter((t) => t !== null);
  const lastActive = lastActiveTimes.length ? new Date(Math.max(...lastActiveTimes)).toISOString() : null;
  const idleDays = daysSince(lastActive, now);

  const hasActivity = topicsStarted > 0 || quizzes.length > 0 || points > 0 || badges.length > 0;

  return {
    email: key,
    topics,
    topicsDone,
    topicsStarted,
    quizzes,
    testsCount: quizzes.length,
    recentAvg,
    lastTest,
    currentStreak: Number(streak.currentStreak) || 0,
    longestStreak: Number(streak.longestStreak) || 0,
    daysLearned: Number(streak.totalDaysActive) || 0,
    lastActive,
    idleDays,
    badges,
    points,
    today: { count: today.count || 0, goal: today.goal, reached: !!today.reached },
    next,
    allDone,
    hasActivity
  };
};

/**
 * How things stand, as one word a page can colour and phrase:
 *   new       nothing learned yet
 *   active    learned today or yesterday
 *   quiet     2–6 days since the last visit
 *   away      a week or more
 */
export const getLearnerStatus = (snap) => {
  if (!snap || !snap.hasActivity) return 'new';
  if (snap.idleDays === null || snap.idleDays <= 1) return 'active';
  if (snap.idleDays < 7) return 'quiet';
  return 'away';
};

/** Recent tests are struggling: at least two tests, averaging under 60%. */
export const testsAreHard = (snap) => !!snap && snap.quizzes.length >= 2 && snap.recentAvg !== null && snap.recentAvg < 60;

/**
 * What is going well, what needs practice and what to do next, as keys with
 * their numbers. Each page words them in its own voice (the learner reads
 * "Continue Colors", a parent reads "Encourage Omar to continue Colors"), so
 * the advice can never disagree between screens.
 *
 * Every `next` item names the section that does it (`action`), so a page can
 * turn it into a button.
 */
export const getLearnerAdvice = (snap) => {
  const strengths = [];
  const practise = [];
  const next = [];
  if (!snap) return { strengths, practise, next };

  const hard = testsAreHard(snap);
  const status = getLearnerStatus(snap);
  const alphabet = snap.topics.find((t) => t.id === 'alphabet')?.percent || 0;
  const nextTopic = snap.next?.id || 'alphabet';

  // Going well
  if (snap.quizzes.length >= 2 && snap.recentAvg !== null && snap.recentAvg >= 85) {
    strengths.push({ key: 'testsGreat', avg: snap.recentAvg });
  }
  const finished = snap.topics.filter((t) => t.percent >= 100).map((t) => t.id);
  if (finished.length) strengths.push({ key: 'topicsDone', topics: finished });
  if (snap.currentStreak >= 3) strengths.push({ key: 'streak', days: snap.currentStreak });
  if (snap.badges.length >= 3) strengths.push({ key: 'badges', count: snap.badges.length });

  // Needs practice
  if (hard) practise.push({ key: 'testsHard', avg: snap.recentAvg, topic: nextTopic });
  if (status === 'away') practise.push({ key: 'away', days: snap.idleDays });

  // Next steps, the most useful first
  if (!snap.hasActivity) {
    next.push({ key: 'start', topic: 'alphabet', action: 'alphabet' });
  } else if (snap.allDone) {
    next.push({ key: 'reviewAll', action: 'quiz' });
  } else {
    next.push({ key: 'continue', topic: nextTopic, percent: snap.next?.percent || 0, action: nextTopic });
  }
  if (hard) next.push({ key: 'review', topic: nextTopic, action: nextTopic });

  const lastTestDays = snap.lastTest ? daysSince(snap.lastTest.completedAt || snap.lastTest.timestamp) : null;
  const readyForTest = snap.hasActivity && !hard && !snap.allDone
    && (snap.next?.percent || 0) >= 30
    && (snap.quizzes.length === 0 || (lastTestDays !== null && lastTestDays >= 7));
  if (readyForTest) next.push({ key: 'test', topic: nextTopic, action: 'quiz' });

  if (snap.hasActivity && alphabet >= 30 && !hard) next.push({ key: 'write', action: 'handwriting' });
  if (snap.hasActivity && snap.currentStreak <= 1) next.push({ key: 'daily', action: nextTopic });

  return { strengths, practise, next };
};

/** Filter a quiz list to a period ('week' = last 7 days, 'month' = last 30, 'all'). */
export const quizzesInPeriod = (quizzes, period, now = Date.now()) => {
  if (!Array.isArray(quizzes) || period === 'all') return quizzes || [];
  const days = period === 'week' ? 7 : 30;
  const cutoff = now - days * DAY_MS;
  return quizzes.filter((q) => (quizDate(q) || 0) >= cutoff);
};

/** The same-length period just before this one (for "+12 vs last week"). */
export const quizzesInPreviousPeriod = (quizzes, period, now = Date.now()) => {
  if (!Array.isArray(quizzes) || period === 'all') return [];
  const days = period === 'week' ? 7 : 30;
  const end = now - days * DAY_MS;
  const start = now - 2 * days * DAY_MS;
  return quizzes.filter((q) => { const t = quizDate(q) || 0; return t >= start && t < end; });
};

export const averageScore = average;
