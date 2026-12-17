/**
 * One learner's progress, read the same way by the Progress page, the
 * progress report and the parent dashboard.
 */
import {
  getLearnerSnapshot,
  getLearnerStatus,
  getLearnerAdvice,
  translateQuizName,
  badgeName,
  quizzesInPeriod,
  quizzesInPreviousPeriod,
  daysSince,
  testsAreHard
} from './learnerSnapshot';

const KID = 'kid@x.com';
const DAY = 24 * 60 * 60 * 1000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
const L = (n) => Array.from({ length: n }, (_, i) => `i${i}`);

const seed = ({ modules = {}, quizzes = [], streak = null, badges = [], points = 0 } = {}) => {
  localStorage.setItem('stellar_module_progress', JSON.stringify({ [KID]: modules }));
  localStorage.setItem(`stellar_quiz_history_${KID}`, JSON.stringify(quizzes));
  if (streak) localStorage.setItem(`stellar_streak_${KID}`, JSON.stringify(streak));
  localStorage.setItem(`stellar_achievements_${KID}`, JSON.stringify(badges));
  localStorage.setItem('stellar_user_stats', JSON.stringify({ [KID]: { email: KID, totalPoints: points } }));
};

beforeEach(() => localStorage.clear());

describe('translateQuizName', () => {
  it('translates each part of a saved English name into Arabic', () => {
    expect(translateQuizName('Multiple Choice - Colors', 'ar')).toBe('اختيار من متعدد · الألوان');
    expect(translateQuizName('Quick Review', 'ar')).toBe('مراجعة سريعة');
  });

  it('puts English names in sentence case', () => {
    expect(translateQuizName('Unit Test - Alphabet', 'en')).toBe('Unit test · Alphabet');
  });

  it('leaves unknown names as they are', () => {
    expect(translateQuizName('My own quiz', 'ar')).toBe('My own quiz');
    expect(translateQuizName(undefined, 'en')).toBe('');
  });
});

describe('badgeName', () => {
  it('reads a bilingual saved name, or the definition by id', () => {
    expect(badgeName({ id: 'x', name: { en: 'Star', ar: 'نجمة' } }, 'ar')).toBe('نجمة');
    expect(badgeName({ id: 'first_quiz' }, 'en')).toBe('Quiz Beginner');
  });
});

describe('getLearnerSnapshot', () => {
  it('reads topics, tests (newest first), streak, badges and points', () => {
    seed({
      modules: { alphabet: { learned: L(28), total: 28 }, colors: { learned: L(6), total: 12 } },
      quizzes: [{ score: 50, completedAt: ago(10) }, { score: 90, completedAt: ago(1) }, { score: 70, completedAt: ago(3) }],
      streak: { currentStreak: 4, longestStreak: 6, totalDaysActive: 19, lastActiveDate: new Date().toDateString() },
      badges: [{ id: 'first_quiz' }],
      points: 120
    });
    const snap = getLearnerSnapshot(KID);
    expect(snap.topics.find((t) => t.id === 'alphabet').percent).toBe(100);
    expect(snap.topics.find((t) => t.id === 'colors').percent).toBe(50);
    expect(snap.topicsDone).toBe(1);
    expect(snap.quizzes.map((q) => q.score)).toEqual([90, 70, 50]);
    expect(snap.recentAvg).toBe(70);
    expect(snap.currentStreak).toBe(4);
    expect(snap.daysLearned).toBe(19);
    expect(snap.badges).toHaveLength(1);
    expect(snap.points).toBeGreaterThanOrEqual(120);
    expect(snap.idleDays).toBe(0);
    expect(snap.hasActivity).toBe(true);
  });

  it('is empty, not broken, for a learner with nothing saved', () => {
    const snap = getLearnerSnapshot(KID);
    expect(snap.hasActivity).toBe(false);
    expect(snap.recentAvg).toBeNull();
    expect(getLearnerStatus(snap)).toBe('new');
  });
});

describe('getLearnerStatus', () => {
  const withIdle = (idleDays) => ({ hasActivity: true, idleDays });
  it('is active for today or yesterday, quiet within a week, away after', () => {
    expect(getLearnerStatus(withIdle(0))).toBe('active');
    expect(getLearnerStatus(withIdle(1))).toBe('active');
    expect(getLearnerStatus(withIdle(4))).toBe('quiet');
    expect(getLearnerStatus(withIdle(9))).toBe('away');
    expect(getLearnerStatus(null)).toBe('new');
  });
});

describe('getLearnerAdvice', () => {
  it('starts a new learner on the alphabet', () => {
    const advice = getLearnerAdvice(getLearnerSnapshot(KID));
    expect(advice.next[0]).toMatchObject({ key: 'start', action: 'alphabet' });
  });

  it('puts the next lesson first, with a button to it', () => {
    seed({
      modules: { alphabet: { learned: L(28), total: 28 }, colors: { learned: L(6), total: 12 } },
      quizzes: [{ score: 90, completedAt: ago(1) }],
      streak: { currentStreak: 4, totalDaysActive: 5, lastActiveDate: new Date().toDateString() },
      badges: [{ id: 'alphabet_intermediate' }]
    });
    const advice = getLearnerAdvice(getLearnerSnapshot(KID));
    expect(advice.next[0]).toMatchObject({ key: 'continue', topic: 'colors', action: 'colors', percent: 50 });
    expect(advice.strengths.map((s) => s.key)).toEqual(expect.arrayContaining(['topicsDone', 'streak']));
  });

  it('flags hard tests and suggests going over the lesson', () => {
    seed({
      modules: { alphabet: { learned: L(10), total: 28 } },
      quizzes: [{ score: 40, completedAt: ago(1) }, { score: 50, completedAt: ago(2) }],
      streak: { currentStreak: 1, totalDaysActive: 3, lastActiveDate: new Date().toDateString() }
    });
    const snap = getLearnerSnapshot(KID);
    expect(testsAreHard(snap)).toBe(true);
    const advice = getLearnerAdvice(snap);
    expect(advice.practise.map((p) => p.key)).toContain('testsHard');
    expect(advice.next.map((n) => n.key)).toContain('review');
  });

  it('notices a learner who has been away for a week', () => {
    seed({
      modules: { alphabet: { learned: L(10), total: 28 } },
      streak: { currentStreak: 0, totalDaysActive: 3, lastActiveDate: new Date(Date.now() - 9 * DAY).toDateString() }
    });
    const advice = getLearnerAdvice(getLearnerSnapshot(KID));
    expect(advice.practise).toEqual(expect.arrayContaining([expect.objectContaining({ key: 'away', days: 9 })]));
  });
});

describe('periods', () => {
  const quizzes = [{ score: 1, completedAt: ago(2) }, { score: 2, completedAt: ago(10) }, { score: 3, completedAt: ago(40) }];
  it('filters a week, a month and all time', () => {
    expect(quizzesInPeriod(quizzes, 'week')).toHaveLength(1);
    expect(quizzesInPeriod(quizzes, 'month')).toHaveLength(2);
    expect(quizzesInPeriod(quizzes, 'all')).toHaveLength(3);
  });
  it('finds the period before, for the comparison', () => {
    expect(quizzesInPreviousPeriod(quizzes, 'week').map((q) => q.score)).toEqual([2]);
    expect(quizzesInPreviousPeriod(quizzes, 'month').map((q) => q.score)).toEqual([3]);
    expect(quizzesInPreviousPeriod(quizzes, 'all')).toEqual([]);
  });
  it('counts calendar days', () => {
    expect(daysSince(new Date().toISOString())).toBe(0);
    expect(daysSince(null)).toBeNull();
  });
});
