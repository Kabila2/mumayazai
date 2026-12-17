import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useVoiceOver } from '../hooks/useVoiceOver';
import { recordModuleItemLearned, getLearnedItems } from '../utils/progressUtils';
import { awardPoints, POINT_VALUES } from '../utils/pointsUtils';
import { checkAchievements } from '../utils/achievementsSystem';
import { PASS_PERCENT } from '../utils/moduleUnlockUtils';
import { learnedPhrase, moduleCompletePhrase } from '../utils/speechPhrasing';
import { playClickSound, playCorrectSound } from '../utils/soundEffects';
import { speakArabic, speakIn } from './lessonSpeech';
import LessonPicture from './LessonPicture';
import LessonPathNote from './LessonPathNote';
import CelebrationPopup from './CelebrationPopup';
import StarMark from './StarMark';
import { BookOpen, Smile, House, Footprints, Volume2, Languages, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import './ArabicWordsLearning.css';

/**
 * The vocabulary this module teaches.
 *
 * At module scope and exported because the Quiz Centre now builds its unit
 * test from the learner’s own completed items, and the ids it has to match
 * (`<category>_<index>`) are positions in THIS array. Reading the real list is
 * the only way the two stay in step — a second hand-maintained copy would
 * drift the first time a word was added.
 */
// Line icons for the category tiles. The emoji in `icon` stay in the data for
// other readers of this list; the tiles draw these.
const CATEGORY_ICONS = { learning: BookOpen, feelings: Smile, everyday: House, actions: Footprints };

export const wordCategories = [
  {
    id: 'learning',
    nameEn: 'Learning',
    nameAr: 'التعلم',
    icon: '📖',
    color: '#10b981',
    words: [
      {
        arabic: 'تَعَلُّم',
        english: 'Learn',
        emoji: '🎓',
        simplePronunciation: 'ta-al-lum',
        image: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=400&h=300&fit=crop'
      },
      {
        arabic: 'كِتَاب',
        english: 'Book',
        emoji: '📖',
        simplePronunciation: 'ki-tab',
        image: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&h=300&fit=crop'
      },
      {
        arabic: 'قَلَم',
        english: 'Pen',
        emoji: '🖊️',
        simplePronunciation: 'qa-lam',
        image: 'https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=400&h=300&fit=crop'
      },
      {
        arabic: 'قِرَاءَة',
        english: 'Reading',
        emoji: '📚',
        simplePronunciation: 'qi-ra-a',
        image: 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=400&h=300&fit=crop'
      }
    ]
  },
  {
    id: 'feelings',
    nameEn: 'Feelings',
    nameAr: 'المشاعر',
    icon: '😊',
    color: '#f59e0b',
    words: [
      {
        arabic: 'سَعِيد',
        english: 'Happy',
        emoji: '😊',
        simplePronunciation: 'sa-eed',
        image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=300&fit=crop'
      },
      {
        arabic: 'حُبّ',
        english: 'Love',
        emoji: '❤️',
        simplePronunciation: 'hubb',
        image: 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=400&h=300&fit=crop'
      },
      {
        arabic: 'صَدِيق',
        english: 'Friend',
        emoji: '🤝',
        simplePronunciation: 'sa-deeq',
        image: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?w=400&h=300&fit=crop'
      },
      {
        arabic: 'مُسَاعَدَة',
        english: 'Help',
        emoji: '🙌',
        simplePronunciation: 'mu-sa-a-da',
        image: 'https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?w=400&h=300&fit=crop'
      }
    ]
  },
  {
    id: 'everyday',
    nameEn: 'Everyday',
    nameAr: 'كلمات يومية',
    icon: '🏠',
    color: '#ec4899',
    words: [
      {
        arabic: 'طَعَام',
        english: 'Food',
        emoji: '🍲',
        simplePronunciation: 'ta-am',
        image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400&h=300&fit=crop'
      },
      {
        arabic: 'مَاء',
        english: 'Water',
        emoji: '💧',
        simplePronunciation: 'maa',
        image: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=300&fit=crop'
      },
      {
        arabic: 'بَيْت',
        english: 'Home',
        emoji: '🏠',
        simplePronunciation: 'bayt',
        image: 'https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=400&h=300&fit=crop'
      },
      {
        arabic: 'عَائِلَة',
        english: 'Family',
        emoji: '👨‍👩‍👧',
        simplePronunciation: 'aa-ee-la',
        image: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?w=400&h=300&fit=crop'
      }
    ]
  },
  {
    id: 'actions',
    nameEn: 'Actions',
    nameAr: 'الأفعال',
    icon: '🎯',
    color: '#8b5cf6',
    words: [
      {
        arabic: 'لَعِب',
        english: 'Play',
        emoji: '⚽',
        simplePronunciation: 'la-ib',
        image: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=400&h=300&fit=crop'
      },
      {
        arabic: 'نَوْم',
        english: 'Sleep',
        emoji: '😴',
        simplePronunciation: 'nawm',
        image: 'https://images.unsplash.com/photo-1511988617509-a57c8a288659?w=400&h=300&fit=crop'
      },
      {
        arabic: 'أَكْل',
        english: 'Eat',
        emoji: '🍽️',
        simplePronunciation: 'akl',
        image: 'https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?w=400&h=300&fit=crop'
      },
      {
        arabic: 'مَشْي',
        english: 'Walk',
        emoji: '🚶',
        simplePronunciation: 'mash-ee',
        image: 'https://images.unsplash.com/photo-1601758003122-53c40e686a19?w=400&h=300&fit=crop'
      }
    ]
  }
];


const TOTAL_WORDS = wordCategories.reduce((sum, cat) => sum + cat.words.length, 0);

const ArabicWordsLearning = ({ t, language, fontSize, highContrast, reducedMotion, speak, onNavigate }) => {
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [learnedWords, setLearnedWords] = useState([]);
  // The popup's message is kept after it closes so the heading does not
  // change during the exit animation.
  const [celebration, setCelebration] = useState({ show: false, message: '' });
  const [userEmail, setUserEmail] = useState(null);

  // Voice Over for announcements in the interface language. Arabic words are
  // said by speakArabic (an Arabic voice): this hook picks an English voice in
  // the English interface, which cannot read Arabic script.
  const voiceOver = useVoiceOver(language, { autoPlayEnabled: true });
  const ar = language === 'ar';

  /** Say an Arabic word on its own (only if automatic read-aloud is on). */
  const autoSayArabic = (text) => {
    if (voiceOver.isEnabled && voiceOver.settings?.autoPlay !== false) speakArabic(text);
  };

  // Load user and restore previously learned words so progress persists
  useEffect(() => {
    try {
      const session = JSON.parse(localStorage.getItem('stellar_session') || '{}');
      if (session.email) {
        setUserEmail(session.email);
        const learned = getLearnedItems(session.email, 'words');
        setLearnedWords(learned);
        // Award the badge for progress made before it was checked here, so a
        // learner already past the mark is not kept out of Sentences.
        checkAchievements(session.email, 'module_progress', {
          moduleId: 'words',
          learnedCount: learned.length,
          totalCount: TOTAL_WORDS,
          passPercent: PASS_PERCENT
        });
      }
    } catch (error) {
      console.error('Error loading user:', error);
    }
  }, []);

  const isWordLearned = (list, categoryId, index) => list.includes(`${categoryId}_${index}`);
  const categoryDone = (list, category) =>
    category.words.every((_, index) => isWordLearned(list, category.id, index));

  // Mark word as learned
  const markWordAsLearned = (categoryId, wordIndex) => {
    const wordKey = `${categoryId}_${wordIndex}`;
    if (learnedWords.includes(wordKey)) return;

    const newLearned = [...learnedWords, wordKey];
    setLearnedWords(newLearned);
    const category = wordCategories.find((c) => c.id === categoryId);
    const finishedCategory = category ? categoryDone(newLearned, category) : false;
    const finishedAll = newLearned.length === TOTAL_WORDS;

    // Track for the Progress Dashboard
    recordModuleItemLearned(userEmail, 'words', wordKey, TOTAL_WORDS);

    if (userEmail) {
      awardPoints(userEmail, 'WORD_LEARNED');

      // Awards `words_complete`, which opens the Sentences module on the
      // learning path (moduleUnlockUtils.js).
      checkAchievements(userEmail, 'module_progress', {
        moduleId: 'words',
        learnedCount: newLearned.length,
        totalCount: TOTAL_WORDS,
        passPercent: PASS_PERCENT
      });

      if (finishedAll) {
        awardPoints(userEmail, 'MODULE_COMPLETED');
      }
    }

    // A soft chime per word; the popup is for finishing a whole category
    // (the end of a set), and says which one.
    if (finishedAll) {
      setCelebration({ show: true, message: ar ? 'تعلّمت الكلمات كلها' : 'You learned every word' });
    } else if (finishedCategory) {
      setCelebration({
        show: true,
        message: ar
          ? `أنهيت فئة ${category.nameAr}`
          : `You finished ${category.nameEn}: ${category.words.length} words`
      });
    } else {
      playCorrectSound();
    }

    const word = category?.words[wordIndex];
    voiceOver.speak(
      learnedPhrase({
        language,
        kind: 'word',
        name: ar ? word?.arabic : word?.english,
        points: POINT_VALUES.WORD_LEARNED
      }),
      true
    );

    if (finishedAll) {
      setTimeout(() => {
        voiceOver.speak(
          moduleCompletePhrase({ language, moduleName: ar ? 'الكلمات' : 'words lesson' }),
          true
        );
      }, 1500);
    }
  };

  const handleCategorySelect = (category) => {
    playClickSound();
    setSelectedCategory(category);
    // Open on the first word not yet learned, so coming back continues.
    const firstOpen = category.words.findIndex((_, index) => !isWordLearned(learnedWords, category.id, index));
    const start = firstOpen >= 0 ? firstOpen : 0;
    setCurrentWordIndex(start);
    setTimeout(() => autoSayArabic(category.words[start].arabic), 500);
  };

  /** The next category that still has words to learn (after this one). */
  const nextOpenCategory = () => {
    if (!selectedCategory) return null;
    const from = wordCategories.findIndex((c) => c.id === selectedCategory.id);
    for (let step = 1; step < wordCategories.length; step += 1) {
      const candidate = wordCategories[(from + step) % wordCategories.length];
      if (!categoryDone(learnedWords, candidate)) return candidate;
    }
    return null;
  };

  const goToWord = (index) => {
    if (!selectedCategory) return;
    playClickSound();
    setCurrentWordIndex(index);
    setTimeout(() => autoSayArabic(selectedCategory.words[index].arabic), 300);
  };

  const handleNextWord = () => {
    if (selectedCategory && currentWordIndex < selectedCategory.words.length - 1) {
      goToWord(currentWordIndex + 1);
    }
  };

  const handlePreviousWord = () => {
    if (currentWordIndex > 0) goToWord(currentWordIndex - 1);
  };

  // Hear the current word. Bound to the whole card AND to an explicit speaker
  // button: the button is the affordance; the card stays clickable because a
  // large target is easier for a child to hit.
  const speakCurrentWord = (withMeaning = false) => {
    if (!selectedCategory) return;
    const word = selectedCategory.words[currentWordIndex];
    playClickSound();
    if (!withMeaning) {
      speakArabic(word.arabic);
      return;
    }
    // The word in Arabic, then what it means in the learner's language.
    speakArabic(word.arabic, {
      onEnd: () => {
        if (ar) speakIn('ar', `وتعني ${word.english}`, { queue: true, rate: 0.9 });
        else speakIn('en', `which means ${word.english}`, { queue: true, rate: 0.95 });
      }
    });
  };

  const handleWordClick = () => speakCurrentWord(false);

  // Hear a single word straight from the category grid, before committing to
  // working through it.
  const handlePreviewWord = (event, category, index) => {
    event.stopPropagation();
    playClickSound();
    speakArabic(category.words[index].arabic);
  };

  const pathNote = (
    <LessonPathNote
      moduleId="words"
      learnedCount={learnedWords.length}
      totalCount={TOTAL_WORDS}
      language={language}
      userEmail={userEmail}
      onNavigate={onNavigate}
    />
  );

  const renderCategorySelection = () => (
    <div className="words-categories">
      <h2 className="categories-title">
        {ar ? 'اختر فئة' : 'Choose a category'}
      </h2>
      <div className="categories-grid">
        {wordCategories.map((category) => {
          const Icon = CATEGORY_ICONS[category.id] || BookOpen;
          const learnedInCategory = category.words.filter((_, index) =>
            isWordLearned(learnedWords, category.id, index)).length;
          const done = learnedInCategory === category.words.length;
          return (
            <motion.div
              key={category.id}
              className={`category-card ${done ? 'is-done' : ''}`}
              style={{ '--cat': category.color }}
              onClick={() => handleCategorySelect(category)}
              whileTap={{ scale: 0.98 }}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              {/* The keyboard way in: a real button; its click bubbles to the card. */}
              <button type="button" className="category-open">
                <span className="category-icon" aria-hidden="true">
                  <Icon size={22} strokeWidth={1.75} />
                </span>
                <span className="category-text">
                  <span className="category-name">
                    {ar ? category.nameAr : category.nameEn}
                  </span>
                  <span className="category-count">
                    {ar
                      ? `${category.words.length} كلمات`
                      : `${category.words.length} words`}
                    {learnedInCategory > 0 && (
                      <span className="category-learned">
                        <StarMark size={12} />
                        {done
                          ? (ar ? 'أكملتها' : 'All learned')
                          : (ar ? `${learnedInCategory} تعلّمتها` : `${learnedInCategory} learned`)}
                      </span>
                    )}
                  </span>
                </span>
                <ChevronRight size={18} strokeWidth={1.75} className="category-chevron icon-directional" aria-hidden="true" />
              </button>

              {/* Hear any word in the category without opening it first. */}
              <div className="category-preview-row">
                {category.words.map((word, index) => (
                  <button
                    key={word.arabic}
                    type="button"
                    className="category-preview-btn"
                    onClick={(e) => handlePreviewWord(e, category, index)}
                    title={`${word.arabic} — ${word.simplePronunciation}`}
                    aria-label={ar
                      ? `استمع إلى ${word.arabic}`
                      : `Listen to ${word.arabic}, ${word.english}`}
                  >
                    <Volume2 size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span className="category-preview-label mz-arabic-display" lang="ar">{word.arabic}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );

  const renderWordLearning = () => {
    const currentWord = selectedCategory.words[currentWordIndex];
    const isLearned = isWordLearned(learnedWords, selectedCategory.id, currentWordIndex);
    const isLastWord = currentWordIndex === selectedCategory.words.length - 1;
    const categoryLearnedCount = selectedCategory.words.filter((_, index) =>
      isWordLearned(learnedWords, selectedCategory.id, index)).length;
    const allDoneHere = categoryLearnedCount === selectedCategory.words.length;
    const nextCategory = isLastWord ? nextOpenCategory() : null;
    const Icon = CATEGORY_ICONS[selectedCategory.id] || BookOpen;

    return (
      <div className="word-learning ds-friendly" style={{ '--cat': selectedCategory.color }}>
        <div className="learning-navigation">
          <button
            type="button"
            className="back-to-categories-btn"
            onClick={() => { playClickSound(); setSelectedCategory(null); }}
          >
            <ChevronLeft size={18} strokeWidth={1.75} className="icon-directional" aria-hidden="true" />
            {ar ? 'الفئات' : 'Categories'}
          </button>
          <div className="category-badge">
            <span className="category-icon category-icon--small" aria-hidden="true">
              <Icon size={16} strokeWidth={1.75} />
            </span>
            {ar ? selectedCategory.nameAr : selectedCategory.nameEn}
          </div>
        </div>

        {/* Where the learner is in this category: a step per word. Learned
            words carry the star (earned progress); the current one is ringed.
            Each step is a button, so any word is one tap away. */}
        <div
          className="word-progress-stars"
          role="group"
          aria-label={ar
            ? `الكلمة ${currentWordIndex + 1} من ${selectedCategory.words.length}`
            : `Word ${currentWordIndex + 1} of ${selectedCategory.words.length}`}
        >
          {selectedCategory.words.map((word, index) => {
            const learned = isWordLearned(learnedWords, selectedCategory.id, index);
            return (
              <button
                type="button"
                key={word.arabic}
                className={`progress-star ${index === currentWordIndex ? 'active' : ''} ${learned ? 'learned' : ''}`}
                onClick={() => goToWord(index)}
                aria-current={index === currentWordIndex ? 'step' : undefined}
                aria-label={`${ar ? 'الكلمة' : 'Word'} ${index + 1}${learned ? (ar ? '، تعلّمتها' : ', learned') : ''}`}
              >
                <span className="progress-star-dot" aria-hidden="true">
                  {learned ? <StarMark size={14} /> : index + 1}
                </span>
              </button>
            );
          })}
        </div>

        <motion.div
          key={currentWordIndex}
          className="word-card ds-card"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          onClick={handleWordClick}
          title={ar ? 'انقر لسماع الكلمة' : 'Click to hear the word'}
        >
          <div className="word-image-container">
            <LessonPicture
              src={currentWord.image}
              alt={currentWord.english}
              emoji={currentWord.emoji}
              caption={currentWord.arabic}
            />
            {isLearned && (
              <div className="learned-badge">
                <Check size={16} strokeWidth={2} aria-hidden="true" />
                {ar ? 'تعلّمتها' : 'Learned'}
              </div>
            )}
          </div>

          <div className="word-content ds-content">
            {/* Large Arabic Word */}
            <div className="arabic-word-large mz-arabic-display" lang="ar">
              {currentWord.arabic}
            </div>

            {/* Translation */}
            <div className="translation-large">
              {currentWord.english}
            </div>

            {/* Simple Pronunciation */}
            <div className="pronunciation-simple">
              {currentWord.simplePronunciation}
            </div>

            {/* Two listen buttons: "say the word" is for copying the sound,
                "with meaning" for understanding it. */}
            <div className="word-listen-row">
              <button
                type="button"
                className="word-listen-btn"
                onClick={(e) => { e.stopPropagation(); speakCurrentWord(false); }}
                aria-label={ar
                  ? `استمع إلى كلمة ${currentWord.arabic}`
                  : `Listen to the word ${currentWord.arabic}, ${currentWord.english}`}
              >
                <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
                {ar ? 'استمع' : 'Listen'}
              </button>
              <button
                type="button"
                className="word-listen-btn word-listen-btn--secondary"
                onClick={(e) => { e.stopPropagation(); speakCurrentWord(true); }}
                aria-label={ar
                  ? 'استمع إلى الكلمة ومعناها'
                  : 'Listen to the word and its meaning'}
              >
                <Languages size={18} strokeWidth={1.75} aria-hidden="true" />
                {ar ? 'مع المعنى' : 'With meaning'}
              </button>
            </div>
          </div>
        </motion.div>

        {/* The learner says when a word is learned — one big, explicit button,
            the same way the alphabet, colours and sentences modules work. */}
        <div className="word-learned-row">
          {isLearned ? (
            <div className="word-learned-done" role="status">
              <Check size={18} strokeWidth={1.75} aria-hidden="true" />
              {ar ? 'تعلّمت هذه الكلمة' : 'You learned this word'}
            </div>
          ) : (
            <motion.button
              type="button"
              className="word-learned-btn"
              onClick={() => markWordAsLearned(selectedCategory.id, currentWordIndex)}
              whileTap={{ scale: 0.97 }}
            >
              <Check size={18} strokeWidth={1.75} aria-hidden="true" />
              {ar ? 'تعلّمتها' : 'I learned it'}
              <span className="word-learned-points">
                <StarMark size={14} />
                <bdi dir="ltr">+{POINT_VALUES.WORD_LEARNED}</bdi>
              </span>
            </motion.button>
          )}
        </div>

        {/* Previous / next, mirrored in Arabic. On the last word, "next" leads
            to the next category that still has words to learn. */}
        <div className="word-navigation-large">
          <button
            type="button"
            className="nav-btn-large nav-prev"
            onClick={handlePreviousWord}
            disabled={currentWordIndex === 0}
          >
            <ChevronLeft size={20} strokeWidth={1.75} className="nav-icon icon-directional" aria-hidden="true" />
            <span className="nav-text">{ar ? 'السابق' : 'Previous'}</span>
          </button>

          {isLastWord ? (
            <button
              type="button"
              className={`nav-btn-large nav-next ${isLearned ? 'is-primary' : ''}`}
              onClick={() => {
                if (nextCategory) {
                  handleCategorySelect(nextCategory);
                } else {
                  playClickSound();
                  setSelectedCategory(null);
                }
              }}
            >
              <span className="nav-text">
                {nextCategory
                  ? (ar ? `التالي: ${nextCategory.nameAr}` : `Next: ${nextCategory.nameEn}`)
                  : (ar ? 'كل الفئات' : 'All categories')}
              </span>
              <ChevronRight size={20} strokeWidth={1.75} className="nav-icon icon-directional" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className={`nav-btn-large nav-next ${isLearned ? 'is-primary' : ''}`}
              onClick={handleNextWord}
            >
              <span className="nav-text">{ar ? 'التالي' : 'Next'}</span>
              <ChevronRight size={20} strokeWidth={1.75} className="nav-icon icon-directional" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* How far through this category */}
        <div className="encouragement-message">
          <StarMark size={16} className="encouragement-star" />
          {allDoneHere
            ? (ar ? 'أكملت هذه الفئة' : 'You finished this category')
            : (ar
                ? `${categoryLearnedCount} من ${selectedCategory.words.length} كلمات تعلّمتها في هذه الفئة`
                : `${categoryLearnedCount} of ${selectedCategory.words.length} words learned in this category`)}
        </div>

        <div className="words-path words-path--bottom">{pathNote}</div>
      </div>
    );
  };

  return (
    <div className={`arabic-words-learning ${selectedCategory ? 'is-word' : 'is-categories'}`}>
      <div className="words-header">
        <h1 className="words-title">
          {ar ? 'الكلمات العربية' : 'Arabic words'}
        </h1>
        <p className="words-subtitle">
          {ar
            ? 'كلمات أساسية مع صورها وطريقة نطقها'
            : 'Everyday words with a picture and how to say them'}
        </p>
        {/* On the category screen the "what's next" note sits under the
            title; on a word page it moves below the lesson so the word comes
            first. */}
        {!selectedCategory && <div className="words-path">{pathNote}</div>}
      </div>

      <AnimatePresence mode="wait">
        {!selectedCategory ? renderCategorySelection() : renderWordLearning()}
      </AnimatePresence>

      {/* One celebration per finished category. Portals itself to <body>. */}
      <CelebrationPopup
        show={celebration.show}
        message={celebration.message || undefined}
        language={language}
        userEmail={userEmail}
        onClose={() => setCelebration((current) => ({ ...current, show: false }))}
      />
    </div>
  );
};

export default ArabicWordsLearning;
