import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getTotalPoints, POINTS_CHANGED_EVENT } from '../utils/leaderboardUtils';
import { DAILY_GOAL_EVENT } from '../utils/pointsUtils';
import { arCount } from '../utils/arabicCounts';
import StarMark from './StarMark';
import './TotalPointsBar.css';

/**
 * Always-on point readout for the learning and quiz screens.
 *
 * Reads the canonical total through getTotalPoints() — the same number the
 * progress dashboard and the Explore leaderboard show — so the three can never
 * disagree. Rank thresholds are kept in step with PointsTracker.
 */
export const RANKS = [
  // `arTo` is the name after "إلى" ("to"), with the article: إلى الفضي.
  { id: 'bronze',   minPoints: 0,   en: 'Bronze',   ar: 'برونزي',  arTo: 'البرونزي' },
  { id: 'silver',   minPoints: 100, en: 'Silver',   ar: 'فضي',     arTo: 'الفضي' },
  { id: 'gold',     minPoints: 200, en: 'Gold',     ar: 'ذهبي',    arTo: 'الذهبي' },
  { id: 'platinum', minPoints: 300, en: 'Platinum', ar: 'بلاتيني', arTo: 'البلاتيني' },
  { id: 'diamond',  minPoints: 500, en: 'Diamond',  ar: 'ماسي',    arTo: 'الماسي' }
];

export const getRankProgress = (points) => {
  let index = 0;
  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (points >= RANKS[i].minPoints) { index = i; break; }
  }

  const current = RANKS[index];
  const next = RANKS[index + 1] || null;

  if (!next) return { current, next: null, pointsNeeded: 0, percent: 100 };

  const span = next.minPoints - current.minPoints;
  const percent = Math.min(100, Math.max(0, ((points - current.minPoints) / span) * 100));

  return { current, next, pointsNeeded: next.minPoints - points, percent };
};

const TotalPointsBar = ({ userEmail, language = 'en' }) => {
  const [total, setTotal] = useState(0);
  const [delta, setDelta] = useState(null);
  // Previous total lives in a ref, not state: it only exists to spot an
  // increase, and must not itself trigger a render.
  const lastTotal = useRef(null);

  useEffect(() => {
    if (!userEmail) {
      setTotal(0);
      lastTotal.current = null;
      return undefined;
    }

    // A different user starts from a clean slate — their total is not a gain.
    lastTotal.current = null;

    const read = () => {
      const next = getTotalPoints(userEmail);

      if (lastTotal.current !== null && next > lastTotal.current) {
        const gain = next - lastTotal.current;
        // Gains that land together (a letter, then the goal bonus it
        // triggered) add up in one "+N" instead of the second replacing the
        // first; the same id keeps the chip from re-animating.
        setDelta((previous) => (previous
          ? { amount: previous.amount + gain, id: previous.id }
          : { amount: gain, id: Date.now() }));
      }

      lastTotal.current = next;
      setTotal(next);
    };

    read();
    // Points announce themselves; poll as a backstop for writes made in another
    // tab or by code that forgets to emit.
    window.addEventListener(POINTS_CHANGED_EVENT, read);
    const interval = setInterval(read, 3000);

    return () => {
      window.removeEventListener(POINTS_CHANGED_EVENT, read);
      clearInterval(interval);
    };
  }, [userEmail]);

  // Retire the "+N" flash on its own so a fresh gain restarts the timer.
  useEffect(() => {
    if (!delta) return undefined;
    const timer = setTimeout(() => setDelta(null), 2500);
    return () => clearTimeout(timer);
  }, [delta]);

  // Today's goal is usually reached in the middle of a lesson. A popup there
  // would interrupt (the full celebration waits for the home page), so the
  // bar says it quietly where the learner is already looking for points.
  const [goalNote, setGoalNote] = useState(false);
  useEffect(() => {
    const onGoal = (event) => {
      const detail = event.detail || {};
      if (!detail.justReached) return;
      if (userEmail && detail.userEmail && detail.userEmail.toLowerCase() !== userEmail.toLowerCase()) return;
      setGoalNote(true);
    };
    window.addEventListener(DAILY_GOAL_EVENT, onGoal);
    return () => window.removeEventListener(DAILY_GOAL_EVENT, onGoal);
  }, [userEmail]);

  useEffect(() => {
    if (!goalNote) return undefined;
    const timer = setTimeout(() => setGoalNote(false), 6000);
    return () => clearTimeout(timer);
  }, [goalNote]);

  if (!userEmail) return null;

  const { current, next, pointsNeeded, percent } = getRankProgress(total);
  const ar = language === 'ar';
  const rankName = ar ? current.ar : current.en;
  const label = ar ? 'مجموع النقاط' : 'Total points';
  const unit = ar ? 'نقطة' : (total === 1 ? 'point' : 'points');
  const goalText = ar ? 'حققت هدف اليوم' : "Today's goal reached";

  return (
    // A docked strip along the bottom edge, not a floating badge: the content
    // above reserves room for it (.platform-content.has-points-bar), so it
    // never sits on top of a card. No role="status" / aria-live on the bar
    // itself: the announcement lives in its own screen-reader-only span.
    <motion.aside
      className="total-points-bar"
      aria-label={`${label}: ${total}. ${rankName}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      <div className="tpb-inner">
        <div className="tpb-readout">
          <StarMark size={18} className="tpb-star" />
          <span className="tpb-value">{total}</span>
          <span className="tpb-unit">{unit}</span>
          <AnimatePresence>
            {delta && (
              <motion.span
                key={delta.id}
                className="tpb-delta"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <bdi dir="ltr">+{delta.amount}</bdi>
              </motion.span>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {goalNote && (
              <motion.span
                className="tpb-goal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                <StarMark size={14} className="tpb-goal-star" />
                {goalText}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <div className="tpb-rank">
          <span className="tpb-rank-name">{rankName}</span>
          <div className="tpb-progress-track" aria-hidden="true">
            <div className="tpb-progress-fill" style={{ width: `${percent}%` }} />
          </div>
          <span className="tpb-next">
            {next
              ? (ar
                  ? `${arCount(pointsNeeded, 'point')} إلى ${next.arTo}`
                  : `${pointsNeeded} to ${next.en}`)
              : (ar ? 'أعلى رتبة' : 'Top rank')
            }
          </span>
        </div>
      </div>

      {/* Announcer. Visually hidden via .sr-only; it only re-announces when
          the total actually changes, not on every poll. */}
      <span className="tpb-announcement sr-only" aria-live="polite">
        {`${label}: ${total}`}
        {goalNote ? `. ${goalText}` : ''}
      </span>
    </motion.aside>
  );
};

export default TotalPointsBar;
