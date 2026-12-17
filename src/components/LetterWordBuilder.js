import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useVoiceOver } from '../hooks/useVoiceOver';
import CelebrationPopup from './CelebrationPopup';
import { transliterate } from '../utils/phonetics';
import { awardPoints, POINT_VALUES } from '../utils/pointsUtils';
import { playCorrectSound, playWrongSound, playClickSound } from '../utils/soundEffects';
import StarMark from './StarMark';
import {
  ArrowLeft, ArrowRight, Check, X, RotateCcw, BookOpen, Smile, Home, Hand, Volume2
} from 'lucide-react';
import './LetterWordBuilder.css';
import { arPluralCategory } from '../utils/arabicCounts';

/** Line icons for the word categories (they were emoji). */
const CATEGORY_ICONS = { Learning: BookOpen, Feelings: Smile, Everyday: Home, Actions: Hand };

/**
 * One tile per letter, with its vowel marks kept on it. Splitting on every
 * code point gave the marks (fatha, shadda...) tiles of their own, which look
 * empty and cannot be read. Joining the tiles still rebuilds the exact word.
 */
const toTiles = (word) => word.match(/[^ً-ْٰ][ً-ْٰ]*/g) || [];

/** Fisher-Yates, never handing back the word already in order. */
const shuffleTiles = (word) => {
  const tiles = toTiles(word).map((letter, id) => ({ letter, id }));
  const shuffle = () => {
    const array = [...tiles];
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  };
  let shuffled = shuffle();
  for (let tries = 0; tries < 12 && tiles.length > 1 && shuffled.map((t) => t.letter).join('') === word; tries += 1) {
    shuffled = shuffle();
  }
  return shuffled;
};

const getSessionEmail = () => {
  try {
    return JSON.parse(localStorage.getItem('stellar_session') || '{}').email || null;
  } catch (error) {
    return null;
  }
};

/** Words already built, per learner, so progress survives leaving the screen. */
const completedKey = (email) => `stellar_letterbuilder_${email}`;
const loadCompleted = (email) => {
  if (!email) return [];
  try {
    const list = JSON.parse(localStorage.getItem(completedKey(email))) || [];
    return Array.isArray(list) ? list : [];
  } catch (error) {
    return [];
  }
};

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

// All words from the words section
const WORDS = [
  // Learning
  { arabic: 'تَعَلُّم', english: 'Learn', image: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=400&h=300&fit=crop', category: { nameEn: 'Learning', nameAr: 'التعلم', icon: '📖', color: '#10b981' } },
  { arabic: 'كِتَاب', english: 'Book', image: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=400&h=300&fit=crop', category: { nameEn: 'Learning', nameAr: 'التعلم', icon: '📖', color: '#10b981' } },
  { arabic: 'قَلَم', english: 'Pen', emoji: '🖊️', image: null, category: { nameEn: 'Learning', nameAr: 'التعلم', icon: '📖', color: '#10b981' } },
  { arabic: 'قِرَاءَة', english: 'Reading', image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400&h=300&fit=crop', category: { nameEn: 'Learning', nameAr: 'التعلم', icon: '📖', color: '#10b981' } },
  // Feelings
  { arabic: 'سَعِيد', english: 'Happy', image: 'https://images.unsplash.com/photo-1507537297725-24a1c029d3ca?w=400&h=300&fit=crop', category: { nameEn: 'Feelings', nameAr: 'المشاعر', icon: '😊', color: '#f59e0b' } },
  { arabic: 'حُبّ', english: 'Love', image: 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=400&h=300&fit=crop', category: { nameEn: 'Feelings', nameAr: 'المشاعر', icon: '😊', color: '#f59e0b' } },
  { arabic: 'صَدِيق', english: 'Friend', image: 'https://images.unsplash.com/photo-1552664730-d307ca884978?w=400&h=300&fit=crop', category: { nameEn: 'Feelings', nameAr: 'المشاعر', icon: '😊', color: '#f59e0b' } },
  { arabic: 'مُسَاعَدَة', english: 'Help', image: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=400&h=300&fit=crop', category: { nameEn: 'Feelings', nameAr: 'المشاعر', icon: '😊', color: '#f59e0b' } },
  // Everyday
  { arabic: 'طَعَام', english: 'Food', image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=300&fit=crop', category: { nameEn: 'Everyday', nameAr: 'يومي', icon: '🏠', color: '#ec4899' } },
  { arabic: 'مَاء', english: 'Water', image: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=300&fit=crop', category: { nameEn: 'Everyday', nameAr: 'يومي', icon: '🏠', color: '#ec4899' } },
  { arabic: 'بَيْت', english: 'Home', image: 'https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=400&h=300&fit=crop', category: { nameEn: 'Everyday', nameAr: 'يومي', icon: '🏠', color: '#ec4899' } },
  { arabic: 'عَائِلَة', english: 'Family', image: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?w=400&h=300&fit=crop', category: { nameEn: 'Everyday', nameAr: 'يومي', icon: '🏠', color: '#ec4899' } },
  // Actions
  { arabic: 'لَعِب', english: 'Play', emoji: '⚽', image: null, category: { nameEn: 'Actions', nameAr: 'الأفعال', icon: '🎯', color: '#8b5cf6' } },
  { arabic: 'نَوْم', english: 'Sleep', image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=400&h=300&fit=crop', category: { nameEn: 'Actions', nameAr: 'الأفعال', icon: '🎯', color: '#8b5cf6' } },
  { arabic: 'أَكْل', english: 'Eat', image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400&h=300&fit=crop', category: { nameEn: 'Actions', nameAr: 'الأفعال', icon: '🎯', color: '#8b5cf6' } },
  { arabic: 'كِتَابَة', english: 'Write', image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?w=400&h=300&fit=crop', category: { nameEn: 'Actions', nameAr: 'الأفعال', icon: '🎯', color: '#8b5cf6' } }
];

const LetterWordBuilder = ({ language, onSectionSelect }) => {
  const userEmail = useRef(getSessionEmail());
  const [completedWords, setCompletedWords] = useState(() => loadCompleted(userEmail.current));
  // Pick up at the first word not built yet, so coming back is not a restart.
  const [currentWordIndex, setCurrentWordIndex] = useState(() => {
    const done = loadCompleted(userEmail.current);
    const first = WORDS.findIndex((_, i) => !done.includes(i));
    return first < 0 ? 0 : first;
  });
  const [selectedLetters, setSelectedLetters] = useState([]);
  const [availableLetters, setAvailableLetters] = useState([]);
  const [isCorrect, setIsCorrect] = useState(false);
  // A gentle "not quite" after a wrong check; cleared on the next tap.
  const [wrongTry, setWrongTry] = useState(false);
  const [showCelebrationPopup, setShowCelebrationPopup] = useState(false);
  // The summary after the last word is built.
  const [showSummary, setShowSummary] = useState(false);
  const [failedImages, setFailedImages] = useState([]);
  const nextRef = useRef(null);
  const summaryRef = useRef(null);
  const closeCelebration = useCallback(() => setShowCelebrationPopup(false), []);

  // Voice Over: phrases in the interface language, Arabic words in an Arabic voice.
  const voiceOver = useVoiceOver(language, { autoPlayEnabled: true });
  const arabicVoice = useVoiceOver('ar', { autoPlayEnabled: true });

  const currentWord = WORDS[currentWordIndex];
  const ar = language === 'ar';

  useEffect(() => {
    setAvailableLetters(shuffleTiles(currentWord.arabic));
    setSelectedLetters([]);
    setIsCorrect(false);
    setWrongTry(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWordIndex]);

  // After a correct word, "Next" takes the focus: the one next action.
  useEffect(() => {
    if (isCorrect && nextRef.current) nextRef.current.focus();
  }, [isCorrect]);

  useEffect(() => {
    if (showSummary && summaryRef.current) summaryRef.current.focus();
  }, [showSummary]);

  const handleLetterClick = (tile, fromAvailable = true) => {
    if (isCorrect) return;
    playClickSound();
    if (fromAvailable) {
      setSelectedLetters([...selectedLetters, tile]);
      setAvailableLetters(availableLetters.filter((t) => t.id !== tile.id));
    } else {
      setAvailableLetters([...availableLetters, tile]);
      setSelectedLetters(selectedLetters.filter((t) => t.id !== tile.id));
    }
    setWrongTry(false);
  };

  const checkAnswer = () => {
    const userWord = selectedLetters.map((tile) => tile.letter).join('');
    const correct = userWord === currentWord.arabic;

    if (correct) {
      setIsCorrect(true);
      // "Well done" in the interface language, then the word in Arabic.
      voiceOver.speak(ar ? 'أحسنت' : 'Well done', true);
      arabicVoice.speak(currentWord.arabic, false);

      // Points the first time each word is built, saved per learner.
      let finishedAll = false;
      if (!completedWords.includes(currentWordIndex)) {
        const next = [...completedWords, currentWordIndex];
        setCompletedWords(next);
        finishedAll = next.length === WORDS.length;
        if (userEmail.current) {
          try {
            localStorage.setItem(completedKey(userEmail.current), JSON.stringify(next));
          } catch (error) {
            // Storage unavailable.
          }
          awardPoints(userEmail.current, 'WORD_BUILT_CORRECT');
        }
      }
      // A chime per word; the celebration popup (which chimes itself) is
      // saved for the moment the last unbuilt word is built.
      if (finishedAll) {
        setShowCelebrationPopup(true);
        setShowSummary(true);
      } else {
        playCorrectSound();
      }
    } else {
      setIsCorrect(false);
      // A visible, gentle "not yet" rather than silence — a check button that
      // appears to do nothing reads as broken.
      playWrongSound();
      setWrongTry(true);
      voiceOver.speak(ar ? 'ليس بعد، حاول مرة أخرى' : 'Not quite yet, try again', true);
    }
  };

  const resetWord = () => {
    playClickSound();
    setAvailableLetters(shuffleTiles(currentWord.arabic));
    setSelectedLetters([]);
    setIsCorrect(false);
    setWrongTry(false);
  };

  // "Next" goes on in order; at the end it goes to the first word not yet
  // built, so a learner who skipped one is never stuck on a dead button.
  const firstUnbuilt = WORDS.findIndex((_, i) => !completedWords.includes(i));
  const isLastWord = currentWordIndex === WORDS.length - 1;
  const nextTarget = !isLastWord ? currentWordIndex + 1 : (firstUnbuilt >= 0 && firstUnbuilt !== currentWordIndex ? firstUnbuilt : -1);

  const goTo = (index) => {
    playClickSound();
    setShowSummary(false);
    setCurrentWordIndex(index);
  };

  const CategoryIcon = CATEGORY_ICONS[currentWord.category.nameEn] || BookOpen;
  const PrevIcon = ar ? ArrowRight : ArrowLeft;
  const NextIcon = ar ? ArrowLeft : ArrowRight;
  const builtBefore = completedWords.includes(currentWordIndex);
  const full = availableLetters.length === 0 && selectedLetters.length > 0;
  const allBuilt = completedWords.length === WORDS.length;
  const left = WORDS.length - completedWords.length;

  // One celebration, when the last one is built. It is rendered on the summary
  // too — the summary replaces the card at that very moment, and the popup
  // used to live only on the card, so it never appeared.
  const celebration = (
    <CelebrationPopup
      show={showCelebrationPopup}
      language={language}
      userEmail={userEmail.current}
      message={ar ? 'بنيت كل الكلمات' : 'You built every word'}
      onClose={closeCelebration}
    />
  );

  const header = (
    <div className="builder-header">
      <h1 className="builder-title">
        {ar ? 'ترتيب الحروف' : 'Letter Builder'}
      </h1>
      <p className="builder-subtitle">
        {ar ? 'رتّب الحروف لتكوين الكلمة' : 'Put the letters in order to build the word'}
      </p>
    </div>
  );

  if (showSummary) {
    const categories = [];
    WORDS.forEach((word) => {
      if (!categories.includes(word.category.nameEn)) categories.push(word.category.nameEn);
    });
    return (
      <div className="letter-word-builder">
        {header}
        <section className="builder-summary" tabIndex={-1} ref={summaryRef} aria-labelledby="lwb-summary-title">
          <h2 className="builder-summary-title" id="lwb-summary-title">
            <StarMark size={18} className="earned-star" />
            {ar ? `بنيت كل الكلمات الـ${WORDS.length}` : `You built all ${WORDS.length} words`}
          </h2>
          <p className="builder-summary-text">
            {ar
              ? `+${WORDS.length * POINT_VALUES.WORD_BUILT_CORRECT} نقطة من هذا التمرين. هذه هي الكلمات:`
              : `+${WORDS.length * POINT_VALUES.WORD_BUILT_CORRECT} points from this exercise. Here they are:`}
          </p>
          {categories.map((name) => {
            const group = WORDS.filter((w) => w.category.nameEn === name);
            return (
              <div key={name} className="builder-summary-group">
                <h3 className="builder-summary-group-title">{ar ? group[0].category.nameAr : name}</h3>
                <ul className="builder-summary-list">
                  {group.map((word) => (
                    <li key={word.arabic} className="builder-summary-item">
                      <span className="builder-summary-arabic mz-arabic-display" lang="ar" dir="rtl">{word.arabic}</span>
                      <span className="builder-summary-meta">
                        {transliterate(word.arabic)}
                        {!ar && ` · ${word.english.toLowerCase()}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          <p className="builder-summary-next">
            {ar ? 'الخطوة التالية: ضع الكلمات في جمل مع بناء الجمل.' : 'Next step: put words into sentences with the Sentence Builder.'}
          </p>
          <div className="builder-actions">
            {onSectionSelect && (
              <button type="button" className="action-btn check-btn" onClick={() => { playClickSound(); onSectionSelect('sentencebuilder'); }}>
                {ar ? 'بناء الجمل' : 'Sentence Builder'}
                <NextIcon size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="action-btn" onClick={() => goTo(0)}>
              <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
              {ar ? 'تدرّب من البداية' : 'Practice from the start'}
            </button>
          </div>
        </section>
        {celebration}
      </div>
    );
  }

  return (
    <div className="letter-word-builder">
      {header}

      {/* Where you are: a step count, a thin bar, and how many are done. */}
      <div className="builder-steps">
        <div className="progress-info">
          <span className="progress-label">
            {ar ? `الكلمة ${currentWordIndex + 1} من ${WORDS.length}` : `Word ${currentWordIndex + 1} of ${WORDS.length}`}
          </span>
          <span className="completed-count">
            <StarMark size={14} className="earned-star" />
            {ar ? `${completedWords.length} من ${WORDS.length} مبنية` : `${completedWords.length} of ${WORDS.length} built`}
          </span>
        </div>
        <div className="progress-bar-container" aria-hidden="true">
          <div
            className="progress-bar-fill"
            style={{ width: `${(completedWords.length / WORDS.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="builder-card">
        <div className="builder-card-top">
          {/* Category: a small tinted marker */}
          <span
            className="category-badge-builder"
            style={{ '--tile-accent': currentWord.category.color }}
          >
            <CategoryIcon size={16} strokeWidth={1.75} aria-hidden="true" />
            {ar ? currentWord.category.nameAr : currentWord.category.nameEn}
          </span>
          {builtBefore && (
            <span className="completed-this-word">
              <Check size={16} strokeWidth={2} aria-hidden="true" />
              {ar ? 'بنيت هذه من قبل' : 'You built this one'}
            </span>
          )}
        </div>

        {/* Word Image */}
        <div className="word-image-section">
          {/* Two photos showed something else (toy soldiers for "pen", a
              barbell for "play"); those words show their emoji instead, as
              does any photo that cannot load. */}
          {currentWord.image && !failedImages.includes(currentWord.image) ? (
            <img
              src={currentWord.image}
              alt={currentWord.english}
              className="word-builder-image"
              onError={() => setFailedImages((list) => [...list, currentWord.image])}
            />
          ) : (
            <span className="word-builder-image word-builder-emoji" role="img" aria-label={currentWord.english}>
              {currentWord.emoji || '🖼️'}
            </span>
          )}
          <div className="word-hint">
            <span className="hint-label">
              {ar ? 'ابنِ كلمة هذه الصورة' : 'Build the word for'}
            </span>
            {!ar && <div className="hint-english">{currentWord.english}</div>}
            {/* How the target word sounds, and a button to hear it. Without
                them, assembling the letters is a shape puzzle. */}
            <button
              type="button"
              className="hint-listen"
              onClick={() => arabicVoice.speak(currentWord.arabic, true)}
            >
              <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
              <span className="hint-phonetic">{transliterate(currentWord.arabic)}</span>
            </button>
          </div>
        </div>

        {/* Building Area */}
        <div className="building-area">
          <h3 className="area-label">
            {ar ? 'كلمتك' : 'Your word'}
          </h3>
          <div
            className={`selected-letters-container ${isCorrect ? 'correct' : ''} ${wrongTry ? 'wrong' : ''}`}
            dir="rtl"
          >
            {selectedLetters.length === 0 ? (
              <div className="placeholder-text" dir={ar ? 'rtl' : 'ltr'}>
                {ar ? 'اضغط على الحروف أدناه، من اليمين إلى اليسار' : 'Tap the letters below, right to left'}
              </div>
            ) : (
              selectedLetters.map((tile) => (
                <motion.button
                  type="button"
                  key={`selected-${tile.id}`}
                  className="letter-chip selected mz-arabic-display"
                  lang="ar"
                  onClick={() => handleLetterClick(tile, false)}
                  whileTap={{ scale: 0.97 }}
                  disabled={isCorrect}
                >
                  {tile.letter}
                </motion.button>
              ))
            )}
          </div>

          <div className="builder-feedback" aria-live="polite">
            {isCorrect && (
              <p className="builder-feedback-msg correct">
                <Check size={18} strokeWidth={2} aria-hidden="true" />
                <span>
                  {ar ? 'صحيح، ' : 'Correct, '}
                  <span className="mz-arabic-display feedback-arabic" lang="ar" dir="rtl">{currentWord.arabic}</span>
                  {ar ? '' : ` means ${currentWord.english.toLowerCase()}`}
                </span>
              </p>
            )}
            {wrongTry && (
              <p className="builder-feedback-msg wrong">
                <X size={18} strokeWidth={2} aria-hidden="true" />
                {ar ? 'ليس تماماً، اضغط حرفاً لإرجاعه وحاول مرة أخرى' : 'Not quite, tap a letter to move it back and try again'}
              </p>
            )}
          </div>
        </div>

        {/* Available Letters */}
        <div className="available-letters-area">
          <h3 className="area-label">
            {ar ? 'الحروف' : 'Letters'}
          </h3>
          <div className="available-letters-container" dir="rtl">
            {availableLetters.map((tile) => (
              <motion.button
                type="button"
                key={`available-${tile.id}`}
                className="letter-chip available mz-arabic-display"
                lang="ar"
                onClick={() => handleLetterClick(tile, true)}
                whileTap={{ scale: 0.97 }}
              >
                {tile.letter}
              </motion.button>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="builder-actions">
          <motion.button
            type="button"
            className="action-btn reset-btn"
            onClick={resetWord}
            whileTap={{ scale: 0.97 }}
            disabled={selectedLetters.length === 0 || isCorrect}
          >
            <RotateCcw size={18} strokeWidth={1.75} aria-hidden="true" />
            {ar ? 'ابدأ من جديد' : 'Start over'}
          </motion.button>

          <motion.button
            type="button"
            className="action-btn check-btn"
            onClick={checkAnswer}
            disabled={!full || isCorrect}
            whileTap={{ scale: 0.97 }}
          >
            <Check size={18} strokeWidth={1.75} aria-hidden="true" />
            {ar ? 'تحقق' : 'Check'}
            {!builtBefore && (
              <span className="check-points">+{POINT_VALUES.WORD_BUILT_CORRECT}</span>
            )}
          </motion.button>
        </div>
      </div>

      {/* Navigation */}
      <div className="builder-navigation">
        <button
          type="button"
          className="nav-btn-builder"
          onClick={() => goTo(currentWordIndex - 1)}
          disabled={currentWordIndex === 0}
        >
          <PrevIcon size={18} strokeWidth={1.75} aria-hidden="true" />
          {ar ? 'السابق' : 'Previous'}
        </button>

        {!allBuilt && isLastWord && left > 0 && (
          <span className="builder-left">
            {ar
              ? `بقي ${arCount(left, 'كلمة واحدة', 'كلمتان', 'كلمات', 'كلمة')}`
              : `${left} ${left === 1 ? 'word' : 'words'} left to build`}
          </span>
        )}

        <button
          type="button"
          ref={nextRef}
          className={`nav-btn-builder ${isCorrect ? 'is-next' : ''}`}
          onClick={() => (nextTarget >= 0 ? goTo(nextTarget) : setShowSummary(true))}
          disabled={nextTarget < 0 && !allBuilt}
        >
          {nextTarget >= 0 && isLastWord
            ? (ar ? 'الكلمة التالية غير المبنية' : 'Next unbuilt word')
            : nextTarget < 0 && allBuilt
              ? (ar ? 'الملخص' : 'Summary')
              : (ar ? 'التالي' : 'Next')}
          <NextIcon size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {/* One celebration, when every word has been built. Each word gets a
          chime and the inline "Correct" instead. */}
      {celebration}
    </div>
  );
};

export default LetterWordBuilder;
