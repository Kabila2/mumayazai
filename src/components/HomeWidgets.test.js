/**
 * Logic behind the home widgets: leaderboard ties, points-bar ranks, the
 * once-a-day goal celebration, and the leaderboard showing a learner's
 * current name.
 */
import React from 'react';
import { render, screen, act } from '@testing-library/react';
import HomeLeaderboard, { rankRows } from './HomeLeaderboard';
import { getRankProgress } from './TotalPointsBar';
import { claimGoalCelebration } from './DailyGoalRing';
import { initializeUserStats, recordLearningPoints } from '../utils/leaderboardUtils';

beforeEach(() => localStorage.clear());

describe('rankRows', () => {
  it('shares a place between equal totals and skips the next one', () => {
    const ranked = rankRows([
      { email: 'a', totalPoints: 310 },
      { email: 'b', totalPoints: 240 },
      { email: 'c', totalPoints: 240 },
      { email: 'd', totalPoints: 100 }
    ]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 2, 4]);
  });

  it('puts everyone first when everyone is level', () => {
    expect(rankRows([{ totalPoints: 5 }, { totalPoints: 5 }]).map((r) => r.rank)).toEqual([1, 1]);
  });
});

describe('getRankProgress (points bar)', () => {
  it.each([
    [0, 'bronze', 'silver', 100],
    [99, 'bronze', 'silver', 1],
    [100, 'silver', 'gold', 100],
    [240, 'gold', 'platinum', 60],
    [300, 'platinum', 'diamond', 200],
    [500, 'diamond', null, 0],
    [5000, 'diamond', null, 0]
  ])('%i points is %s', (points, current, next, needed) => {
    const result = getRankProgress(points);
    expect(result.current.id).toBe(current);
    expect(result.next ? result.next.id : null).toBe(next);
    expect(result.pointsNeeded).toBe(needed);
    expect(result.percent).toBeGreaterThanOrEqual(0);
    expect(result.percent).toBeLessThanOrEqual(100);
  });
});

describe('claimGoalCelebration', () => {
  it('says yes once per learner per day', () => {
    expect(claimGoalCelebration('sara@x.com')).toBe(true);
    expect(claimGoalCelebration('sara@x.com')).toBe(false);
    expect(claimGoalCelebration('SARA@x.com')).toBe(false);
    expect(claimGoalCelebration('omar@x.com')).toBe(true);
  });

  it('celebrates again on a new day', () => {
    localStorage.setItem('stellar_goal_celebrated_sara@x.com', 'Mon Jan 01 2001');
    expect(claimGoalCelebration('sara@x.com')).toBe(true);
  });

  it('never celebrates without a learner', () => {
    expect(claimGoalCelebration(null)).toBe(false);
  });
});

describe('HomeLeaderboard', () => {
  const addUser = (email, name, points) => {
    const users = JSON.parse(localStorage.getItem('stellar_users') || '{}');
    users[email] = { name, email, role: 'student' };
    localStorage.setItem('stellar_users', JSON.stringify(users));
    initializeUserStats(email, name);
    if (points) recordLearningPoints(email, points, 'test');
  };

  it('shows an inviting empty board when nobody has points yet', () => {
    addUser('sara@x.com', 'Sara', 0);
    render(<HomeLeaderboard userEmail="sara@x.com" />);
    expect(screen.getByText('First place is free')).toBeInTheDocument();
  });

  it('shows the current account name, not the name saved with the stats', () => {
    addUser('sara@x.com', 'Sara', 50);
    const users = JSON.parse(localStorage.getItem('stellar_users'));
    users['sara@x.com'].name = 'Sara Ali';
    localStorage.setItem('stellar_users', JSON.stringify(users));
    render(<HomeLeaderboard userEmail="sara@x.com" />);
    expect(screen.getByText('Sara Ali')).toBeInTheDocument();
  });

  it('updates when Profile settings saves a new name', () => {
    addUser('sara@x.com', 'Sara', 50);
    render(<HomeLeaderboard userEmail="sara@x.com" />);
    const users = JSON.parse(localStorage.getItem('stellar_users'));
    users['sara@x.com'].name = 'Sara Ali';
    localStorage.setItem('stellar_users', JSON.stringify(users));
    act(() => { window.dispatchEvent(new Event('userDataUpdated')); });
    expect(screen.getByText('Sara Ali')).toBeInTheDocument();
  });

  it('tells the learner the next small step up', () => {
    addUser('omar@x.com', 'Omar', 310);
    addUser('sara@x.com', 'Sara', 240);
    render(<HomeLeaderboard userEmail="sara@x.com" />);
    expect(screen.getByText('71 more points to move up to 1st place')).toBeInTheDocument();
  });

  it('says so when first place is shared', () => {
    addUser('lina@x.com', 'Lina', 240);
    addUser('sara@x.com', 'Sara', 240);
    render(<HomeLeaderboard userEmail="sara@x.com" />);
    expect(screen.getByText(/You share first place/)).toBeInTheDocument();
  });
});
