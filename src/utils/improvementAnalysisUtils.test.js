/**
 * What the parent dashboard says about a child: in the parent's language,
 * from what is actually measured, and never "Infinity%".
 */
import {
  analyzeAreasForImprovement,
  calculateImprovementScore,
  generateLearningRecommendations,
  getLearningInsights
} from './improvementAnalysisUtils';

const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  return d.toISOString().split('T')[0];
};
const days = (minutes) => minutes.map((m, i) => ({ date: day(minutes.length - 1 - i), timeSpent: m, sessions: m ? 1 : 0, messages: m ? 4 : 0 }));

const child = { email: 'kid@x.com', progressData: { achievements: [] } };
const noTutor = { totalSessions: 0, averageSessionTime: 0, averageMessagesPerSession: 0, topicsExplored: [], dailyActivity: days([0, 0, 0, 0, 0, 0, 0]) };

const learning = (over = {}) => ({
  hasActivity: true,
  idleDays: 0,
  currentStreak: 4,
  topics: [{ id: 'alphabet', percent: 100 }, { id: 'colors', percent: 50 }, { id: 'words', percent: 0 }, { id: 'sentences', percent: 0 }],
  topicsDone: 1,
  quizzes: [{ score: 90 }, { score: 80 }],
  testsCount: 2,
  recentAvg: 85,
  badges: [{ id: 'a' }, { id: 'b' }],
  next: { id: 'colors', percent: 50, complete: false },
  allDone: false,
  ...over
});

describe('getLearningInsights', () => {
  it('does not compare against a week with no time (used to say "Infinity%")', () => {
    const stats = { dailyActivity: days([0, 0, 0, 0, 0, 0, 0, 10, 12, 0, 8, 0, 9, 7]) };
    const text = JSON.stringify(getLearningInsights(stats, 'en'));
    expect(text).not.toMatch(/Infinity|NaN/);
    expect(text).toMatch(/fresh start/i);
  });

  it('compares two full weeks, in Arabic too', () => {
    const stats = { dailyActivity: days([5, 5, 5, 5, 5, 5, 5, 10, 10, 10, 10, 10, 10, 10]) };
    const en = getLearningInsights(stats, 'en');
    expect(en[0]).toMatchObject({ type: 'positive', title: 'More time this week' });
    const ar = getLearningInsights(stats, 'ar');
    expect(ar[0].title).toBe('وقت أكثر هذا الأسبوع');
  });

  it('only compares when a whole earlier week is there', () => {
    const stats = { dailyActivity: days([10, 0, 0, 0, 0, 0, 0, 5]) };
    expect(getLearningInsights(stats, 'en').some((i) => /week/.test(i.title))).toBe(false);
  });
});

describe('analyzeAreasForImprovement', () => {
  it('does not call a child who learns from the lessons inactive just because the tutor is unused', () => {
    const areas = analyzeAreasForImprovement(noTutor, child, 'en', learning());
    expect(areas).toEqual([]);
  });

  it('raises hard tests and a long absence first, in the chosen language', () => {
    const snap = learning({ idleDays: 9, recentAvg: 45, quizzes: [{ score: 40 }, { score: 50 }] });
    const en = analyzeAreasForImprovement(noTutor, child, 'en', snap);
    expect(en.map((a) => a.issue)).toEqual(expect.arrayContaining(['No learning for 9 days', 'Tests are hard right now']));
    expect(en[0].severity).toBe('high');
    const ar = analyzeAreasForImprovement(noTutor, child, 'ar', snap);
    expect(ar.map((a) => a.issue)).toEqual(expect.arrayContaining(['الاختبارات صعبة الآن']));
    // every word shown to the parent is Arabic
    const shown = ar.map((a) => [a.issue, a.description, a.suggestion].join(' ')).join(' ');
    expect(shown).not.toMatch(/[A-Za-z]/);
  });

  it('writes in the app voice: no exclamation marks', () => {
    const tutor = { totalSessions: 6, averageSessionTime: 3, averageMessagesPerSession: 1, topicsExplored: [], dailyActivity: days([20, 20, 20, 0, 0, 0, 0]) };
    const all = JSON.stringify(analyzeAreasForImprovement(tutor, child, 'en', learning({ badges: [] })));
    expect(all).not.toMatch(/!/);
  });
});

describe('calculateImprovementScore', () => {
  it('is 0 for a child with nothing recorded (it used to start at a free 50)', () => {
    expect(calculateImprovementScore(noTutor, child, learning({ hasActivity: false }))).toBe(0);
    expect(calculateImprovementScore(noTutor, child, null)).toBe(0);
  });

  it('rises with regular learning, progress, tests and badges, up to 100', () => {
    const low = calculateImprovementScore(noTutor, child, learning({ idleDays: 9, recentAvg: 40, badges: [] }));
    const high = calculateImprovementScore(noTutor, child, learning({ currentStreak: 6, recentAvg: 95, badges: Array(6).fill({}) }));
    expect(high).toBeGreaterThan(low);
    expect(high).toBeLessThanOrEqual(100);
  });
});

describe('generateLearningRecommendations', () => {
  it('starts a new learner on the alphabet, with the section to open', () => {
    const recs = generateLearningRecommendations(noTutor, child, 'en', learning({ hasActivity: false }));
    expect(recs[0]).toMatchObject({ title: 'Start with the alphabet', action: 'alphabet' });
  });

  it('names the next topic, in Arabic too', () => {
    expect(generateLearningRecommendations(noTutor, child, 'en', learning())[0].title).toBe('Continue Colors');
    expect(generateLearningRecommendations(noTutor, child, 'ar', learning())[0].title).toBe('متابعة الألوان');
  });
});
