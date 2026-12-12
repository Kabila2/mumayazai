/**
 * Efficiency tests.
 *
 * Each test builds a class of 1,000 students, which is far more than one
 * device will hold in real use, runs one operation, and fails if it takes
 * longer than the time limit. The limit (200 ms) is five times stricter than
 * the one second allowed by success criterion 4, so slow code is caught long
 * before a learner would notice it. The measured time is printed as well.
 */
import { getLeaderboardData, getPointsStanding, getTotalPoints } from './leaderboardUtils';
import { awardPoints, POINT_VALUES } from './pointsUtils';

// Sounds cannot play in the test environment, so they are switched off here
jest.mock('./soundEffects');

const CLASS_SIZE = 1000;
const LIMIT_MS = 200;
const LEARNER = 'student500@x.com';

/** Run fn once and return how many milliseconds it took. */
const timeIt = (fn) => {
  const start = performance.now();
  fn();
  return performance.now() - start;
};

const report = (what, ms) =>
  // eslint-disable-next-line no-console
  console.log(`${what}: ${ms.toFixed(1)} ms (limit ${LIMIT_MS} ms)`);

beforeEach(() => {
  localStorage.clear();
  // All 1,000 students are written in one go. Their points are spread out
  // so that the list really has to be sorted.
  const stats = {};
  for (let i = 0; i < CLASS_SIZE; i += 1) {
    const email = `student${i}@x.com`;
    stats[email] = {
      email,
      name: `Student ${i}`,
      totalPoints: (i * 37) % 5000,
      learningPoints: 0,
      dailyTaskPoints: 0,
      totalChats: 0,
      totalMessages: 0,
      totalTimeSpent: 0,
      taskStreak: 0
    };
  }
  localStorage.setItem('stellar_user_stats', JSON.stringify(stats));
});

describe('leaderboard with 1,000 students (success criterion 7)', () => {
  it('builds the top ten, highest first, within the time limit', () => {
    let board;
    const ms = timeIt(() => {
      board = getLeaderboardData();
    });
    report('Leaderboard for 1,000 students', ms);

    const points = board.topPointsTotal.map((user) => user.totalPoints);
    expect(points).toHaveLength(10);
    expect(points).toEqual([...points].sort((a, b) => b - a));
    expect(ms).toBeLessThan(LIMIT_MS);
  });

  it('finds one student\'s rank within the time limit', () => {
    let standing;
    const ms = timeIt(() => {
      standing = getPointsStanding(LEARNER);
    });
    report('Rank of one student among 1,000', ms);

    expect(standing.total).toBe(CLASS_SIZE);
    expect(standing.rank).toBeGreaterThanOrEqual(1);
    expect(standing.rank).toBeLessThanOrEqual(CLASS_SIZE);
    expect(ms).toBeLessThan(LIMIT_MS);
  });
});

describe('awarding points in a class of 1,000 (success criterion 4)', () => {
  it('adds the points and saves the new total within the time limit', () => {
    const before = getTotalPoints(LEARNER);
    const ms = timeIt(() => awardPoints(LEARNER, 'LETTER_LEARNED'));
    report('Awarding points for one letter', ms);

    // At least the 5 points for the letter. Badges can add more on top.
    expect(getTotalPoints(LEARNER)).toBeGreaterThanOrEqual(before + POINT_VALUES.LETTER_LEARNED);
    expect(ms).toBeLessThan(LIMIT_MS);
  });
});
