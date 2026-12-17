import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useVoiceOver } from '../hooks/useVoiceOver';
import { playClickSound, playCorrectSound, playWrongSound } from '../utils/soundEffects';
import { awardPoints } from '../utils/pointsUtils';
import CelebrationPopup from './CelebrationPopup';
import { transliterate } from '../utils/phonetics';
import StarMark from './StarMark';
import { Check, X, Clock, RotateCcw, ArrowLeft, ArrowRight, SlidersHorizontal } from 'lucide-react';
import './NumberLearningGame.css';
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

/** 3 → ٣: the digits as they are written in Arabic. */
const arabicDigits = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

/**
 * 1 to 15. Hard mode always promised "1-15" but the list stopped at ten, so
 * it quietly asked the same numbers as medium. The teens carry their own
 * phonetic spelling: they are two words, and the general transliterator
 * reads them letter by letter.
 */
/** '+5 نقاط', '+30 نقطة', '+105 نقاط' — the shared Arabic count rules. */
const arPoints = (n) => `+${n} ${arUnit(n, 'point')}`;

const NUMBERS = [
  { value: 1, nameEn: 'One', nameAr: 'واحد' },
  { value: 2, nameEn: 'Two', nameAr: 'اثنان' },
  { value: 3, nameEn: 'Three', nameAr: 'ثلاثة' },
  { value: 4, nameEn: 'Four', nameAr: 'أربعة' },
  { value: 5, nameEn: 'Five', nameAr: 'خمسة' },
  { value: 6, nameEn: 'Six', nameAr: 'ستة' },
  { value: 7, nameEn: 'Seven', nameAr: 'سبعة' },
  { value: 8, nameEn: 'Eight', nameAr: 'ثمانية' },
  { value: 9, nameEn: 'Nine', nameAr: 'تسعة' },
  { value: 10, nameEn: 'Ten', nameAr: 'عشرة' },
  { value: 11, nameEn: 'Eleven', nameAr: 'أحد عشر', phonetic: 'a-had a-shar' },
  { value: 12, nameEn: 'Twelve', nameAr: 'اثنا عشر', phonetic: 'ith-naa a-shar' },
  { value: 13, nameEn: 'Thirteen', nameAr: 'ثلاثة عشر', phonetic: 'tha-laa-that a-shar' },
  { value: 14, nameEn: 'Fourteen', nameAr: 'أربعة عشر', phonetic: 'ar-ba-at a-shar' },
  { value: 15, nameEn: 'Fifteen', nameAr: 'خمسة عشر', phonetic: 'kham-sat a-shar' }
];

const phoneticOf = (num) => num.phonetic || transliterate(num.nameAr);

// Difficulty settings
const SETTINGS = {
  easy: { rounds: 5, maxNumber: 5, numOptions: 3, timePerRound: null },      // 1-5, 3 options, no timer
  medium: { rounds: 10, maxNumber: 10, numOptions: 4, timePerRound: null },  // 1-10, 4 options, no timer
  hard: { rounds: 15, maxNumber: 15, numOptions: 4, timePerRound: 12 }       // 1-15, 4 options, 12 sec timer
};

const EMOJIS = ['🍎', '⭐', '🌸', '🎈', '🦋', '🍇', '🌼', '🎁', '🐶', '🚗'];

/**
 * The number asked in each round: every number in range before any repeats,
 * never the same twice in a row, and the ones missed last game first.
 */
const planRounds = (count, maxNumber, practise = []) => {
  const pool = NUMBERS.filter((n) => n.value <= maxNumber);
  const plan = [...practise];
  while (plan.length < count) {
    const last = plan[plan.length - 1];
    plan.push(...shuffle(pool.filter((n) => n.value !== last?.value)));
  }
  return plan.slice(0, count);
};

const NumberLearningGame = ({ language = 'en', difficulty = 'medium', onSectionSelect }) => {
  const userEmail = useRef(getSessionEmail());
  const settings = SETTINGS[difficulty] || SETTINGS.medium;
  const totalRounds = settings.rounds;

  const [plan, setPlan] = useState(() => planRounds(totalRounds, settings.maxNumber));
  const [round, setRound] = useState(0);
  const [options, setOptions] = useState([]);
  const [roundEmoji, setRoundEmoji] = useState(EMOJIS[0]);
  const [feedback, setFeedback] = useState('');
  // Which option was the wrong pick, so only that one is marked.
  const [wrongPick, setWrongPick] = useState(null);
  const [timedOut, setTimedOut] = useState(false);
  // True once the round's answer is in (right, or the clock ran out).
  const [resolved, setResolved] = useState(false);
  const [timeLeft, setTimeLeft] = useState(settings.timePerRound);
  // One record per round: the number, and whether it was right first time.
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
  const currentNumber = plan[round] || null;

  const t = ar ? {
    title: 'تعلّم الأرقام',
    instruction: 'كم عدد ما تراه؟',
    objectsLabel: (n) => `${n} أشياء`,
    roundOf: (n, total) => `الجولة ${n} من ${total}`,
    seconds: (n) => `بقي ${n} ث`,
    firstTry: (n) => `${n} صحيحة من أول مرة`,
    correctIs: (num) => `صحيح، ${num.nameAr}`,
    wrong: 'ليس تماماً، عُدّ مرة أخرى',
    timeUp: (num) => `انتهى الوقت، العدد ${num.nameAr}`,
    complete: 'اكتملت اللعبة',
    resultLine: (n, total) => `${n} من ${total} صحيحة من أول مرة`,
    practiseTitle: 'أرقام للتدريب',
    allRight: 'كل الأرقام صحيحة من أول مرة.',
    nextPractise: 'الخطوة التالية: العب مرة أخرى، وستأتي هذه الأرقام أولاً.',
    nextHarder: 'الخطوة التالية: جرّب مستوى أصعب.',
    nextDone: 'أحسنت. جرّب لعبة أخرى.',
    playAgain: 'العب مرة أخرى',
    changeLevel: 'غيّر المستوى',
    allGames: 'كل الألعاب',
    back: 'رجوع',
    points: arPoints,
    wellDone: 'انتهت اللعبة، أحسنت'
  } : {
    title: 'Number Learning',
    instruction: 'How many do you see?',
    objectsLabel: (n) => `${n} objects`,
    roundOf: (n, total) => `Round ${n} of ${total}`,
    seconds: (n) => `${n}s left`,
    firstTry: (n) => `${n} right first time`,
    correctIs: (num) => `Correct, ${num.nameAr} is ${num.nameEn.toLowerCase()}`,
    wrong: 'Not quite, count again',
    timeUp: (num) => `Time is up, it was ${num.value}, ${num.nameAr}`,
    complete: 'Game complete',
    resultLine: (n, total) => `${n} of ${total} right first time`,
    practiseTitle: 'Numbers to practice',
    allRight: 'Every number right first time.',
    nextPractise: 'Next step: play again, and these numbers come first.',
    nextHarder: 'Next step: try a harder level.',
    nextDone: 'Well done. Try another game next.',
    playAgain: 'Play again',
    changeLevel: 'Change level',
    allGames: 'All games',
    back: 'Back',
    points: (n) => `+${n} points`,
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
    // Wrong options from the same range, so the learner counts rather than
    // ruling out numbers that could never be the answer.
    const wrongOptions = shuffle(
      NUMBERS.filter((n) => n.value !== target.value && n.value <= settings.maxNumber)
    ).slice(0, settings.numOptions - 1);
    setOptions(shuffle([target, ...wrongOptions]));
    setRoundEmoji(EMOJIS[Math.floor(Math.random() * EMOJIS.length)]);
    setRound(index);
    setFeedback('');
    setWrongPick(null);
    setTimedOut(false);
    setResolved(false);
    setTriedWrong(false);
    setTimeLeft(settings.timePerRound);
    voiceOver.speak(t.instruction, true);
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
      if (round + 1 >= totalRounds) finishGame();
      else startRound(round + 1);
    }, delay);
  };

  // Hard mode's clock. It depends on `resolved` and the round as well as the
  // time, so a new round always restarts it — before, answering inside the
  // first second left the next round's clock frozen.
  useEffect(() => {
    if (timeLeft === null || gameComplete || resolved) return undefined;
    if (timeLeft === 0) {
      setTimedOut(true);
      setFeedback('timeout');
      playWrongSound();
      voiceOver.speak(ar ? 'انتهى الوقت' : 'Time is up', true);
      arabicVoice.speak(currentNumber.nameAr, false);
      endRound({ number: currentNumber, firstTry: false, timedOut: true }, 2500);
      return undefined;
    }
    const tick = setTimeout(() => setTimeLeft((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, gameComplete, resolved, round]);

  useEffect(() => {
    if (gameComplete && completeRef.current) completeRef.current.focus();
  }, [gameComplete]);

  const handleOptionClick = (selectedNumber) => {
    if (resolved || gameComplete) return;
    playClickSound();

    if (selectedNumber.value === currentNumber.value) {
      setFeedback('correct');
      setWrongPick(null);
      playCorrectSound();
      award('GAME_ROUND_CORRECT');
      voiceOver.speak(ar ? 'صحيح' : 'Correct', true);
      arabicVoice.speak(selectedNumber.nameAr, false);
      endRound({ number: currentNumber, firstTry: !triedWrong, timedOut: false }, 1500);
    } else {
      setFeedback('wrong');
      setWrongPick(selectedNumber.value);
      setTriedWrong(true);
      playWrongSound();
      voiceOver.speak(ar ? 'حاول مرة أخرى' : 'Try again', true);
      later(() => {
        setFeedback((f) => (f === 'wrong' ? '' : f));
        setWrongPick(null);
      }, 1200);
    }
  };

  /** A new game; numbers missed last time come first. */
  const resetGame = (practise = []) => {
    playClickSound();
    gameRef.current += 1;
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    earnedRef.current = 0;
    const nextPlan = planRounds(totalRounds, settings.maxNumber, practise.slice(0, totalRounds));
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
    // Each number that needed a second count (or ran out of time), once.
    const missed = [];
    history.forEach((r) => {
      if (!r.firstTry && !missed.some((n) => n.value === r.number.value)) missed.push(r.number);
    });
    missed.sort((a, b) => a.value - b.value);
    let nextStep = t.nextDone;
    if (missed.length) nextStep = t.nextPractise;
    else if (difficulty !== 'hard' && onSectionSelect) nextStep = t.nextHarder;

    return (
      <div className="number-game-container" dir={ar ? 'rtl' : 'ltr'}>
        {backButton}
        <motion.section
          className="game-complete-screen"
          tabIndex={-1}
          ref={completeRef}
          aria-labelledby="number-complete-title"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <h1 className="complete-title" id="number-complete-title">{t.complete}</h1>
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
                {missed.map((n) => (
                  <li key={n.value} className="practise-item">
                    <span className="practise-numeral">{n.value}</span>
                    <span className="practise-arabic mz-arabic-display" lang="ar" dir="rtl">{n.nameAr}</span>
                    <span className="practise-phonetic">
                      {phoneticOf(n)}
                      {!ar && <span className="practise-english"> · {n.nameEn.toLowerCase()}</span>}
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
              <button type="button" className="complete-secondary-btn" onClick={() => { playClickSound(); onSectionSelect('number-learning'); }}>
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

  const count = currentNumber ? currentNumber.value : 0;

  return (
    <div className="number-game-container" dir={ar ? 'rtl' : 'ltr'}>
      {backButton}
      <div className="number-game-header">
        <h1 className="number-game-title">{t.title}</h1>
        <div className="game-info">
          <span className="game-step">
            {t.roundOf(round + 1, totalRounds)}
          </span>
          {/* Hard mode's timer: plain text that counts down, never an alarm. */}
          {timeLeft !== null && (
            <span className="game-timer">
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

      <div className="number-game-content">
        {/* The new round replaces the old at once (no exit fade): the options
            below change in the same moment, so the question and its options
            are never out of step. */}
        {currentNumber && (
          <motion.div
            key={`${gameRef.current}-${round}`}
            className="counting-area"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="instruction-text">{t.instruction}</p>
            {/* The objects to count are the content. They arrive together,
                in rows of five (like a ten-frame), so the child counts what
                is there, not what pops in. */}
            <div
              className="emoji-grid"
              role="img"
              aria-label={t.objectsLabel(count)}
              style={{ gridTemplateColumns: `repeat(${Math.min(5, count)}, auto)` }}
            >
              {Array.from({ length: count }, (_, index) => (
                <span key={index} className="emoji-item" aria-hidden="true">
                  {roundEmoji}
                </span>
              ))}
            </div>
          </motion.div>
        )}

        <div className="options-grid">
          {options.map((option) => {
            const isRight = (feedback === 'correct' || feedback === 'timeout') && option.value === currentNumber.value;
            const isWrong = feedback === 'wrong' && wrongPick === option.value;
            return (
              <motion.button
                type="button"
                key={option.value}
                className={`number-option ${isRight ? 'is-correct' : ''} ${isWrong ? 'is-wrong' : ''}`}
                onClick={() => handleOptionClick(option)}
                aria-disabled={resolved || undefined}
                whileTap={resolved ? undefined : { scale: 0.97 }}
              >
                {(isRight || isWrong) && (
                  <span className="number-option-mark" aria-hidden="true">
                    {isRight
                      ? <Check size={18} strokeWidth={2} />
                      : <X size={18} strokeWidth={2} />}
                  </span>
                )}
                <span className="option-numeral">
                  {option.value}
                  <span className="option-numeral-ar" lang="ar" aria-hidden="true">{arabicDigits(option.value)}</span>
                </span>
                {/* The Arabic number word and how to say it. In English the
                    option read only "Three", so the game never actually taught
                    the Arabic it exists to teach. */}
                <span className="option-arabic mz-arabic-display" lang="ar" dir="rtl">{option.nameAr}</span>
                <span className="option-phonetic">
                  {phoneticOf(option)}
                  {!ar && <span className="option-name"> · {option.nameEn.toLowerCase()}</span>}
                </span>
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
                      ? t.correctIs(currentNumber)
                      : (timedOut ? t.timeUp(currentNumber) : t.wrong)}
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

export default NumberLearningGame;
