import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useVoiceOver } from '../hooks/useVoiceOver';
import CelebrationPopup from './CelebrationPopup';
import StarMark from './StarMark';
import { transliterate } from '../utils/phonetics';
import { awardPoints } from '../utils/pointsUtils';
import { playCardFlipSound, playCorrectSound, playClickSound } from '../utils/soundEffects';
import { RotateCcw, Check, ArrowLeft, ArrowRight } from 'lucide-react';
import './MemoryGame.css';
import { arPluralCategory, arUnit } from '../utils/arabicCounts';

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

/**
 * The pairs: a picture and its Arabic word. The word card is Arabic in BOTH
 * interface languages — the home tile promises "match pictures with their
 * Arabic words", and an English "dog" next to 🐶 taught no Arabic at all.
 */
const MEMORY_PAIRS = [
  { id: 1, emoji: '🐶', ar: 'كَلْب', en: 'dog' },
  { id: 2, emoji: '🐱', ar: 'قِطَّة', en: 'cat' },
  { id: 3, emoji: '🌸', ar: 'زَهْرَة', en: 'flower' },
  { id: 4, emoji: '⭐', ar: 'نَجْمَة', en: 'star' },
  { id: 5, emoji: '🍎', ar: 'تُفَّاحَة', en: 'apple' },
  { id: 6, emoji: '🚗', ar: 'سَيَّارَة', en: 'car' },
  { id: 7, emoji: '🏠', ar: 'بَيْت', en: 'house' },
  { id: 8, emoji: '☀️', ar: 'شَمْس', en: 'sun' },
  { id: 9, emoji: '🌙', ar: 'قَمَر', en: 'moon' },
  { id: 10, emoji: '💧', ar: 'مَاء', en: 'water' },
  { id: 11, emoji: '🔥', ar: 'نَار', en: 'fire' },
  { id: 12, emoji: '🌈', ar: 'قَوْس قُزَح', en: 'rainbow' }
];

/** Pairs per level: 8, 12, 16 and 24 cards. */
const PAIR_COUNTS = { easy: 4, medium: 6, hard: 8, expert: 12 };
/**
 * An Arabic count with the right noun form, by the shared CLDR rules
 * (utils/arabicCounts.js): 1 and 2 have their own words, 3–10 take the
 * plural, 11–99 the singular ("5 محاولات", "12 محاولة").
 */
const arCount = (n, one, two, few, many) => {
  const category = arPluralCategory(n);
  if (category === 'one') return one;
  if (category === 'two') return two;
  if (category === 'few') return `${n} ${few}`;
  return `${n} ${many}`;
};
/** '+5 نقاط', '+30 نقطة', '+105 نقاط' — the shared Arabic count rules. */
const arPoints = (n) => `+${n} ${arUnit(n, 'point')}`;

const LEVELS = ['easy', 'medium', 'hard', 'expert'];

/** A shuffled deck for a level: one picture card and one word card per pair. */
const buildDeck = (difficulty) => {
  const pairs = MEMORY_PAIRS.slice(0, PAIR_COUNTS[difficulty] || PAIR_COUNTS.medium);
  const cards = pairs.flatMap((pair) => [
    { id: pair.id, type: 'picture', value: pair.emoji, pair },
    { id: pair.id, type: 'word', value: pair.ar, pair }
  ]);
  return shuffle(cards).map((card, index) => ({ ...card, uniqueId: index }));
};

const MemoryGame = ({ language = 'en', difficulty: initialDifficulty = 'medium', onSectionSelect, onDifficultyChange }) => {
  // The difficulty chosen on the platform's selection screen is the starting
  // point; the in-game buttons can still change it. (It used to be ignored,
  // so picking "Easy" there always opened a medium game.)
  const [difficulty, setDifficulty] = useState(PAIR_COUNTS[initialDifficulty] ? initialDifficulty : 'medium');
  const [cards, setCards] = useState(() => buildDeck(difficulty));
  const [flipped, setFlipped] = useState([]);
  const [matched, setMatched] = useState([]);
  const [moves, setMoves] = useState(0);
  const [gameWon, setGameWon] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [earned, setEarned] = useState(0);
  const userEmail = useRef(getSessionEmail());
  // Each deal gets a number. A timer from an earlier deal (a pair found just
  // before "New game") checks it and does nothing, instead of marking a pair
  // on the new board and paying points for it.
  const dealRef = useRef(0);
  const timersRef = useRef([]);
  const earnedRef = useRef(0);
  const winRef = useRef(null);
  const closeCelebration = useCallback(() => setShowCelebration(false), []);

  // Voice Over: phrases in the interface language, Arabic words in an Arabic voice.
  const voiceOver = useVoiceOver(language, { autoPlayEnabled: true });
  const arabicVoice = useVoiceOver('ar', { autoPlayEnabled: true });

  const ar = language === 'ar';

  const t = ar ? {
    title: 'لعبة الذاكرة',
    difficulty: 'الصعوبة',
    easy: 'سهل', medium: 'متوسط', hard: 'صعب', expert: 'خبير',
    moves: 'الحركات',
    matched: 'الأزواج',
    newGame: 'لعبة جديدة',
    instructions: 'اقلب بطاقتين، وابحث عن الصورة وكلمتها العربية',
    congratulations: 'وجدت كل الأزواج',
    winMessage: (m, p) => `${arCount(m, 'حركة واحدة', 'حركتان', 'حركات', 'حركة')} لـ ${arCount(p, 'زوج واحد', 'زوجين', 'أزواج', 'زوجاً')}`,
    perfect: 'ذاكرة ممتازة: بلا أي قلبة خاطئة',
    wordsTitle: 'الكلمات التي طابقتها',
    playAgain: 'العب مرة أخرى',
    nextLevel: (l) => `جرّب مستوى ${l}`,
    allGames: 'كل الألعاب',
    back: 'رجوع',
    hidden: (n) => `بطاقة ${n}، مقلوبة`,
    nextFewer: 'الخطوة التالية: العب مرة أخرى وحاول بحركات أقل.',
    nextLevelHint: (l) => `الخطوة التالية: جرّب مستوى ${l}.`,
    nextDone: 'أنهيت أصعب مستوى بلا خطأ. جرّب لعبة أخرى.',
    points: arPoints
  } : {
    title: 'Memory Match',
    difficulty: 'Difficulty',
    easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert',
    moves: 'Moves',
    matched: 'Pairs',
    newGame: 'New game',
    instructions: 'Turn two cards. Find the picture and its Arabic word',
    congratulations: 'All pairs found',
    winMessage: (m, p) => `${m} moves for ${p} pairs`,
    perfect: 'Perfect memory: no wrong turns',
    wordsTitle: 'The words you matched',
    playAgain: 'Play again',
    nextLevel: (l) => `Try ${l}`,
    allGames: 'All games',
    back: 'Back',
    hidden: (n) => `Card ${n}, face down`,
    nextFewer: 'Next step: play again and try it in fewer moves.',
    nextLevelHint: (l) => `Next step: try ${l}.`,
    nextDone: 'The hardest level, with no wrong turns. Try another game next.',
    points: (n) => `+${n} points`
  };

  const later = (fn, ms) => {
    const deal = dealRef.current;
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((x) => x !== id);
      if (deal === dealRef.current) fn();
    }, ms);
    timersRef.current.push(id);
  };

  useEffect(() => () => timersRef.current.forEach(clearTimeout), []);

  const initializeGame = (level = difficulty) => {
    dealRef.current += 1;
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    earnedRef.current = 0;
    setCards(buildDeck(level));
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setGameWon(false);
    setShowCelebration(false);
    setEarned(0);
  };

  // A new level from the platform's selection screen.
  useEffect(() => {
    if (PAIR_COUNTS[initialDifficulty] && initialDifficulty !== difficulty) {
      setDifficulty(initialDifficulty);
      initializeGame(initialDifficulty);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDifficulty]);

  // The win panel takes the focus, so it is read out and is where the
  // keyboard is when the game ends.
  useEffect(() => {
    if (gameWon && winRef.current) winRef.current.focus();
  }, [gameWon]);

  const handleDifficultyChange = (level) => {
    if (level === difficulty) return;
    playClickSound();
    setDifficulty(level);
    initializeGame(level);
    // The platform's selection screen remembers the last level it offers.
    if (['easy', 'medium', 'hard'].includes(level)) onDifficultyChange?.(level);
  };

  const award = (type) => {
    if (!userEmail.current) return;
    const result = awardPoints(userEmail.current, type);
    if (result?.success) earnedRef.current += result.points;
  };

  const handleCardClick = (card) => {
    // Prevent clicking if card is already flipped or matched
    if (gameWon || flipped.length === 2 || flipped.includes(card.uniqueId) || matched.includes(card.id)) {
      return;
    }

    playCardFlipSound();

    // An Arabic word is read aloud, in an Arabic voice, when it is turned.
    if (card.type === 'word') arabicVoice.speak(card.value, true);

    const newFlipped = [...flipped, card.uniqueId];
    setFlipped(newFlipped);

    if (newFlipped.length < 2) return;

    const thisMove = moves + 1;
    setMoves(thisMove);

    const firstCard = cards.find(c => c.uniqueId === newFlipped[0]);
    const secondCard = cards.find(c => c.uniqueId === newFlipped[1]);

    // Check if cards match (same id, different types)
    if (firstCard.id === secondCard.id && firstCard.type !== secondCard.type) {
      const pair = firstCard.pair;
      later(() => {
        voiceOver.speak(ar ? 'أحسنت' : 'Well done', true);
        arabicVoice.speak(pair.ar, false);

        const newMatched = [...matched, firstCard.id];
        setMatched(newMatched);
        setFlipped([]);

        // A chime per pair; the full celebration waits for the win. A popup
        // on every one of twelve matches was twelve interruptions.
        playCorrectSound();
        award('MEMORY_PAIR_FOUND');

        const totalPairs = cards.length / 2;
        if (newMatched.length === totalPairs) {
          award('MEMORY_GAME_COMPLETED');
          // Perfect: every move found a pair.
          if (thisMove === totalPairs) award('MEMORY_PERFECT_GAME');
          setEarned(earnedRef.current);
          setGameWon(true);
          setShowCelebration(true);
        }
      }, 600);
    } else {
      // No match - flip back after delay
      later(() => setFlipped([]), 1000);
    }
  };

  const totalPairs = cards.length / 2;
  const levelIndex = LEVELS.indexOf(difficulty);
  const nextLevel = LEVELS[levelIndex + 1];
  const perfect = gameWon && moves === totalPairs;
  const BackIcon = ar ? ArrowRight : ArrowLeft;
  const NextIcon = ar ? ArrowLeft : ArrowRight;
  const matchedPairs = MEMORY_PAIRS.filter((pair) => matched.includes(pair.id));

  let nextStep = '';
  if (gameWon) {
    if (!perfect) nextStep = t.nextFewer;
    else if (nextLevel) nextStep = t.nextLevelHint(t[nextLevel]);
    else nextStep = t.nextDone;
  }

  return (
    <div className="memory-game-container" dir={ar ? 'rtl' : 'ltr'}>
      {onSectionSelect && (
        <button type="button" className="memory-back" onClick={() => { playClickSound(); onSectionSelect('quiz'); }}>
          <BackIcon size={18} strokeWidth={1.75} aria-hidden="true" />
          {t.back}
        </button>
      )}

      {/* Header: the name, one line of instructions, and the controls. */}
      <div className="memory-top">
        <div className="memory-heading">
          <h1 className="memory-title">{t.title}</h1>
          <p className="memory-subtitle">{t.instructions}</p>
        </div>

        <div className="memory-controls">
          {/* Difficulty Selector */}
          <div className="difficulty-selector" role="group" aria-label={t.difficulty}>
            {LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                className={`difficulty-btn ${difficulty === level ? 'active' : ''}`}
                aria-pressed={difficulty === level}
                onClick={() => handleDifficultyChange(level)}
              >
                {t[level]}
              </button>
            ))}
          </div>

          <button type="button" className="reset-btn" onClick={() => { playClickSound(); initializeGame(); }}>
            <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
            {t.newGame}
          </button>
        </div>

        <dl className="game-stats">
          <div className="memory-stat">
            <dt>{t.moves}</dt>
            <dd>{moves}</dd>
          </div>
          <div className="memory-stat">
            <dt>{t.matched}</dt>
            <dd>{matched.length}/{totalPairs}</dd>
          </div>
        </dl>
      </div>

      {/* The end of the game: what happened, the words, and one next step.
          Inline, not a second overlay on top of the celebration. */}
      {gameWon && (
        <section className="memory-win" tabIndex={-1} ref={winRef} aria-labelledby="memory-win-title">
          <div className="memory-win-head">
            <div>
              <h2 className="win-title" id="memory-win-title">
                <StarMark size={18} className="earned-star" />
                {t.congratulations}
              </h2>
              <p className="win-message">
                {t.winMessage(moves, totalPairs)}
                {perfect && <span className="win-perfect"> · {t.perfect}</span>}
              </p>
            </div>
            {earned > 0 && <p className="win-points"><StarMark size={14} className="earned-star" />{t.points(earned)}</p>}
          </div>

          <h3 className="win-words-title">{t.wordsTitle}</h3>
          <ul className="win-words">
            {matchedPairs.map((pair) => (
              <li key={pair.id} className="win-word">
                <span className="win-word-emoji" aria-hidden="true">{pair.emoji}</span>
                <span className="win-word-arabic mz-arabic-display" lang="ar" dir="rtl">{pair.ar}</span>
                <span className="win-word-phonetic">{transliterate(pair.ar)}</span>
                {!ar && <span className="win-word-english">{pair.en}</span>}
              </li>
            ))}
          </ul>

          <p className="win-next">{nextStep}</p>
          <div className="win-actions">
            <button type="button" className="play-again-btn" onClick={() => { playClickSound(); initializeGame(); }}>
              <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
              {t.playAgain}
            </button>
            {nextLevel && (
              <button type="button" className="win-secondary-btn" onClick={() => handleDifficultyChange(nextLevel)}>
                {t.nextLevel(t[nextLevel])}
                <NextIcon size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
            {onSectionSelect && (
              <button type="button" className="win-secondary-btn" onClick={() => { playClickSound(); onSectionSelect('quiz'); }}>
                {t.allGames}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Game Board */}
      {/* Column count keeps rows even: 8 → 4, 12 → 6, 16 and 24 → 8 */}
      <div className="game-board" style={{ '--memory-cols': cards.length <= 12 ? Math.max(4, cards.length / 2) : 8 }}>
        {cards.map((card, index) => {
          const isFlipped = flipped.includes(card.uniqueId);
          const isMatched = matched.includes(card.id);
          const phonetic = card.type === 'word' ? transliterate(card.value) : '';
          const faceUp = isFlipped || isMatched;
          const faceLabel = card.type === 'word'
            ? `${card.value}${phonetic ? `, ${phonetic}` : ''}`
            : (ar ? card.pair.ar : card.pair.en);
          return (
            <div
              key={card.uniqueId}
              className={`memory-card ${isFlipped ? 'flipped' : ''} ${
                isMatched ? 'matched' : ''
              } ${card.type === 'picture' ? 'picture-card' : 'word-card'}`}
              role="button"
              tabIndex={isMatched ? -1 : 0}
              aria-label={faceUp ? faceLabel : t.hidden(index + 1)}
              aria-disabled={isMatched || undefined}
              onClick={() => handleCardClick(card)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleCardClick(card);
                }
              }}
            >
              <div className="card-inner">
                <div className="card-front" aria-hidden="true">
                  <span className="card-question">?</span>
                </div>
                <div className="card-back" aria-hidden="true">
                  {card.type === 'picture' ? (
                    <span className="card-emoji">{card.value}</span>
                  ) : (
                    <>
                      <span className="card-word mz-arabic-display" lang="ar">{card.value}</span>
                      {/* A phonetic line under the Arabic word. Matching a
                          picture to a script you cannot read is shape-matching,
                          not learning — this is what makes it the latter. */}
                      {phonetic && <span className="card-phonetic">{phonetic}</span>}
                    </>
                  )}
                  {isMatched && (
                    <span className="card-check">
                      <Check size={16} strokeWidth={2} />
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Celebration Popup */}
      <CelebrationPopup
        show={showCelebration}
        language={language}
        userEmail={userEmail.current}
        message={t.congratulations}
        onClose={closeCelebration}
      />
    </div>
  );
};

export default MemoryGame;
