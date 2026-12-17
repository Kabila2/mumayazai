import React, { useCallback, useEffect, useState } from 'react';
import { getDailyActivity, DAILY_GOAL_EVENT, POINT_VALUES } from '../utils/pointsUtils';
import { arCount } from '../utils/arabicCounts';
import CelebrationPopup from './CelebrationPopup';
import { POINTS_CHANGED_EVENT } from '../utils/leaderboardUtils';
import StarMark from './StarMark';
import './DailyGoalRing.css';

/**
 * Today's goal, as a ring: "3 of 5 things done today".
 *
 * WHY
 * "Finish the alphabet" is weeks away; a child with ADHD cannot feel it.
 * "Do five things today" can be finished before lunch, and the ring filling
 * up is the whole reward loop in one glance. The count is kept by
 * pointsUtils, so every lesson, quiz and game feeds it without knowing.
 */
const SIZE = 96;
const STROKE = 8;
const RADIUS = (SIZE - STROKE) / 2;
const CENTER = SIZE / 2;
// Gap between segments, in degrees. Round caps add half a stroke at each end,
// so the visible gap is a little smaller than this.
const GAP_DEG = 16;

const polar = (deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [CENTER + RADIUS * Math.cos(rad), CENTER + RADIUS * Math.sin(rad)];
};

/** One arc of the ring, from startDeg to endDeg (clockwise, 0 = top). */
const arcPath = (startDeg, endDeg) => {
  const [x1, y1] = polar(startDeg);
  const [x2, y2] = polar(endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${RADIUS} ${RADIUS} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

/**
 * The day the goal was last celebrated, per learner. Ends in the email, so
 * the storage registry treats it as the learner's own data (exported with it,
 * cleared with it).
 */
const celebratedKey = (email) => `stellar_goal_celebrated_${email.toLowerCase()}`;

/**
 * True exactly once per learner per day: the first time this is asked after
 * the goal is reached. The answer is written down before it is returned, so
 * a re-render, a second mount or a reload the same day never celebrates twice.
 */
export const claimGoalCelebration = (email) => {
  if (!email) return false;
  const today = new Date().toDateString();
  try {
    if (localStorage.getItem(celebratedKey(email)) === today) return false;
    localStorage.setItem(celebratedKey(email), today);
    return true;
  } catch (error) {
    return false;
  }
};

const DailyGoalRing = ({ userEmail, language = 'en', compact = false }) => {
  const [activity, setActivity] = useState(() => getDailyActivity(userEmail));
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    const read = () => setActivity(getDailyActivity(userEmail));
    read();
    window.addEventListener(DAILY_GOAL_EVENT, read);
    window.addEventListener(POINTS_CHANGED_EVENT, read);
    return () => {
      window.removeEventListener(DAILY_GOAL_EVENT, read);
      window.removeEventListener(POINTS_CHANGED_EVENT, read);
    };
  }, [userEmail]);

  // Reaching the goal is celebrated once a day, here on the home page: the
  // learner reaches it in the middle of a lesson, where a popup would get in
  // the way, and sees the full ring when they come back. CelebrationPopup
  // brings quiet celebrations, reduced motion and the unlocked style with it.
  useEffect(() => {
    if (compact || !activity.reached) return;
    if (claimGoalCelebration(userEmail)) setCelebrate(true);
  }, [activity.reached, compact, userEmail]);

  const closeCelebration = useCallback(() => setCelebrate(false), []);

  const tr = (en, ar) => (language === 'ar' ? ar : en);
  const goal = Math.max(1, activity.goal);
  const done = Math.min(activity.count, goal);

  const label = activity.reached
    ? tr('Goal reached', 'تحقّق الهدف')
    : tr(`${goal - done} to go`, `بقي ${arCount(goal - done, 'activity')}`);

  // One segment per activity: the ring reads as "five things", and each thing
  // the learner does turns one segment star gold.
  const step = 360 / goal;
  const segments = Array.from({ length: goal }, (_, i) => ({
    d: goal === 1
      ? arcPath(0, 359.9)
      : arcPath(i * step + GAP_DEG / 2, (i + 1) * step - GAP_DEG / 2),
    earned: i < done
  }));

  const bonus = POINT_VALUES.DAILY_GOAL_REACHED;

  return (
    <>
      <div
        className={`daily-goal ${activity.reached ? 'is-reached' : ''} ${compact ? 'is-compact' : ''}`}
        role="img"
        aria-label={tr(
          `Today's goal: ${done} of ${goal} activities done. ${label}`,
          `هدف اليوم: ${done} من ${arCount(goal, 'activity')}. ${label}`
        )}
      >
        <div className="daily-goal-dial">
          <svg className="daily-goal-ring" width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
            {segments.map((seg, i) => (
              <path
                key={i}
                d={seg.d}
                className={seg.earned ? 'daily-goal-fill' : 'daily-goal-track'}
                strokeWidth={STROKE}
                strokeLinecap="round"
                fill="none"
              />
            ))}
          </svg>
          <span className="daily-goal-center" aria-hidden="true">
            {activity.reached ? (
              <StarMark size={compact ? 22 : 30} className="daily-goal-star" />
            ) : (
              <>
                <span className="daily-goal-count">{done}</span>
                {!compact && <span className="daily-goal-of">{tr(`of ${goal}`, `من ${goal}`)}</span>}
              </>
            )}
          </span>
        </div>
        {!compact && (
          <div className="daily-goal-text">
            <span className="daily-goal-title">{tr("Today's goal", 'هدف اليوم')}</span>
            <span className="daily-goal-label">{label}</span>
            <span className="daily-goal-hint">
              {activity.reached
                ? tr('Anything more today is extra', 'كل ما تفعله الآن إضافة')
                : tr('Each lesson, game or quiz counts', 'كل درس أو لعبة أو اختبار يُحسب')}
            </span>
          </div>
        )}
      </div>
      <CelebrationPopup
        show={celebrate}
        message={tr(
          `Today's goal reached. You earned ${bonus} bonus points`,
          `حققت هدف اليوم، وكسبت ${arCount(bonus, 'point')} إضافية`
        )}
        onClose={closeCelebration}
        language={language}
        userEmail={userEmail}
      />
    </>
  );
};

export default DailyGoalRing;
