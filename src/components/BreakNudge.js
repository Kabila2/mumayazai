import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { playPopSound } from '../utils/soundEffects';
import { addLearningSeconds } from '../utils/learningTime';
import { Leaf, Wind } from 'lucide-react';
import './BreakNudge.css';

/**
 * A gentle "brain break" suggestion after a stretch of continuous learning.
 *
 * WHY
 * Sustained attention is the thing many of these learners find hardest, and
 * hyperfocus followed by a crash is the common failure. A short movement
 * break every twenty minutes or so is what their teachers and OTs ask for.
 * This is a suggestion, not a lock: it never blocks the screen, it can be
 * dismissed in one tap, and it only appears once per sitting.
 *
 * Time is counted while a learning or practice screen is open (the platform
 * passes `active`) and the tab is visible — sitting on the home page or
 * switching away does not count. The same time is added to today's learning
 * minutes (utils/learningTime.js), which the "Study time" daily task reads.
 */
const BREAK_AFTER_MS = 20 * 60 * 1000;
const TICK_MS = 15 * 1000;
const BREATHER_SECONDS = 30;

const sessionEmail = () => {
  try {
    return JSON.parse(localStorage.getItem('stellar_session') || '{}').email || null;
  } catch (error) {
    return null;
  }
};

const BreakNudge = ({ active, language = 'en' }) => {
  const [show, setShow] = useState(false);
  const [stretching, setStretching] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(BREATHER_SECONDS);
  const elapsed = useRef(0);
  const shownOnce = useRef(false);

  const tr = (en, ar) => (language === 'ar' ? ar : en);

  // One clock for both jobs: today's learning minutes (always, while a
  // learning screen is open and visible) and the break suggestion (once).
  useEffect(() => {
    if (!active) return undefined;

    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      addLearningSeconds(sessionEmail(), TICK_MS / 1000);
      if (shownOnce.current) return;
      elapsed.current += TICK_MS;
      if (elapsed.current >= BREAK_AFTER_MS) {
        shownOnce.current = true;
        setShow(true);
        playPopSound();
      }
    };

    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  }, [active]);

  // The breather itself: thirty seconds, counted down on screen so the
  // learner knows exactly when it ends, then it goes away.
  useEffect(() => {
    if (!stretching) return undefined;
    const timer = setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [stretching]);

  useEffect(() => {
    if (stretching && secondsLeft === 0) {
      setStretching(false);
      setShow(false);
    }
  }, [stretching, secondsLeft]);

  const startBreather = () => {
    setSecondsLeft(BREATHER_SECONDS);
    setStretching(true);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.aside
          className={`break-nudge ${stretching ? 'is-stretching' : ''}`}
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          lang={language === 'ar' ? 'ar' : 'en'}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          aria-label={tr('Break suggestion', 'اقتراح استراحة')}
        >
          {stretching ? (
            <>
              {/* A breathing pacer, not decoration: it grows for four seconds
                  (breathe in) and shrinks for four (breathe out), for the
                  thirty seconds of the break only. Reduced motion stops it. */}
              <motion.span
                className="break-nudge-icon break-nudge-icon--pacer"
                aria-hidden="true"
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
              >
                <Wind size={20} strokeWidth={1.75} />
              </motion.span>
              <div className="break-nudge-text" role="status">
                <strong>{tr('Breathe in, then out', 'شهيق، ثم زفير')}</strong>
                <span>{tr('Roll your shoulders and look out of a window', 'حرّك كتفيك وانظر من النافذة')}</span>
              </div>
              <span className="break-nudge-timer" aria-hidden="true">
                <bdi dir="ltr">{secondsLeft}</bdi>
              </span>
              <button type="button" className="break-nudge-btn" onClick={() => { setStretching(false); setShow(false); }}>
                {tr('Done', 'تم')}
              </button>
            </>
          ) : (
            <>
              <span className="break-nudge-icon" aria-hidden="true"><Leaf size={20} strokeWidth={1.75} /></span>
              {/* role="status" so a screen reader hears the suggestion arrive
                  without focus being pulled away from the lesson. */}
              <div className="break-nudge-text" role="status">
                <strong>{tr('You have been learning for 20 minutes', 'أنت تتعلّم منذ 20 دقيقة')}</strong>
                <span>{tr('A short stretch helps your brain keep what it learned', 'استراحة قصيرة تساعد دماغك على حفظ ما تعلّمته')}</span>
              </div>
              <div className="break-nudge-actions">
                <button
                  type="button"
                  className="break-nudge-btn break-nudge-btn--primary"
                  onClick={startBreather}
                >
                  {tr('Take a 30-second breather', 'خذ استراحة 30 ثانية')}
                </button>
                <button type="button" className="break-nudge-btn" onClick={() => setShow(false)}>
                  {tr('Keep going', 'أكمل')}
                </button>
              </div>
            </>
          )}
        </motion.aside>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default BreakNudge;
