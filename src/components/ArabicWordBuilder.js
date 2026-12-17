import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useVoiceOver } from '../hooks/useVoiceOver';
import { awardPoints, awardStreakBonus } from '../utils/pointsUtils';
import { transliterate } from '../utils/phonetics';
import CelebrationPopup from './CelebrationPopup';
import StarMark from './StarMark';
import { playCorrectSound, playWrongSound, playClickSound } from '../utils/soundEffects';
import {
  ArrowLeft, ArrowRight, Check, X, Lightbulb, RotateCcw, Smile, Gauge, Flame,
  PawPrint, Apple, Flower2, Backpack, Volume2
} from 'lucide-react';
import './ArabicWordBuilder.css';
import { arUnit } from '../utils/arabicCounts';

const getSessionEmail = () => {
  try {
    return JSON.parse(localStorage.getItem('stellar_session') || '{}').email || null;
  } catch (error) {
    return null;
  }
};

/**
 * Progress is saved PER LEARNER: points earned here, the best streak, and
 * which words have been built at each level. The old device-wide key is read
 * once as a fallback so nobody loses what they had.
 */
const LEGACY_PROGRESS_KEY = 'arabic_wordbuilder_progress';
const progressKey = (email) => (email ? `${LEGACY_PROGRESS_KEY}_${email}` : LEGACY_PROGRESS_KEY);

const loadProgress = (email) => {
  try {
    const saved = JSON.parse(
      localStorage.getItem(progressKey(email)) || localStorage.getItem(LEGACY_PROGRESS_KEY) || '{}'
    ) || {};
    return {
      totalPoints: saved.totalPoints || 0,
      bestStreak: saved.bestStreak || 0,
      built: saved.built && typeof saved.built === 'object' ? saved.built : {}
    };
  } catch (error) {
    return { totalPoints: 0, bestStreak: 0, built: {} };
  }
};

/** Fisher-Yates. */
const shuffleArray = (array) => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

/** Letters only: "قوس قزح" is built from six tiles; the space is not a tile. */
const lettersOf = (word) => Array.from(word.replace(/\s+/g, ''));

/** Tiles in a random order that is never already the answer. */
const scrambleTiles = (word) => {
  const tiles = lettersOf(word).map((letter, id) => ({ letter, id }));
  const target = tiles.map((tile) => tile.letter).join('');
  const distinct = new Set(target).size > 1;
  let shuffled = shuffleArray(tiles);
  for (let tries = 0; distinct && tries < 12 && shuffled.map((t) => t.letter).join('') === target; tries += 1) {
    shuffled = shuffleArray(tiles);
  }
  return shuffled;
};

/**
 * Levels, by word length WITHIN each category: the shortest third, the middle
 * and the longest third. Fixed letter counts ("6+ letters") left whole
 * categories empty — Hard + Animals had no words at all, and opening it
 * crashed the screen.
 */
const DIFFICULTY_LEVELS = [
  { id: 'easy', nameEn: 'Easy', nameAr: 'سهل', icon: Smile, color: '#10b981',
    descriptionEn: 'The shortest words', descriptionAr: 'أقصر الكلمات' },
  { id: 'medium', nameEn: 'Medium', nameAr: 'متوسط', icon: Gauge, color: '#f59e0b',
    descriptionEn: 'A few more letters', descriptionAr: 'حروف أكثر قليلاً' },
  { id: 'hard', nameEn: 'Hard', nameAr: 'صعب', icon: Flame, color: '#ef4444',
    descriptionEn: 'The longest words', descriptionAr: 'أطول الكلمات' }
];

const WORD_CATEGORIES = [
  {
    id: 'animals', nameEn: 'Animals', nameAr: 'الحيوانات', icon: PawPrint, color: '#10b981',
    words: [
      { arabic: 'قط', english: 'Cat', phonetic: 'qitt', emoji: '🐱', image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=400&h=300&fit=crop' },
      { arabic: 'فأر', english: 'Mouse', phonetic: 'fa-ar', emoji: '🐭', image: null },
      { arabic: 'دب', english: 'Bear', phonetic: 'dubb', emoji: '🐻', image: 'https://images.unsplash.com/photo-1589656966895-2f33e7653819?w=400&h=300&fit=crop' },
      { arabic: 'أسد', english: 'Lion', phonetic: 'a-sad', emoji: '🦁', image: 'https://images.unsplash.com/photo-1546182990-dffeafbe841d?w=400&h=300&fit=crop' },
      { arabic: 'قطة', english: 'Kitten', phonetic: 'qit-ta', emoji: '🐈', image: 'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=400&h=300&fit=crop' },
      { arabic: 'كلب', english: 'Dog', phonetic: 'kalb', emoji: '🐶', image: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=400&h=300&fit=crop' },
      { arabic: 'فيل', english: 'Elephant', phonetic: 'feel', emoji: '🐘', image: 'https://images.unsplash.com/photo-1564760055775-d63b17a55c44?w=400&h=300&fit=crop' },
      { arabic: 'حصان', english: 'Horse', phonetic: 'hi-saan', emoji: '🐴', image: 'https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?w=400&h=300&fit=crop' },
      { arabic: 'أرنب', english: 'Rabbit', phonetic: 'ar-nab', emoji: '🐰', image: 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?w=400&h=300&fit=crop' },
      { arabic: 'طائر', english: 'Bird', phonetic: 'taa-ir', emoji: '🐦', image: 'https://images.unsplash.com/photo-1444464666168-49d633b86797?w=400&h=300&fit=crop' }
    ]
  },
  {
    id: 'food', nameEn: 'Food', nameAr: 'الطعام', icon: Apple, color: '#f59e0b',
    words: [
      { arabic: 'خبز', english: 'Bread', phonetic: 'khubz', emoji: '🍞', image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&h=300&fit=crop' },
      { arabic: 'ماء', english: 'Water', phonetic: 'maa', emoji: '💧', image: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=300&fit=crop' },
      { arabic: 'رز', english: 'Rice', phonetic: 'ruzz', emoji: '🍚', image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&h=300&fit=crop' },
      { arabic: 'تفاح', english: 'Apple', phonetic: 'tuf-faah', emoji: '🍎', image: 'https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?w=400&h=300&fit=crop' },
      { arabic: 'حليب', english: 'Milk', phonetic: 'ha-leeb', emoji: '🥛', image: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&h=300&fit=crop' },
      { arabic: 'عسل', english: 'Honey', phonetic: 'a-sal', emoji: '🍯', image: 'https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?w=400&h=300&fit=crop' },
      { arabic: 'جبن', english: 'Cheese', phonetic: 'jubn', emoji: '🧀', image: 'https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=400&h=300&fit=crop' },
      { arabic: 'برتقال', english: 'Orange', phonetic: 'bur-tu-qaal', emoji: '🍊', image: 'https://images.unsplash.com/photo-1547514701-42782101795e?w=400&h=300&fit=crop' },
      { arabic: 'موزة', english: 'Banana', phonetic: 'maw-za', emoji: '🍌', image: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400&h=300&fit=crop' },
      { arabic: 'فراولة', english: 'Strawberry', phonetic: 'fa-raa-wla', emoji: '🍓', image: 'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=400&h=300&fit=crop' }
    ]
  },
  {
    id: 'nature', nameEn: 'Nature', nameAr: 'الطبيعة', icon: Flower2, color: '#ec4899',
    words: [
      { arabic: 'شمس', english: 'Sun', phonetic: 'shams', emoji: '☀️', image: null },
      { arabic: 'قمر', english: 'Moon', phonetic: 'qa-mar', emoji: '🌙', image: 'https://images.unsplash.com/photo-1514897575457-c4db467cf78e?w=400&h=300&fit=crop' },
      { arabic: 'نجم', english: 'Star', phonetic: 'najm', emoji: '⭐', image: null },
      { arabic: 'زهرة', english: 'Flower', phonetic: 'zah-ra', emoji: '🌸', image: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=400&h=300&fit=crop' },
      { arabic: 'شجرة', english: 'Tree', phonetic: 'sha-ja-ra', emoji: '🌳', image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&h=300&fit=crop' },
      { arabic: 'نهر', english: 'River', phonetic: 'nahr', emoji: '🏞️', image: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?w=400&h=300&fit=crop' },
      { arabic: 'جبل', english: 'Mountain', phonetic: 'ja-bal', emoji: '⛰️', image: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop' },
      { arabic: 'سحابة', english: 'Cloud', phonetic: 'sa-haa-ba', emoji: '☁️', image: 'https://images.unsplash.com/photo-1513002749550-c59d786b8e6c?w=400&h=300&fit=crop' },
      { arabic: 'قوس قزح', english: 'Rainbow', phonetic: 'qaws qu-zah', emoji: '🌈', image: null },
      { arabic: 'فراشة', english: 'Butterfly', phonetic: 'fa-raa-sha', emoji: '🦋', image: null }
    ]
  },
  {
    id: 'objects', nameEn: 'Objects', nameAr: 'الأشياء', icon: Backpack, color: '#8b5cf6',
    words: [
      { arabic: 'باب', english: 'Door', phonetic: 'baab', emoji: '🚪', image: null },
      { arabic: 'قلم', english: 'Pen', phonetic: 'qa-lam', emoji: '🖊️', image: null },
      { arabic: 'كأس', english: 'Cup', phonetic: 'ka-as', emoji: '🥤', image: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=400&h=300&fit=crop' },
      { arabic: 'كتاب', english: 'Book', phonetic: 'ki-taab', emoji: '📖', image: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=400&h=300&fit=crop' },
      { arabic: 'كرسي', english: 'Chair', phonetic: 'kur-see', emoji: '🪑', image: 'https://images.unsplash.com/photo-1503602642458-232111445657?w=400&h=300&fit=crop' },
      { arabic: 'طاولة', english: 'Table', phonetic: 'taa-wi-la', emoji: '🍽️', image: 'https://images.unsplash.com/photo-1530018607912-eff2daa1bac4?w=400&h=300&fit=crop' },
      { arabic: 'مفتاح', english: 'Key', phonetic: 'mif-taah', emoji: '🔑', image: null },
      { arabic: 'حاسوب', english: 'Computer', phonetic: 'haa-soob', emoji: '💻', image: 'https://images.unsplash.com/photo-1587831990711-23ca6441447b?w=400&h=300&fit=crop' },
      { arabic: 'هاتف', english: 'Phone', phonetic: 'haa-tif', emoji: '📱', image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&h=300&fit=crop' },
      { arabic: 'نافذة', english: 'Window', phonetic: 'naa-fi-dha', emoji: '🪟', image: null }
    ]
  }
];

/** A category's words at one level: shortest third, middle, longest third. */
const wordsForLevel = (category, levelId) => {
  const sorted = [...category.words].sort((a, b) => lettersOf(a.arabic).length - lettersOf(b.arabic).length);
  const easyCount = Math.ceil(sorted.length / 3);
  const mediumCount = Math.ceil((sorted.length - easyCount) / 2);
  if (levelId === 'easy') return sorted.slice(0, easyCount);
  if (levelId === 'medium') return sorted.slice(easyCount, easyCount + mediumCount);
  return sorted.slice(easyCount + mediumCount);
};

/** '+5 نقاط', '+30 نقطة', '+105 نقاط' — the shared Arabic count rules. */
const arPoints = (n) => `+${n} ${arUnit(n, 'point')}`;

const levelKey = (levelId, categoryId) => `${levelId}:${categoryId}`;

/** "2-3", "4" — the letter counts at a level, for the tile. */
const letterRange = (words) => {
  const counts = words.map((w) => lettersOf(w.arabic).length);
  const min = Math.min(...counts);
  const max = Math.max(...counts);
  return min === max ? `${min}` : `${min}–${max}`;
};

/** The picture, or the word's emoji if the photo cannot load (offline). */
const WordPicture = ({ word }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [word.image]);
  if (failed || !word.image) {
    return <span className="word-picture-emoji" role="img" aria-label={word.english}>{word.emoji}</span>;
  }
  return (
    <img
      src={word.image}
      alt={word.english}
      className="word-image"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
};

const ArabicWordBuilder = ({ language, onSectionSelect }) => {
  // Voice Over: phrases in the interface language, Arabic words in an Arabic voice.
  const voiceOver = useVoiceOver(language, { autoPlayEnabled: true });
  const arabicVoice = useVoiceOver('ar', { autoPlayEnabled: true });
  const userEmail = useRef(getSessionEmail());
  const [progress, setProgress] = useState(() => loadProgress(userEmail.current));
  const [selectedDifficulty, setSelectedDifficulty] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [selectedLetters, setSelectedLetters] = useState([]);
  const [availableLetters, setAvailableLetters] = useState([]);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showHint, setShowHint] = useState(false);
  // A full word that is not the target: say so gently, once.
  const [wrongTry, setWrongTry] = useState(false);
  const [hadWrongTry, setHadWrongTry] = useState(false);
  const [streak, setStreak] = useState(0);
  const [currentReward, setCurrentReward] = useState(null);
  // What happened to each word this round, for the completion screen.
  const [roundLog, setRoundLog] = useState([]);
  const [roundComplete, setRoundComplete] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const nextRef = useRef(null);
  const doneRef = useRef(null);
  const closeCelebration = useCallback(() => setShowCelebration(false), []);

  const ar = language === 'ar';
  const BackIcon = ar ? ArrowRight : ArrowLeft;
  const NextIcon = ar ? ArrowLeft : ArrowRight;

  const saveProgress = (next) => {
    setProgress(next);
    try {
      localStorage.setItem(progressKey(userEmail.current), JSON.stringify({ ...next, lastPlayed: new Date().toISOString() }));
    } catch (error) {
      // Storage unavailable: it still counts for this visit.
    }
  };

  const builtAt = (levelId, categoryId) => progress.built[levelKey(levelId, categoryId)] || [];
  const totalBuilt = Object.values(progress.built).reduce((sum, list) => sum + list.length, 0);

  const initializeWord = (word) => {
    setAvailableLetters(scrambleTiles(word.arabic));
    setSelectedLetters([]);
    setShowSuccess(false);
    setShowHint(false);
    setWrongTry(false);
    setHadWrongTry(false);
    setCurrentReward(null);
  };

  const handleDifficultySelect = (difficulty) => {
    playClickSound();
    setSelectedDifficulty(difficulty);
  };

  const handleCategorySelect = (category) => {
    playClickSound();
    const words = wordsForLevel(category, selectedDifficulty.id);
    if (words.length === 0) return;
    const done = builtAt(selectedDifficulty.id, category.id);
    // Pick up at the first word not built yet (or from the start, to replay).
    const resumeAt = Math.max(0, words.findIndex((w) => !done.includes(w.arabic)));
    setSelectedCategory({ ...category, words });
    setCurrentWordIndex(resumeAt);
    setStreak(0);
    setRoundLog([]);
    setRoundComplete(false);
    initializeWord(words[resumeAt]);
  };

  const handleLetterClick = (letterObj, fromAvailable) => {
    if (showSuccess) return;
    playClickSound();
    if (fromAvailable) {
      setSelectedLetters([...selectedLetters, letterObj]);
      setAvailableLetters(availableLetters.filter(l => l.id !== letterObj.id));
    } else {
      setAvailableLetters([...availableLetters, letterObj]);
      setSelectedLetters(selectedLetters.filter(l => l.id !== letterObj.id));
    }
  };

  /**
   * Checks the word the learner has built (Algorithm 3).
   * It runs after every tile tap, so a word that is not finished yet simply
   * does not match and nothing happens.
   */
  const checkAnswer = () => {
    const currentWord = selectedCategory.words[currentWordIndex];
    // The spelling is compared, not the tile ids, so a word with two
    // identical letters is correct whichever of the two tiles is placed first.
    const userWord = selectedLetters.map(l => l.letter).join('');
    const target = lettersOf(currentWord.arabic).join('');

    if (userWord === target) {
      // "Correct" in the interface language, then the word in an Arabic voice
      voiceOver.speak(ar ? 'صحيح' : 'Correct', true);
      arabicVoice.speak(currentWord.arabic, false);

      const key = levelKey(selectedDifficulty.id, selectedCategory.id);
      const firstTime = !(progress.built[key] || []).includes(currentWord.arabic);
      const perfect = !showHint && !hadWrongTry;
      const nextStreak = perfect ? streak + 1 : 0;
      setStreak(nextStreak);

      // Points the FIRST time each word is built at a level (a replay is
      // practice, and cannot be farmed): 20 for a word built with no hint
      // and no wrong try, 10 otherwise, plus a streak bonus on the 3rd, 5th
      // and 10th clean word in a row. The figure shown is the figure paid.
      let points = 0;
      if (firstTime && userEmail.current) {
        const result = awardPoints(userEmail.current, perfect ? 'WORD_BUILT_PERFECT' : 'WORD_BUILT_CORRECT');
        if (result?.success) points += result.points;
        if ([3, 5, 10].includes(nextStreak)) {
          const bonus = awardStreakBonus(userEmail.current, nextStreak);
          if (bonus?.success) points += bonus.points;
        }
      }

      saveProgress({
        totalPoints: progress.totalPoints + points,
        bestStreak: Math.max(progress.bestStreak, nextStreak),
        built: firstTime
          ? { ...progress.built, [key]: [...(progress.built[key] || []), currentWord.arabic] }
          : progress.built
      });

      setRoundLog((log) => [...log, { word: currentWord, perfect, points }]);
      setCurrentReward({ points, streak: nextStreak, perfect, firstTime });
      setShowSuccess(true);
      // A chime per word; the celebration popup waits for the last word.
      playCorrectSound();
    } else if (userWord.length === target.length) {
      // Every tile is placed but the order is not right yet. Say so once,
      // kindly; tapping a placed letter sends it back to try again.
      setWrongTry(true);
      setHadWrongTry(true);
      playWrongSound();
    }
  };

  useEffect(() => {
    setWrongTry(false);
    if (selectedCategory && selectedLetters.length > 0 && !showSuccess) {
      checkAnswer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLetters]);

  // After a word is built, "Next" takes the focus: the one next action.
  useEffect(() => {
    if (showSuccess && nextRef.current) nextRef.current.focus();
  }, [showSuccess]);

  useEffect(() => {
    if (roundComplete && doneRef.current) doneRef.current.focus();
  }, [roundComplete]);

  const handleNextWord = () => {
    playClickSound();
    if (currentWordIndex < selectedCategory.words.length - 1) {
      const nextIndex = currentWordIndex + 1;
      setCurrentWordIndex(nextIndex);
      initializeWord(selectedCategory.words[nextIndex]);
    } else {
      // The last word: the one celebration, and the summary.
      setRoundComplete(true);
      setShowCelebration(true);
    }
  };

  // Start over clears the tiles but not the record of a wrong try: a word
  // reached after a mistake still counts as built "with help".
  const handleReset = () => {
    playClickSound();
    setAvailableLetters(scrambleTiles(selectedCategory.words[currentWordIndex].arabic));
    setSelectedLetters([]);
    setWrongTry(false);
  };

  const handleHint = () => {
    playClickSound();
    setShowHint(true);
    arabicVoice.speak(selectedCategory.words[currentWordIndex].arabic, true);
  };

  const leaveCategory = () => {
    playClickSound();
    setSelectedCategory(null);
    setRoundComplete(false);
    setShowSuccess(false);
  };

  const enter = {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0 },
    transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] }
  };
  const onTileKey = (handler) => (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handler();
    }
  };

  const renderStats = () => (totalBuilt > 0 || progress.totalPoints > 0) && (
    // What this learner has earned here so far: quiet figures, star gold.
    <dl className="player-stats-banner">
      <div className="banner-stat">
        <dt className="banner-label">{ar ? 'نقاط من هنا' : 'Points here'}</dt>
        <dd className="banner-value banner-value--earned">
          <StarMark size={16} className="earned-star" />
          {progress.totalPoints}
        </dd>
      </div>
      <div className="banner-stat">
        <dt className="banner-label">{ar ? 'كلمات بنيتها' : 'Words built'}</dt>
        <dd className="banner-value">{totalBuilt}</dd>
      </div>
      <div className="banner-stat">
        <dt className="banner-label">{ar ? 'أفضل سلسلة' : 'Best streak'}</dt>
        <dd className="banner-value">{progress.bestStreak}</dd>
      </div>
    </dl>
  );

  const renderDifficultySelection = () => (
    <motion.div key="difficulty" className="word-builder-difficulty" {...enter}>
      {renderStats()}
      <h2 className="section-heading">
        {ar ? 'اختر مستوى الصعوبة' : 'Choose a level'}
      </h2>
      <p className="section-subheading">
        {ar ? 'حسب طول الكلمات' : 'Based on how long the words are'}
      </p>
      <div className="wb-grid wb-grid--3">
        {DIFFICULTY_LEVELS.map((difficulty) => {
          const Icon = difficulty.icon;
          const levelWords = WORD_CATEGORIES.flatMap((c) => wordsForLevel(c, difficulty.id));
          const levelBuilt = WORD_CATEGORIES.reduce((sum, c) => sum + builtAt(difficulty.id, c.id).length, 0);
          return (
            <motion.div
              key={difficulty.id}
              className="wb-tile"
              role="button"
              tabIndex={0}
              style={{ '--tile-accent': difficulty.color }}
              onClick={() => handleDifficultySelect(difficulty)}
              onKeyDown={onTileKey(() => handleDifficultySelect(difficulty))}
              whileTap={{ scale: 0.98 }}
            >
              <div className="wb-tile-icon"><Icon size={20} strokeWidth={1.75} aria-hidden="true" /></div>
              <h3 className="wb-tile-name">
                {ar ? difficulty.nameAr : difficulty.nameEn}
              </h3>
              <p className="wb-tile-description">
                {ar ? difficulty.descriptionAr : difficulty.descriptionEn}
                {' · '}
                {ar ? `${letterRange(levelWords)} حروف` : `${letterRange(levelWords)} letters`}
              </p>
              {levelBuilt > 0 && (
                <p className={`wb-tile-progress ${levelBuilt === levelWords.length ? 'is-done' : ''}`}>
                  {levelBuilt === levelWords.length && <StarMark size={14} className="earned-star" />}
                  {ar ? `${levelBuilt} من ${levelWords.length} مبنية` : `${levelBuilt} of ${levelWords.length} built`}
                </p>
              )}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );

  const renderCategorySelection = () => {
    const LevelIcon = selectedDifficulty?.icon;
    return (
      <motion.div key="categories" className="word-builder-categories" {...enter}>
        <button
          type="button"
          className="wb-back"
          onClick={() => { playClickSound(); setSelectedDifficulty(null); }}
        >
          <BackIcon size={18} strokeWidth={1.75} aria-hidden="true" />
          {ar ? 'تغيير المستوى' : 'Change level'}
        </button>

        <div className="section-heading-row">
          <h2 className="section-heading">
            {ar ? 'اختر فئة' : 'Choose a category'}
          </h2>
          <span className="difficulty-badge" style={{ '--tile-accent': selectedDifficulty?.color }}>
            {LevelIcon && <LevelIcon size={16} strokeWidth={1.75} aria-hidden="true" />}
            {ar ? selectedDifficulty?.nameAr : selectedDifficulty?.nameEn}
          </span>
        </div>
        <div className="wb-grid">
          {WORD_CATEGORIES.map((category) => {
            const words = wordsForLevel(category, selectedDifficulty.id);
            const done = builtAt(selectedDifficulty.id, category.id).filter((a) => words.some((w) => w.arabic === a)).length;
            const complete = done === words.length;
            const Icon = category.icon;
            return (
              <motion.div
                key={category.id}
                className={`wb-tile ${complete ? 'is-complete' : ''}`}
                role="button"
                tabIndex={0}
                style={{ '--tile-accent': category.color }}
                onClick={() => handleCategorySelect(category)}
                onKeyDown={onTileKey(() => handleCategorySelect(category))}
                whileTap={{ scale: 0.98 }}
              >
                <div className="wb-tile-icon"><Icon size={20} strokeWidth={1.75} aria-hidden="true" /></div>
                <h3 className="wb-tile-name">
                  {ar ? category.nameAr : category.nameEn}
                </h3>
                <p className="wb-tile-description">
                  {ar
                    ? `${words.length} كلمات · ${letterRange(words)} حروف`
                    : `${words.length} words · ${letterRange(words)} letters`}
                </p>
                {done > 0 && (
                  <p className={`wb-tile-progress ${complete ? 'is-done' : ''}`}>
                    {complete && <StarMark size={14} className="earned-star" />}
                    {complete
                      ? (ar ? 'كلها مبنية' : 'All built')
                      : (ar ? `${done} من ${words.length} مبنية` : `${done} of ${words.length} built`)}
                  </p>
                )}
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    );
  };

  /** The answer strip: one slot per letter, with a gap between words. */
  const renderSlots = (currentWord) => {
    const groups = currentWord.arabic.split(/\s+/).map((w) => Array.from(w).length);
    let cursor = 0;
    return groups.map((size, groupIndex) => {
      const slots = [];
      for (let i = 0; i < size; i += 1) {
        const tile = selectedLetters[cursor];
        slots.push(tile ? (
          <motion.button
            type="button"
            key={`tile-${tile.id}`}
            className="wb-letter selected mz-arabic-display"
            lang="ar"
            aria-label={ar ? `${tile.letter}، اضغط لإرجاعه` : `${tile.letter}, tap to move it back`}
            onClick={() => handleLetterClick(tile, false)}
            whileTap={{ scale: 0.97 }}
          >
            {tile.letter}
          </motion.button>
        ) : (
          <span key={`slot-${cursor}`} className={`wb-slot ${cursor === selectedLetters.length ? 'is-next' : ''}`} aria-hidden="true" />
        ));
        cursor += 1;
      }
      return <span className="wb-slot-group" key={groupIndex}>{slots}</span>;
    });
  };

  const renderWordBuilder = () => {
    const currentWord = selectedCategory.words[currentWordIndex];
    const total = selectedCategory.words.length;
    const CategoryIcon = selectedCategory.icon;
    const phonetic = currentWord.phonetic || transliterate(currentWord.arabic);
    const isLast = currentWordIndex === total - 1;

    return (
      <motion.div key="game" className="word-builder-game" {...enter}>
        <div className="game-header">
          <button type="button" className="wb-back" onClick={leaveCategory}>
            <BackIcon size={18} strokeWidth={1.75} aria-hidden="true" />
            {ar ? 'رجوع' : 'Back'}
          </button>
          <span className="category-badge" style={{ '--tile-accent': selectedCategory.color }}>
            <CategoryIcon size={16} strokeWidth={1.75} aria-hidden="true" />
            {ar ? selectedCategory.nameAr : selectedCategory.nameEn}
          </span>
          <div className="stats-container">
            <span className="wb-stat">
              {ar ? 'سلسلة' : 'Streak'} <strong>{streak}</strong>
            </span>
            <span className="wb-stat wb-stat--earned" title={ar ? 'نقاط من هنا' : 'Points here'}>
              <StarMark size={14} className="earned-star" />
              <strong>{progress.totalPoints}</strong>
            </span>
          </div>
        </div>

        {/* One word at a time: a step count and a thin bar. */}
        <div className="wb-progress">
          <span className="wb-step">
            {ar ? `الكلمة ${currentWordIndex + 1} من ${total}` : `Word ${currentWordIndex + 1} of ${total}`}
          </span>
          <div className="wb-progress-track" aria-hidden="true">
            <div className="wb-progress-fill" style={{ width: `${((currentWordIndex + (showSuccess ? 1 : 0)) / total) * 100}%` }} />
          </div>
        </div>

        <motion.div
          key={currentWordIndex}
          className="word-card"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="word-image-container">
            <WordPicture word={currentWord} />
          </div>

          {/* What the picture is, in English, and a hint that says the word. */}
          <div className="word-hint-container">
            {!ar && <span className="word-meaning">{currentWord.english}</span>}
            {showHint || showSuccess ? (
              <button type="button" className="hint-btn is-open" onClick={() => arabicVoice.speak(currentWord.arabic, true)}>
                <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
                <span className="word-hint-phonetic">{phonetic}</span>
              </button>
            ) : (
              <button type="button" className="hint-btn" onClick={handleHint}>
                <Lightbulb size={18} strokeWidth={1.75} aria-hidden="true" />
                {ar ? 'تلميح: استمع للكلمة' : 'Hint: hear the word'}
              </button>
            )}
          </div>

          {showSuccess && currentReward ? (
            /* Correct: the finished word, what it means, what it earned, and
               the one next action. Calm and inline; the full celebration waits
               for the last word. */
            <motion.div
              className="wb-success"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              <span className="wb-success-label" role="status">
                <Check size={18} strokeWidth={2} aria-hidden="true" />
                {ar ? 'صحيح' : 'Correct'}
              </span>
              <span className="wb-success-word mz-arabic-display" lang="ar" dir="rtl">{currentWord.arabic}</span>
              <span className="wb-success-meaning">
                {phonetic}{!ar && ` · ${currentWord.english.toLowerCase()}`}
              </span>
              {currentReward.points > 0 ? (
                <span className="wb-success-points">
                  <StarMark size={14} className="earned-star" />
                  +{currentReward.points}
                  {currentReward.streak > 1 && (
                    <span className="wb-success-streak">
                      {ar ? `· سلسلة ${currentReward.streak}` : `· ${currentReward.streak} in a row`}
                    </span>
                  )}
                </span>
              ) : !currentReward.firstTime && (
                <span className="wb-success-streak">
                  {ar ? 'بنيتها من قبل، تدريب جيد' : 'Built before: good practice'}
                </span>
              )}
              <button type="button" ref={nextRef} className="wb-next-btn" onClick={handleNextWord}>
                {isLast
                  ? (ar ? 'انتهيت، اعرض النتيجة' : 'Finish')
                  : (ar ? 'الكلمة التالية' : 'Next word')}
                <NextIcon size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </motion.div>
          ) : (
            <>
              <div className="selected-letters-area">
                <h3 className="area-title">
                  {ar ? 'كلمتك' : 'Your word'}
                </h3>
                {/* Right to left in both languages: it is Arabic. */}
                <div className="letters-container selected" dir="rtl">
                  {renderSlots(currentWord)}
                </div>
                {selectedLetters.length === 0 && (
                  <p className="empty-state">
                    {ar ? 'اختر الحروف من الأسفل، من اليمين إلى اليسار' : 'Tap the letters below, right to left'}
                  </p>
                )}
                {wrongTry && (
                  <p className="wb-wrong" role="status">
                    <X size={18} strokeWidth={2} aria-hidden="true" />
                    {ar ? 'ليس تماماً، اضغط حرفاً لإرجاعه وحاول مرة أخرى' : 'Not quite, tap a letter to move it back and try again'}
                  </p>
                )}
              </div>

              <div className="available-letters-area">
                <h3 className="area-title">
                  {ar ? 'الحروف' : 'Letters'}
                </h3>
                <div className="letters-container available" dir="rtl">
                  {availableLetters.map((letterObj) => (
                    <motion.button
                      type="button"
                      key={`available-${letterObj.id}`}
                      className="wb-letter available mz-arabic-display"
                      lang="ar"
                      onClick={() => handleLetterClick(letterObj, true)}
                      whileTap={{ scale: 0.97 }}
                    >
                      {letterObj.letter}
                    </motion.button>
                  ))}
                </div>
              </div>

              <div className="game-controls">
                <button
                  type="button"
                  className="control-btn reset-btn"
                  onClick={handleReset}
                  disabled={selectedLetters.length === 0}
                >
                  <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
                  {ar ? 'ابدأ من جديد' : 'Start over'}
                </button>
              </div>
            </>
          )}
        </motion.div>
      </motion.div>
    );
  };

  /** The end of a category: every word, how it went, and one next step. */
  const renderRoundComplete = () => {
    const key = (id) => levelKey(selectedDifficulty.id, id);
    const nextCategory = WORD_CATEGORIES.find((c) => {
      if (c.id === selectedCategory.id) return false;
      const words = wordsForLevel(c, selectedDifficulty.id);
      const done = progress.built[key(c.id)] || [];
      return words.some((w) => !done.includes(w.arabic));
    });
    const helped = roundLog.filter((entry) => !entry.perfect);
    const earned = roundLog.reduce((sum, entry) => sum + entry.points, 0);
    const levelIndex = DIFFICULTY_LEVELS.findIndex((l) => l.id === selectedDifficulty.id);
    const nextLevel = DIFFICULTY_LEVELS[levelIndex + 1];
    const categoryName = ar ? selectedCategory.nameAr : selectedCategory.nameEn.toLowerCase();

    let nextStep;
    if (helped.length > 0) {
      nextStep = ar ? 'الخطوة التالية: ابنِ هذه الفئة مرة أخرى بلا تلميح.' : 'Next step: build this set again without a hint.';
    } else if (nextCategory) {
      nextStep = ar ? `الخطوة التالية: ${nextCategory.nameAr}.` : `Next step: ${nextCategory.nameEn}.`;
    } else if (nextLevel) {
      nextStep = ar ? `الخطوة التالية: المستوى ${nextLevel.nameAr}.` : `Next step: the ${nextLevel.nameEn} level.`;
    } else {
      nextStep = ar ? 'بنيت كل الكلمات في كل المستويات. جرّب ترتيب الحروف بعدها.' : 'Every word at every level. Try the Letter Builder next.';
    }

    return (
      <motion.section
        key="complete"
        className="wb-complete"
        tabIndex={-1}
        ref={doneRef}
        aria-labelledby="wb-complete-title"
        {...enter}
      >
        <h2 className="wb-complete-title" id="wb-complete-title">
          <StarMark size={18} className="earned-star" />
          {ar ? `بنيت كل كلمات ${categoryName}` : `You built every word in ${selectedCategory.nameEn}`}
        </h2>
        <p className="wb-complete-summary">
          {ar
            ? `${roundLog.length - helped.length} من ${roundLog.length} بلا مساعدة`
            : `${roundLog.length - helped.length} of ${roundLog.length} with no help`}
          {earned > 0 && (
            <span className="wb-complete-points">
              <StarMark size={14} className="earned-star" />
              {ar ? arPoints(earned) : `+${earned} points`}
            </span>
          )}
        </p>
        <ul className="wb-complete-list">
          {roundLog.map((entry) => (
            <li key={entry.word.arabic} className={`wb-complete-item ${entry.perfect ? '' : 'is-helped'}`}>
              <span className="wb-complete-emoji" aria-hidden="true">{entry.word.emoji}</span>
              <span className="wb-complete-arabic mz-arabic-display" lang="ar" dir="rtl">{entry.word.arabic}</span>
              <span className="wb-complete-meta">
                {entry.word.phonetic || transliterate(entry.word.arabic)}
                {!ar && ` · ${entry.word.english.toLowerCase()}`}
              </span>
              <span className="wb-complete-mark">
                {entry.perfect
                  ? <Check size={16} strokeWidth={2} aria-label={ar ? 'بلا مساعدة' : 'No help'} />
                  : <span className="wb-complete-helped">{ar ? 'بمساعدة' : 'With help'}</span>}
              </span>
            </li>
          ))}
        </ul>
        <p className="wb-complete-next">{nextStep}</p>
        <div className="wb-complete-actions">
          {nextCategory && helped.length === 0 ? (
            <button type="button" className="wb-next-btn" onClick={() => handleCategorySelect(nextCategory)}>
              {ar ? nextCategory.nameAr : nextCategory.nameEn}
              <NextIcon size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className="wb-next-btn" onClick={() => handleCategorySelect(WORD_CATEGORIES.find((c) => c.id === selectedCategory.id))}>
              <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
              {ar ? 'ابنِها مرة أخرى' : 'Build them again'}
            </button>
          )}
          <button type="button" className="control-btn" onClick={leaveCategory}>
            {ar ? 'كل الفئات' : 'All categories'}
          </button>
          {!nextCategory && nextLevel && (
            <button type="button" className="control-btn" onClick={() => { leaveCategory(); setSelectedDifficulty(nextLevel); }}>
              {ar ? `المستوى ${nextLevel.nameAr}` : `${nextLevel.nameEn} level`}
            </button>
          )}
          {!nextCategory && !nextLevel && onSectionSelect && (
            <button type="button" className="control-btn" onClick={() => { playClickSound(); onSectionSelect('letterwordbuilder'); }}>
              {ar ? 'ترتيب الحروف' : 'Letter Builder'}
            </button>
          )}
        </div>
      </motion.section>
    );
  };

  let screen;
  if (!selectedDifficulty) screen = renderDifficultySelection();
  else if (!selectedCategory) screen = renderCategorySelection();
  else if (roundComplete) screen = renderRoundComplete();
  else screen = renderWordBuilder();

  return (
    <div className="arabic-word-builder">
      <div className="word-builder-header">
        <h1 className="word-builder-title">
          {ar ? 'بناء الكلمات' : 'Word Builder'}
        </h1>
        <p className="word-builder-subtitle">
          {ar
            ? 'شاهد الصورة ورتّب الحروف لتكوين الكلمة'
            : 'Look at the picture and put the letters in order'
          }
        </p>
      </div>

      <AnimatePresence mode="wait">
        {screen}
      </AnimatePresence>

      {/* One celebration, when the last word of a category is built. */}
      <CelebrationPopup
        show={showCelebration}
        language={language}
        userEmail={userEmail.current}
        message={ar ? 'بنيت كل الكلمات' : 'You built every word'}
        onClose={closeCelebration}
      />
    </div>
  );
};

export default ArabicWordBuilder;
