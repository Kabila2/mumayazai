import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useVoiceOver } from '../hooks/useVoiceOver';
import CelebrationPopup from './CelebrationPopup';
import { transliterate } from '../utils/phonetics';
import { awardPoints, POINT_VALUES } from '../utils/pointsUtils';
import { playCorrectSound, playWrongSound, playClickSound } from '../utils/soundEffects';
import StarMark from './StarMark';
import {
  ArrowLeft, ArrowRight, Check, X, RotateCcw, MessageCircle, Smile, Home, Hand, Volume2
} from 'lucide-react';
import './SentenceBuilder.css';
import { arPluralCategory } from '../utils/arabicCounts';

/** Line icons for the sentence categories (they were emoji). */
const CATEGORY_ICONS = { Greetings: MessageCircle, 'Daily Life': Home, Feelings: Smile, Actions: Hand };

/** The word tiles in a random order that is never already the sentence. */
const shuffleTiles = (sentence) => {
  const tiles = sentence.words.map((word, id) => ({ letter: word, id }));
  const shuffle = () => {
    const array = [...tiles];
    for (let i = array.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  };
  let shuffled = shuffle();
  for (let tries = 0; tries < 12 && tiles.length > 1 && shuffled.map((x) => x.letter).join(' ') === sentence.arabic; tries += 1) {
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

/** Sentences already built, per learner, so progress survives leaving. */
const completedKey = (email) => `stellar_sentencebuilder_${email}`;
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

// All sentences from the sentences section
const WORDS = [
  // Greetings
  {
    arabic: 'السَّلامُ عَلَيْكُم',
    english: 'Peace be upon you',
    words: ['السَّلامُ', 'عَلَيْكُم'],
    category: { nameEn: 'Greetings', nameAr: 'التحيات', icon: '👋', color: '#10b981' }
  },
  {
    arabic: 'صَباحُ الخَيْر',
    english: 'Good morning',
    words: ['صَباحُ', 'الخَيْر'],
    category: { nameEn: 'Greetings', nameAr: 'التحيات', icon: '👋', color: '#10b981' }
  },
  {
    arabic: 'كَيْفَ حالُكَ؟',
    english: 'How are you?',
    words: ['كَيْفَ', 'حالُكَ؟'],
    category: { nameEn: 'Greetings', nameAr: 'التحيات', icon: '👋', color: '#10b981' }
  },
  {
    arabic: 'أَنا بِخَيْر',
    english: "I'm fine",
    words: ['أَنا', 'بِخَيْر'],
    category: { nameEn: 'Greetings', nameAr: 'التحيات', icon: '👋', color: '#10b981' }
  },
  // Daily Life
  {
    arabic: 'أُحِبُّ الطَّعام',
    english: 'I love food',
    words: ['أُحِبُّ', 'الطَّعام'],
    category: { nameEn: 'Daily Life', nameAr: 'الحياة اليومية', icon: '🏠', color: '#f59e0b' }
  },
  {
    arabic: 'أُريدُ ماء',
    english: 'I want water',
    words: ['أُريدُ', 'ماء'],
    category: { nameEn: 'Daily Life', nameAr: 'الحياة اليومية', icon: '🏠', color: '#f59e0b' }
  },
  {
    arabic: 'البَيْتُ جَميل',
    english: 'The house is beautiful',
    words: ['البَيْتُ', 'جَميل'],
    category: { nameEn: 'Daily Life', nameAr: 'الحياة اليومية', icon: '🏠', color: '#f59e0b' }
  },
  {
    arabic: 'عائِلَتي كَبيرة',
    english: 'My family is big',
    words: ['عائِلَتي', 'كَبيرة'],
    category: { nameEn: 'Daily Life', nameAr: 'الحياة اليومية', icon: '🏠', color: '#f59e0b' }
  },
  // Feelings
  {
    arabic: 'أَنا سَعيد',
    english: 'I am happy',
    words: ['أَنا', 'سَعيد'],
    category: { nameEn: 'Feelings', nameAr: 'المشاعر', icon: '😊', color: '#ec4899' }
  },
  {
    arabic: 'أُحِبُّكَ كَثيراً',
    english: 'I love you very much',
    words: ['أُحِبُّكَ', 'كَثيراً'],
    category: { nameEn: 'Feelings', nameAr: 'المشاعر', icon: '😊', color: '#ec4899' }
  },
  {
    arabic: 'صَديقي لَطيف',
    english: 'My friend is kind',
    words: ['صَديقي', 'لَطيف'],
    category: { nameEn: 'Feelings', nameAr: 'المشاعر', icon: '😊', color: '#ec4899' }
  },
  {
    arabic: 'شُكْراً جَزيلاً',
    english: 'Thank you very much',
    words: ['شُكْراً', 'جَزيلاً'],
    category: { nameEn: 'Feelings', nameAr: 'المشاعر', icon: '😊', color: '#ec4899' }
  },
  // Actions
  {
    arabic: 'أَذْهَبُ إلى المَدْرَسة',
    english: 'I go to school',
    words: ['أَذْهَبُ', 'إلى', 'المَدْرَسة'],
    category: { nameEn: 'Actions', nameAr: 'الأفعال', icon: '🎯', color: '#8b5cf6' }
  },
  {
    arabic: 'أَلْعَبُ مَعَ أَصْدِقائي',
    english: 'I play with my friends',
    words: ['أَلْعَبُ', 'مَعَ', 'أَصْدِقائي'],
    category: { nameEn: 'Actions', nameAr: 'الأفعال', icon: '🎯', color: '#8b5cf6' }
  },
  {
    arabic: 'أَقْرَأُ كِتاباً',
    english: 'I read a book',
    words: ['أَقْرَأُ', 'كِتاباً'],
    category: { nameEn: 'Actions', nameAr: 'الأفعال', icon: '🎯', color: '#8b5cf6' }
  },
  {
    arabic: 'أَكْتُبُ الدَّرْس',
    english: 'I write the lesson',
    words: ['أَكْتُبُ', 'الدَّرْس'],
    category: { nameEn: 'Actions', nameAr: 'الأفعال', icon: '🎯', color: '#8b5cf6' }
  }
];

const SentenceBuilder = ({ language, onSectionSelect }) => {
  const userEmail = useRef(getSessionEmail());
  const [completedWords, setCompletedWords] = useState(() => loadCompleted(userEmail.current));
  // Pick up at the first sentence not built yet, so coming back is not a restart.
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
  const nextRef = useRef(null);
  const summaryRef = useRef(null);
  const closeCelebration = useCallback(() => setShowCelebrationPopup(false), []);

  // Voice Over: phrases in the interface language, Arabic words in an Arabic voice.
  const voiceOver = useVoiceOver(language, { autoPlayEnabled: true });
  const arabicVoice = useVoiceOver('ar', { autoPlayEnabled: true });

  const currentWord = WORDS[currentWordIndex];
  const ar = language === 'ar';

  useEffect(() => {
    setAvailableLetters(shuffleTiles(currentWord));
    setSelectedLetters([]);
    setIsCorrect(false);
    setWrongTry(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWordIndex]);

  // After a correct sentence, "Next" takes the focus: the one next action.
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
    const userWord = selectedLetters.map((tile) => tile.letter).join(' ');
    const correct = userWord === currentWord.arabic;

    if (correct) {
      setIsCorrect(true);
      // "Well done" in the interface language, then the sentence in Arabic.
      voiceOver.speak(ar ? 'أحسنت' : 'Well done', true);
      arabicVoice.speak(currentWord.arabic, false);

      // Points the first time each sentence is built, saved per learner.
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
          awardPoints(userEmail.current, 'SENTENCE_BUILT_CORRECT');
        }
      }
      // A chime per word; the celebration popup (which chimes itself) is
      // saved for the moment the last unbuilt sentence is built.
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
    setAvailableLetters(shuffleTiles(currentWord));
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

  const CategoryIcon = CATEGORY_ICONS[currentWord.category.nameEn] || MessageCircle;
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
      message={ar ? 'بنيت كل الجمل' : 'You built every sentence'}
      onClose={closeCelebration}
    />
  );

  const header = (
    <div className="builder-header">
      <h1 className="builder-title">
        {ar ? 'بناء الجمل' : 'Sentence Builder'}
      </h1>
      <p className="builder-subtitle">
        {ar ? 'رتّب الكلمات لتكوين الجملة' : 'Put the words in order to build the sentence'}
      </p>
    </div>
  );

  if (showSummary) {
    const categories = [];
    WORDS.forEach((word) => {
      if (!categories.includes(word.category.nameEn)) categories.push(word.category.nameEn);
    });
    return (
      <div className="sentence-builder">
        {header}
        <section className="builder-summary" tabIndex={-1} ref={summaryRef} aria-labelledby="sb-summary-title">
          <h2 className="builder-summary-title" id="sb-summary-title">
            <StarMark size={18} className="earned-star" />
            {ar ? `بنيت كل الجمل الـ${WORDS.length}` : `You built all ${WORDS.length} sentences`}
          </h2>
          <p className="builder-summary-text">
            {ar
              ? `+${WORDS.length * POINT_VALUES.SENTENCE_BUILT_CORRECT} نقطة من هذا التمرين. هذه هي الجمل:`
              : `+${WORDS.length * POINT_VALUES.SENTENCE_BUILT_CORRECT} points from this exercise. Here they are:`}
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
                        {!ar && ` · ${word.english}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          <p className="builder-summary-next">
            {ar ? 'الخطوة التالية: اختبر نفسك بمراجعة سريعة.' : 'Next step: test yourself with a Quick Review.'}
          </p>
          <div className="builder-actions">
            {onSectionSelect && (
              <button type="button" className="action-btn check-btn" onClick={() => { playClickSound(); onSectionSelect('quiz'); }}>
                {ar ? 'اختبر نفسك' : 'Test Yourself'}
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
    <div className="sentence-builder">
      {header}

      {/* Where you are: a step count, a thin bar, and how many are done. */}
      <div className="builder-steps">
        <div className="progress-info">
          <span className="progress-label">
            {ar ? `الجملة ${currentWordIndex + 1} من ${WORDS.length}` : `Sentence ${currentWordIndex + 1} of ${WORDS.length}`}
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

        {/* Target Sentence Display */}
        <div className="target-sentence">
          <span className="target-label">
            {ar ? 'ابنِ هذه الجملة' : 'Build the sentence for'}
          </span>
          {!ar && <div className="target-english">{currentWord.english}</div>}
          {/* How the finished sentence sounds, and a button to hear it.
              Arranging words you cannot pronounce is a jigsaw, not a
              language exercise. */}
          <button
            type="button"
            className="hint-listen"
            onClick={() => arabicVoice.speak(currentWord.arabic, true)}
          >
            <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
            <span className="target-phonetic">{transliterate(currentWord.arabic)}</span>
          </button>
        </div>

        {/* Building Area */}
        <div className="building-area">
          <h3 className="area-label">
            {ar ? 'جملتك' : 'Your sentence'}
          </h3>
          <div
            className={`selected-words-container ${isCorrect ? 'correct' : ''} ${wrongTry ? 'wrong' : ''}`}
            dir="rtl"
          >
            {selectedLetters.length === 0 ? (
              <div className="placeholder-text" dir={ar ? 'rtl' : 'ltr'}>
                {ar ? 'اضغط على الكلمات أدناه، من اليمين إلى اليسار' : 'Tap the words below, right to left'}
              </div>
            ) : (
              selectedLetters.map((tile) => (
                <motion.button
                  type="button"
                  key={`selected-${tile.id}`}
                  className="sentence-chip selected mz-arabic-display"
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
                  {ar ? '' : ` means “${currentWord.english}”`}
                </span>
              </p>
            )}
            {wrongTry && (
              <p className="builder-feedback-msg wrong">
                <X size={18} strokeWidth={2} aria-hidden="true" />
                {ar ? 'ليس تماماً، اضغط كلمة لإرجاعها وحاول مرة أخرى' : 'Not quite, tap a word to move it back and try again'}
              </p>
            )}
          </div>
        </div>

        {/* Available Words */}
        <div className="available-words-area">
          <h3 className="area-label">
            {ar ? 'الكلمات' : 'Words'}
          </h3>
          <div className="available-words-container" dir="rtl">
            {availableLetters.map((tile) => (
              <motion.button
                type="button"
                key={`available-${tile.id}`}
                className="sentence-chip available mz-arabic-display"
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
              <span className="check-points">+{POINT_VALUES.SENTENCE_BUILT_CORRECT}</span>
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
              ? `بقي ${arCount(left, 'جملة واحدة', 'جملتان', 'جمل', 'جملة')}`
              : `${left} ${left === 1 ? 'sentence' : 'sentences'} left to build`}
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
            ? (ar ? 'الجملة التالية غير المبنية' : 'Next unbuilt sentence')
            : nextTarget < 0 && allBuilt
              ? (ar ? 'الملخص' : 'Summary')
              : (ar ? 'التالي' : 'Next')}
          <NextIcon size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {/* One celebration, when every sentence has been built. Each sentence
          gets a chime and the inline "Correct" instead. */}
      {celebration}
    </div>
  );
};

export default SentenceBuilder;
