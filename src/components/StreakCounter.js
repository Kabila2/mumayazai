import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { playStreakSound } from '../utils/soundEffects';
import { arUnit, arCount } from '../utils/arabicCounts';
import CelebrationPopup from './CelebrationPopup';
import { getTotalPoints, POINTS_CHANGED_EVENT } from '../utils/leaderboardUtils';
import {
  getStreak,
  touchStreak,
  armStreakFreeze,
  STREAK_CHANGED_EVENT
} from '../utils/streakUtils';
import { Snowflake } from 'lucide-react';
import StarMark from './StarMark';
import './StreakCounter.css';

/**
 * The streak widget on the home page.
 *
 * The streak itself is now computed in utils/streakUtils.js (and advanced by
 * the platform on mount, whatever screen the learner lands on). This widget
 * reads it, shows the milestone celebration the first time a 7 / 30 / 100-day
 * streak is reached, and offers the freeze.
 */
const StreakCounter = ({ language = 'en' }) => {
  const [streakData, setStreakData] = useState({
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: null,
    streakFreeze: false,
    totalDaysActive: 0
  });
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebrationType, setCelebrationType] = useState('');
  const [totalPoints, setTotalPoints] = useState(0);

  const translations = {
    en: {
      currentStreak: 'Streak',
      longestStreak: 'Best',
      startToday: 'Learn something today to start one',
      nextDay: (n) => `Come back tomorrow for day ${n}`,
      daysActive: 'Days active',
      totalPoints: 'Points',
      towardWeek: (n) => `${n} of 7 days to a week`,
      towardGoal: (n, goal) => `${n} of ${goal} days`,
      freezeHelp: 'A streak freeze protects your streak if you miss one day',
      freezeAvailable: 'Streak protected',
      useFreeze: 'Protect my streak',
      milestone7: '7-day streak',
      milestone30: '30-day streak',
      milestone100: '100-day streak',
      milestoneMessage: (n) => `You practiced ${n} days in a row`,
      unit: (n) => (n === 1 ? 'day' : 'days'),
      bestValue: (n) => `${n} ${n === 1 ? 'day' : 'days'}`
    },
    ar: {
      currentStreak: 'السلسلة',
      longestStreak: 'الأطول',
      startToday: 'تعلّم شيئًا اليوم لتبدأ سلسلة',
      nextDay: (n) => `عُد غدًا لليوم ${n}`,
      daysActive: 'أيام النشاط',
      totalPoints: 'النقاط',
      towardWeek: (n) => `${n} من 7 أيام لإكمال أسبوع`,
      towardGoal: (n, goal) => `${n} من ${goal} ${arUnit(goal, 'day')}`,
      freezeHelp: 'تجميد السلسلة يحميها إذا فاتك يوم واحد',
      freezeAvailable: 'السلسلة محمية',
      useFreeze: 'احمِ سلسلتي',
      milestone7: 'سلسلة 7 أيام',
      milestone30: 'سلسلة 30 يومًا',
      milestone100: 'سلسلة 100 يوم',
      milestoneMessage: (n) => `تدرّبت ${arCount(n, 'day')} متتالية`,
      unit: (n) => arUnit(n, 'day'),
      bestValue: (n) => (n === 0 ? '0' : arCount(n, 'day'))
    }
  };

  const t = translations[language] || translations.en;

  const getCurrentUserEmail = () => {
    try {
      const session = JSON.parse(localStorage.getItem('stellar_session') || '{}');
      return session.email || null;
    } catch (error) {
      return null;
    }
  };

  // Read the streak, advance it for today if the platform has not already, and
  // celebrate a milestone reached right now.
  useEffect(() => {
    const email = getCurrentUserEmail();
    if (!email) return undefined;

    const result = touchStreak(email);
    setStreakData(result.data);
    if (result.milestone) {
      showMilestoneCelebration(`milestone${result.milestone}`);
    } else if (result.extended && result.data.currentStreak > 1) {
      playStreakSound();
    }

    const sync = () => setStreakData(getStreak(email));
    window.addEventListener(STREAK_CHANGED_EVENT, sync);
    return () => window.removeEventListener(STREAK_CHANGED_EVENT, sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Points total for the summary strip (same source as the points bar)
  useEffect(() => {
    const email = getCurrentUserEmail();
    if (!email) return undefined;
    const read = () => setTotalPoints(getTotalPoints(email));
    read();
    window.addEventListener(POINTS_CHANGED_EVENT, read);
    return () => window.removeEventListener(POINTS_CHANGED_EVENT, read);
  }, []);

  // The milestone goes through the same CelebrationPopup as finishing a
  // lesson, so it honours quiet celebrations, reduced motion and the
  // celebration style the learner unlocked, plays its own chime once, and
  // closes itself (no stray timer left running if the learner navigates away).
  const showMilestoneCelebration = (type) => {
    setCelebrationType(type);
    setShowCelebration(true);
  };

  const closeCelebration = useCallback(() => setShowCelebration(false), []);

  const handleUseFreeze = () => {
    const email = getCurrentUserEmail();
    if (!email) return;
    setStreakData(armStreakFreeze(email));
  };

  const current = streakData.currentStreak;
  const streakWord = (count) => t.unit(count);
  const hint = current < 1 ? t.startToday : t.nextDay(current + 1);

  // The next milestone the learner is walking toward (the same 7 / 30 / 100
  // that trigger the celebration). The first week is drawn as seven marks,
  // one per day, so a single day already fills something.
  const goal = current < 7 ? 7 : current < 30 ? 30 : 100;
  const showWeek = goal === 7;
  const goalPercent = Math.min(100, Math.round((current / goal) * 100));

  return (
    <div className="streak-counter-container">
      <section className="sc-card" aria-labelledby="sc-label">
        <h3 className="sc-label" id="sc-label">{t.currentStreak}</h3>
        <p className="sc-figure">
          <motion.strong
            key={current}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {current}
          </motion.strong>
          <span className="sc-figure-unit">{streakWord(current)}</span>
        </p>
        <p className="sc-hint">{hint}</p>

        {current < 100 && (
          <div className="sc-track">
            {showWeek ? (
              <ol className="sc-week" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <li key={i} className={i < current ? 'is-earned' : ''}>
                    {i < current ? <StarMark size={16} /> : <span className="sc-week-dot" />}
                  </li>
                ))}
              </ol>
            ) : (
              <div className="sc-bar sc-progress-track" aria-hidden="true">
                <span className="sc-progress-fill" style={{ width: `${goalPercent}%` }} />
              </div>
            )}
            <span className="sc-track-label">
              {showWeek ? t.towardWeek(current) : t.towardGoal(current, goal)}
            </span>
          </div>
        )}

        <dl className="sc-stats">
          <div className="sc-stat">
            <dt>{t.longestStreak}</dt>
            <dd>{t.bestValue(streakData.longestStreak)}</dd>
          </div>
          <div className="sc-stat">
            <dt>{t.daysActive}</dt>
            <dd>{streakData.totalDaysActive}</dd>
          </div>
          <div className="sc-stat">
            <dt>{t.totalPoints}</dt>
            <dd className="sc-stat-points">
              <StarMark size={14} className="sc-star" />
              {totalPoints}
            </dd>
          </div>
        </dl>

        {current >= 3 && !streakData.streakFreeze && (
          <>
            <button
              type="button"
              className="sc-freeze-btn"
              onClick={handleUseFreeze}
              aria-describedby="sc-freeze-help"
            >
              <Snowflake size={16} strokeWidth={1.75} aria-hidden="true" />
              {t.useFreeze}
            </button>
            {/* Said on screen, not only in a hover title a tablet never shows. */}
            <p className="sc-freeze-help" id="sc-freeze-help">{t.freezeHelp}</p>
          </>
        )}

        {streakData.streakFreeze && (
          <div className="sc-freeze-active" role="status" title={t.freezeHelp}>
            <Snowflake size={16} strokeWidth={1.75} aria-hidden="true" />
            {t.freezeAvailable}
          </div>
        )}
      </section>

      {/* Milestone celebration */}
      <CelebrationPopup
        show={showCelebration}
        message={celebrationType ? `${t[celebrationType]}. ${t.milestoneMessage(current)}` : ''}
        onClose={closeCelebration}
        language={language}
        userEmail={getCurrentUserEmail()}
      />
    </div>
  );
};

export default StreakCounter;
