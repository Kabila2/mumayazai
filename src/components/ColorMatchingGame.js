import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useVoiceOver } from '../hooks/useVoiceOver';
import { playClickSound, playCorrectSound, playWrongSound } from '../utils/soundEffects';
import { awardPoints } from '../utils/pointsUtils';
import CelebrationPopup from './CelebrationPopup';
import { transliterate } from '../utils/phonetics';
import StarMark from './StarMark';
import { Check, X, Clock, RotateCcw, ArrowLeft, ArrowRight, SlidersHorizontal } from 'lucide-react';
import './ColorMatchingGame.css';
import { arUnit } from '../utils/arabicCounts';

const getSessionEmail = () => {
  try {
    return JSON.parse(localStorage.getItem('stellar_session') || '{}').email || null;
  } catch (error) {
    return null;
  }
};

/** Fisher-Yates. `sort(() => Math.random() - 0.5)` is not a shuffle. */
const shuffle = (input) => {
  const array = [...input];
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
};

/** '+5 نقاط', '+30 نقطة', '+105 نقاط' — the shared Arabic count rules. */
const arPoints = (n) => `+${n} ${arUnit(n, 'point')}`;

const COLORS = [
  { name: 'Red', nameAr: 'أحمر', color: '#ef4444' },
  { name: 'Blue', nameAr: 'أزرق', color: '#3b82f6' },
  { name: 'Green', nameAr: 'أخضر', color: '#10b981' },
  { name: 'Yellow', nameAr: 'أصفر', color: '#fbbf24' },
  { name: 'Purple', nameAr: 'بنفسجي', color: '#a855f7' },
  { name: 'Orange', nameAr: 'برتقالي', color: '#f97316' },
  { name: 'Pink', nameAr: 'وردي', color: '#ec4899' },
  { name: 'Brown', nameAr: 'بني', color: '#92400e' },
  { name: 'Black', nameAr: 'أسود', color: '#1f2937' },
  { name: 'White', nameAr: 'أبيض', color: '#f9fafb' }
];

// Difficulty settings
const SETTINGS = {
  easy: { rounds: 5, options: 3, timePerRound: null },      // 5 rounds, 3 options, no timer
  medium: { rounds: 10, options: 4, timePerRound: null },   // 10 rounds, 4 options, no timer
  hard: { rounds: 15, options: 6, timePerRound: 10 }        // 15 rounds, 6 options, 10 sec timer
};

/**
 * The colour asked in each round. Every colour comes up before any comes up
 * twice, a colour is never asked twice in a row, and colours the learner
 * missed last game (`practice`) come first.
 */
const planRounds = (count, practise = []) => {
  const plan = [...practise];
  while (plan.length < count) {
    const bag = shuffle(COLORS.filter((c) => !plan.slice(-1).some((p) => p.name === c.name)));
    plan.push(...bag);
  }
  return plan.slice(0, count);
};

const ColorMatchingGame = ({ language = 'en', difficulty = 'medium', onSectionSelect }) => {
  const userEmail = useRef(getSessionEmail());
  const settings = SETTINGS[difficulty] || SETTINGS.medium;
  const totalRounds = settings.rounds;

  const [plan, setPlan] = useState(() => planRounds(totalRounds));
  const [currentRound, setCurrentRound] = useState(0);
  const [colorOptions, setColorOptions] = useState([]);
  const [feedback, setFeedback] = useState('');
  // Which swatch was the wrong pick, so only that one is marked.
  const [wrongPick, setWrongPick] = useState(null);
  const [timedOut, setTimedOut] = useState(false);
  // True once the round's answer is in (right, or the clock ran out).
  const [resolved, setResolved] = useState(false);
  const [timeLeft, setTimeLeft] = useState(settings.timePerRound);
  // One record per round: the colour, and whether it was right first time.
  const [history, setHistory] = useState([]);
  const [triedWrong, setTriedWrong] = useState(false);
  const [gameComplete, setGameComplete] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [earned, setEarned] = useState(0);
  const earnedRef = useRef(0);
  const timersRef = useRef([]);
  const gameRef = useRef(0);
  const completeRef = useRef(null);
  const closeCelebration = useCallback(() => setShowCelebration(false), []);

  const voiceOver = useVoiceOver(language, { autoPlayEnabled: true });
  const arabicVoice = useVoiceOver('ar', { autoPlayEnabled: true });

  const ar = language === 'ar';
  const targetColor = plan[currentRound] || null;

  const t = ar ? {
    title: 'مطابقة الألوان',
    instruction: 'ابحث عن هذا اللون',
    roundOf: (n, total) => `الجولة ${n} من ${total}`,
    seconds: (n) => `بقي ${n} ث`,
    firstTry: (n) => `${n} صحيحة من أول مرة`,
    correctIs: (c) => `صحيح، هذا ${c.nameAr}`,
    wrong: 'ليس تماماً، حاول مرة أخرى',
    timeUp: (c) => `انتهى الوقت، هذا ${c.nameAr}`,
    complete: 'اكتملت اللعبة',
    resultLine: (n, total) => `${n} من ${total} صحيحة من أول مرة`,
    practiseTitle: 'ألوان للتدريب',
    allRight: 'كل الألوان صحيحة من أول مرة.',
    nextPractise: 'الخطوة التالية: العب مرة أخرى، وستأتي هذه الألوان أولاً.',
    nextHarder: 'الخطوة التالية: جرّب مستوى أصعب.',
    nextDone: 'أحسنت. جرّب لعبة أخرى.',
    playAgain: 'العب مرة أخرى',
    changeLevel: 'غيّر المستوى',
    allGames: 'كل الألعاب',
    back: 'رجوع',
    points: arPoints,
    find: 'ابحث عن اللون',
    wellDone: 'انتهت اللعبة، أحسنت'
  } : {
    title: 'Color Matching',
    instruction: 'Find this color',
    roundOf: (n, total) => `Round ${n} of ${total}`,
    seconds: (n) => `${n}s left`,
    firstTry: (n) => `${n} right first time`,
    correctIs: (c) => `Correct, ${c.nameAr} is ${c.name.toLowerCase()}`,
    wrong: 'Not quite, try again',
    timeUp: (c) => `Time is up, this is ${c.nameAr}, ${c.name.toLowerCase()}`,
    complete: 'Game complete',
    resultLine: (n, total) => `${n} of ${total} right first time`,
    practiseTitle: 'Colors to practice',
    allRight: 'Every color right first time.',
    nextPractise: 'Next step: play again, and these colors come first.',
    nextHarder: 'Next step: try a harder level.',
    nextDone: 'Well done. Try another game next.',
    playAgain: 'Play again',
    changeLevel: 'Change level',
    allGames: 'All games',
    back: 'Back',
    points: (n) => `+${n} points`,
    find: 'Find the color',
    wellDone: 'Game complete, well done'
  };

  const later = (fn, ms) => {
    const game = gameRef.current;
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((x) => x !== id);
      if (game === gameRef.current) fn();
    }, ms);
    timersRef.current.push(id);
  };
  useEffect(() => () => timersRef.current.forEach(clearTimeout), []);

  const award = (type) => {
    if (!userEmail.current) return;
    const result = awardPoints(userEmail.current, type);
    if (result?.success) earnedRef.current += result.points;
  };

  /** Lay out round `index` of `roundPlan`. */
  const startRound = (index, roundPlan = plan) => {
    const target = roundPlan[index];
    const others = shuffle(COLORS.filter((c) => c.name !== target.name)).slice(0, settings.options - 1);
    setColorOptions(shuffle([...others, target]));
    setCurrentRound(index);
    setFeedback('');
    setWrongPick(null);
    setTimedOut(false);
    setResolved(false);
    setTriedWrong(false);
    setTimeLeft(settings.timePerRound);
    voiceOver.speak(t.find, true);
    arabicVoice.speak(target.nameAr, false);
  };

  useEffect(() => {
    startRound(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishGame = () => {
    award('GAME_COMPLETED');
    setEarned(earnedRef.current);
    setGameComplete(true);
    setShowCelebration(true);
    voiceOver.speak(t.wellDone, true);
  };

  /** The round is over: record it, then the next round (or the end). */
  const endRound = (record, delay) => {
    setResolved(true);
    setHistory((list) => [...list, record]);
    later(() => {
      if (currentRound + 1 >= totalRounds) finishGame();
      else startRound(currentRound + 1);
    }, delay);
  };

  // Hard mode's clock. It depends on `resolved` and the round as well as the
  // time, so a new round always restarts it — before, answering inside the
  // first second left the next round's clock frozen at 10.
  useEffect(() => {
    if (timeLeft === null || gameComplete || resolved) return undefined;
    if (timeLeft === 0) {
      setTimedOut(true);
      setFeedback('timeout');
      playWrongSound();
      voiceOver.speak(ar ? 'انتهى الوقت' : 'Time is up', true);
      arabicVoice.speak(targetColor.nameAr, false);
      endRound({ color: targetColor, firstTry: false, timedOut: true }, 2500);
      return undefined;
    }
    const tick = setTimeout(() => setTimeLeft((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, gameComplete, resolved, currentRound]);

  useEffect(() => {
    if (gameComplete && completeRef.current) completeRef.current.focus();
  }, [gameComplete]);

  const handleColorClick = (selectedColor) => {
    if (resolved || gameComplete) return;
    playClickSound();

    if (selectedColor.name === targetColor.name) {
      setFeedback('correct');
      setWrongPick(null);
      // Inline feedback and a chime per round; the popup is saved for the end.
      playCorrectSound();
      // The game's own count is for the screen; the global points are what
      // the leaderboard, rewards and daily goal count.
      award('GAME_ROUND_CORRECT');
      voiceOver.speak(ar ? 'صحيح' : 'Correct', true);
      arabicVoice.speak(selectedColor.nameAr, false);
      endRound({ color: targetColor, firstTry: !triedWrong, timedOut: false }, 1500);
    } else {
      setFeedback('wrong');
      setWrongPick(selectedColor.name);
      setTriedWrong(true);
      playWrongSound();
      voiceOver.speak(ar ? 'حاول مرة أخرى' : 'Try again', true);
      later(() => {
        setFeedback((f) => (f === 'wrong' ? '' : f));
        setWrongPick(null);
      }, 1200);
    }
  };

  /** A new game; colours missed last time come first. */
  const resetGame = (practise = []) => {
    playClickSound();
    gameRef.current += 1;
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    earnedRef.current = 0;
    const nextPlan = planRounds(totalRounds, practise.slice(0, totalRounds));
    setPlan(nextPlan);
    setHistory([]);
    setEarned(0);
    setGameComplete(false);
    setShowCelebration(false);
    startRound(0, nextPlan);
  };

  const firstTryCount = history.filter((r) => r.firstTry).length;
  const BackIcon = ar ? ArrowRight : ArrowLeft;
  const backButton = onSectionSelect && (
    <button type="button" className="game-back" onClick={() => { playClickSound(); onSectionSelect('quiz'); }}>
      <BackIcon size={18} strokeWidth={1.75} aria-hidden="true" />
      {t.back}
    </button>
  );

  if (gameComplete) {
    // Each colour that needed a second try (or ran out of time), once.
    const missed = [];
    history.forEach((r) => {
      if (!r.firstTry && !missed.some((c) => c.name === r.color.name)) missed.push(r.color);
    });
    let nextStep = t.nextDone;
    if (missed.length) nextStep = t.nextPractise;
    else if (difficulty !== 'hard' && onSectionSelect) nextStep = t.nextHarder;

    return (
      <div className="color-game-container" dir={ar ? 'rtl' : 'ltr'}>
        {backButton}
        <motion.section
          className="game-complete-screen"
          tabIndex={-1}
          ref={completeRef}
          aria-labelledby="color-complete-title"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <h1 className="complete-title" id="color-complete-title">{t.complete}</h1>
          <p className="complete-score">
            <span className="complete-score-value">{firstTryCount}/{totalRounds}</span>
            <span className="complete-score-label">{t.resultLine(firstTryCount, totalRounds)}</span>
          </p>
          {earned > 0 && (
            <p className="final-score">
              <StarMark size={16} className="earned-star" />
              {t.points(earned)}
            </p>
          )}

          {missed.length > 0 ? (
            <div className="complete-practise">
              <h2 className="complete-practise-title">{t.practiseTitle}</h2>
              <ul className="complete-practise-list">
                {missed.map((c) => (
                  <li key={c.name} className="practise-item">
                    <span className={`practise-swatch ${c.name === 'White' ? 'is-white' : ''}`} style={{ backgroundColor: c.color }} aria-hidden="true" />
                    <span className="practise-arabic mz-arabic-display" lang="ar" dir="rtl">{c.nameAr}</span>
                    <span className="practise-phonetic">
                      {transliterate(c.nameAr)}
                      {!ar && <span className="practise-english"> · {c.name.toLowerCase()}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="complete-message">{t.allRight}</p>
          )}

          <p className="complete-next">{nextStep}</p>
          <div className="complete-actions">
            <button type="button" className="play-again-btn" onClick={() => resetGame(missed)}>
              <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
              {t.playAgain}
            </button>
            {onSectionSelect && (
              <button type="button" className="complete-secondary-btn" onClick={() => { playClickSound(); onSectionSelect('color-matching'); }}>
                <SlidersHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
                {t.changeLevel}
              </button>
            )}
            {onSectionSelect && (
              <button type="button" className="complete-secondary-btn" onClick={() => { playClickSound(); onSectionSelect('quiz'); }}>
                {t.allGames}
              </button>
            )}
          </div>
        </motion.section>

        <CelebrationPopup
          show={showCelebration}
          language={language}
          userEmail={userEmail.current}
          message={t.complete}
          onClose={closeCelebration}
        />
      </div>
    );
  }

  return (
    <div className="color-game-container" dir={ar ? 'rtl' : 'ltr'}>
      {backButton}
      <div className="color-game-header">
        <h1 className="color-game-title">{t.title}</h1>
        <div className="game-info">
          <span className="game-step">
            {t.roundOf(currentRound + 1, totalRounds)}
          </span>
          {/* Hard mode's timer: plain text that counts down, never an alarm. */}
          {timeLeft !== null && (
            <span className="game-timer" aria-live="off">
              <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
              {t.seconds(timeLeft)}
            </span>
          )}
          <span className="game-score">
            <Check size={16} strokeWidth={2} aria-hidden="true" />
            {t.firstTry(firstTryCount)}
          </span>
        </div>
        <div className="game-progress-track" aria-hidden="true">
          <div
            className="game-progress-fill"
            style={{ width: `${(history.length / totalRounds) * 100}%` }}
          />
        </div>
      </div>

      <div className="color-game-content">
        {/* The new round replaces the old at once (no exit fade): the options
            below change in the same moment, so the question and its options
            are never out of step. */}
        {targetColor && (
          <motion.div
            key={`${gameRef.current}-${currentRound}`}
            className="target-color-display"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="instruction-text">{t.instruction}</p>
            {/* The Arabic name and its phonetic spelling, in both
                languages. In English the target was shown only as "Red",
                which taught nothing — the point of the game is the Arabic
                word, so the Arabic word has to be on screen, readable. */}
            <button
              type="button"
              className="target-color-arabic mz-arabic-display"
              lang="ar"
              dir="rtl"
              onClick={() => arabicVoice.speak(targetColor.nameAr, true)}
              aria-label={ar ? `${targetColor.nameAr}، انقر لسماعها` : `${targetColor.nameAr}, tap to hear it`}
            >
              {targetColor.nameAr}
            </button>
            <p className="target-color-phonetic">
              {transliterate(targetColor.nameAr)}
              {!ar && <span className="target-color-name"> · {targetColor.name.toLowerCase()}</span>}
            </p>
          </motion.div>
        )}

        <div className={`color-options-grid color-options-grid--${colorOptions.length}`}>
          {colorOptions.map((color) => {
            const isRight = (feedback === 'correct' || feedback === 'timeout') && color.name === targetColor.name;
            const isWrong = feedback === 'wrong' && wrongPick === color.name;
            return (
              <motion.button
                type="button"
                key={color.name}
                className={`color-option ${isRight ? 'is-correct' : ''} ${isWrong ? 'is-wrong' : ''} ${color.name === 'White' ? 'is-white' : ''}`}
                onClick={() => handleColorClick(color)}
                aria-label={ar ? color.nameAr : color.name}
                aria-disabled={resolved || undefined}
                whileTap={resolved ? undefined : { scale: 0.97 }}
                style={{ backgroundColor: color.color }}
              >
                {(isRight || isWrong) && (
                  <span className="color-option-mark" aria-hidden="true">
                    {isRight
                      ? <Check size={22} strokeWidth={2} />
                      : <X size={22} strokeWidth={2} />}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>

        <div className="feedback-slot" aria-live="polite">
          <AnimatePresence>
            {feedback && (
              <motion.div
                className={`feedback-message ${feedback === 'correct' ? 'correct' : 'wrong'}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {feedback === 'correct'
                  ? <Check size={18} strokeWidth={2} aria-hidden="true" />
                  : <X size={18} strokeWidth={2} aria-hidden="true" />}
                <span>
                  <bdi>
                    {feedback === 'correct'
                      ? t.correctIs(targetColor)
                      : (timedOut ? t.timeUp(targetColor) : t.wrong)}
                  </bdi>
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default ColorMatchingGame;
