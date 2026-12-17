import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useVoiceOver } from '../hooks/useVoiceOver';
import { recordModuleItemLearned, getLearnedItems } from '../utils/progressUtils';
import { awardPoints, POINT_VALUES } from '../utils/pointsUtils';
import { checkAchievements } from '../utils/achievementsSystem';
import { PASS_PERCENT } from '../utils/moduleUnlockUtils';
import { learnedPhrase, moduleCompletePhrase } from '../utils/speechPhrasing';
import { playClickSound, playCorrectSound } from '../utils/soundEffects';
import { speakArabic } from './lessonSpeech';
import CelebrationPopup from './CelebrationPopup';
import LessonPicture from './LessonPicture';
import StarMark from './StarMark';
import { Hand, House, Smile, Footprints, MessageSquareText, Volume2, Check, ChevronLeft, ChevronRight, PlayCircle, Image as ImageIcon } from 'lucide-react';
import './ArabicSentencesLearning.css';

/**
 * The sentences this module teaches. At module scope and exported for the same
 * reason as WORD_CATEGORIES in ArabicWordsLearning: the Quiz Centre’s unit test
 * resolves `<category>_<index>` ids against this array.
 */
// Line icons for the category tiles. The emoji in `icon` stay in the data;
// the tiles draw these.
const CATEGORY_ICONS = { greetings: Hand, daily: House, feelings: Smile, actions: Footprints };

export const sentenceCategories = [
  {
    id: 'greetings',
    nameEn: 'Greetings',
    nameAr: 'التحيات',
    icon: '👋',
    color: '#10b981',
    sentences: [
      {
        arabic: 'السَّلامُ عَلَيْكُم',
        english: 'Peace be upon you',
        pronunciation: 'as-salamu alaykum',
        image: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=400&h=300&fit=crop',
        video: 'https://www.youtube.com/embed/VDKK2-V_-ro?rel=0',
        videoDescription: {
          en: 'Learn the traditional Islamic greeting and its proper usage in daily conversations',
          ar: 'تعلم التحية الإسلامية التقليدية واستخدامها الصحيح في المحادثات اليومية'
        },
        words: [
          { arabic: 'السَّلامُ', english: 'peace', pronunciation: 'as-salamu' },
          { arabic: 'عَلَيْكُم', english: 'upon you', pronunciation: 'alaykum' }
        ]
      },
      {
        arabic: 'صَباحُ الخَيْر',
        english: 'Good morning',
        pronunciation: 'sabah al-khayr',
        image: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?w=400&h=300&fit=crop',
        video: 'https://www.youtube.com/embed/frUuoUIddf8?rel=0',
        videoDescription: {
          en: 'Master morning greetings in Arabic and learn when to use them in different contexts',
          ar: 'أتقن تحيات الصباح باللغة العربية وتعلم متى تستخدمها في سياقات مختلفة'
        },
        words: [
          { arabic: 'صَباحُ', english: 'morning', pronunciation: 'sabah' },
          { arabic: 'الخَيْر', english: 'the good', pronunciation: 'al-khayr' }
        ]
      },
      {
        arabic: 'كَيْفَ حالُكَ؟',
        english: 'How are you?',
        pronunciation: 'kayfa haluk',
        image: 'https://images.unsplash.com/photo-1556484687-30636164638b?w=400&h=300&fit=crop',
        video: 'https://www.youtube.com/embed/KpcO9C4FVTo?rel=0',
        videoDescription: {
          en: 'Practice asking about someone\'s wellbeing and understand the cultural context',
          ar: 'تدرب على السؤال عن حال شخص ما وفهم السياق الثقافي'
        },
        words: [
          { arabic: 'كَيْفَ', english: 'how', pronunciation: 'kayfa' },
          { arabic: 'حالُكَ', english: 'your condition', pronunciation: 'haluk' }
        ]
      },
      {
        arabic: 'أَنا بِخَيْر',
        english: "I'm fine",
        pronunciation: 'ana bi-khayr',
        image: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400&h=300&fit=crop',
        video: 'https://www.youtube.com/embed/KpcO9C4FVTo?rel=0',
        videoDescription: {
          en: 'Learn different ways to respond positively about your wellbeing in Arabic',
          ar: 'تعلم طرق مختلفة للرد بشكل إيجابي عن حالك باللغة العربية'
        },
        words: [
          { arabic: 'أَنا', english: 'I', pronunciation: 'ana' },
          { arabic: 'بِخَيْر', english: 'fine/well', pronunciation: 'bi-khayr' }
        ]
      }
    ]
  },
  {
    id: 'daily',
    nameEn: 'Daily Life',
    nameAr: 'الحياة اليومية',
    icon: '🏠',
    color: '#f59e0b',
    sentences: [
      {
        arabic: 'أُحِبُّ الطَّعام',
        english: 'I love food',
        pronunciation: 'uhibbu at-ta\'am',
        image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400&h=300&fit=crop',
        video: 'https://www.youtube.com/embed/238NKD8QTsI?rel=0',
        videoDescription: {
          en: 'Express your love for food and learn food-related vocabulary',
          ar: 'عبّر عن حبك للطعام وتعلم المفردات المتعلقة بالطعام'
        },
        words: [
          { arabic: 'أُحِبُّ', english: 'I love', pronunciation: 'uhibbu' },
          { arabic: 'الطَّعام', english: 'food', pronunciation: 'at-ta\'am' }
        ]
      },
      {
        arabic: 'أُريدُ ماء',
        english: 'I want water',
        pronunciation: 'uridu maa',
        image: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=300&fit=crop',
        words: [
          { arabic: 'أُريدُ', english: 'I want', pronunciation: 'uridu' },
          { arabic: 'ماء', english: 'water', pronunciation: 'maa' }
        ]
      },
      {
        arabic: 'البَيْتُ جَميل',
        english: 'The house is beautiful',
        pronunciation: 'al-baytu jameel',
        image: 'https://images.unsplash.com/photo-1582407947304-fd86f028f716?w=400&h=300&fit=crop',
        words: [
          { arabic: 'البَيْتُ', english: 'the house', pronunciation: 'al-baytu' },
          { arabic: 'جَميل', english: 'beautiful', pronunciation: 'jameel' }
        ]
      },
      {
        arabic: 'عائِلَتي كَبيرة',
        english: 'My family is big',
        pronunciation: 'aa\'ilati kabeera',
        image: 'https://images.unsplash.com/photo-1609220136736-443140cffec6?w=400&h=300&fit=crop',
        words: [
          { arabic: 'عائِلَتي', english: 'my family', pronunciation: 'aa\'ilati' },
          { arabic: 'كَبيرة', english: 'big', pronunciation: 'kabeera' }
        ]
      }
    ]
  },
  {
    id: 'feelings',
    nameEn: 'Feelings',
    nameAr: 'المشاعر',
    icon: '😊',
    color: '#ec4899',
    sentences: [
      {
        arabic: 'أَنا سَعيد',
        english: 'I am happy',
        pronunciation: 'ana sa\'eed',
        image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=300&fit=crop',
        words: [
          { arabic: 'أَنا', english: 'I', pronunciation: 'ana' },
          { arabic: 'سَعيد', english: 'happy', pronunciation: 'sa\'eed' }
        ]
      },
      {
        arabic: 'أُحِبُّكَ كَثيراً',
        english: 'I love you very much',
        pronunciation: 'uhibbuka katheeran',
        image: 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=400&h=300&fit=crop',
        words: [
          { arabic: 'أُحِبُّكَ', english: 'I love you', pronunciation: 'uhibbuka' },
          { arabic: 'كَثيراً', english: 'very much', pronunciation: 'katheeran' }
        ]
      },
      {
        arabic: 'صَديقي لَطيف',
        english: 'My friend is kind',
        pronunciation: 'sadeeqi lateef',
        image: 'https://images.unsplash.com/photo-1511895426328-dc8714191300?w=400&h=300&fit=crop',
        words: [
          { arabic: 'صَديقي', english: 'my friend', pronunciation: 'sadeeqi' },
          { arabic: 'لَطيف', english: 'kind', pronunciation: 'lateef' }
        ]
      },
      {
        arabic: 'شُكْراً جَزيلاً',
        english: 'Thank you very much',
        pronunciation: 'shukran jazeelan',
        image: 'https://images.unsplash.com/photo-1469571486292-0ba58a3f068b?w=400&h=300&fit=crop',
        words: [
          { arabic: 'شُكْراً', english: 'thank you', pronunciation: 'shukran' },
          { arabic: 'جَزيلاً', english: 'very much', pronunciation: 'jazeelan' }
        ]
      }
    ]
  },
  {
    id: 'actions',
    nameEn: 'Actions',
    nameAr: 'الأفعال',
    icon: '🎯',
    color: '#8b5cf6',
    sentences: [
      {
        arabic: 'أَذْهَبُ إلى المَدْرَسة',
        english: 'I go to school',
        pronunciation: 'adh-habu ila al-madrasa',
        image: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=400&h=300&fit=crop',
        words: [
          { arabic: 'أَذْهَبُ', english: 'I go', pronunciation: 'adh-habu' },
          { arabic: 'إلى', english: 'to', pronunciation: 'ila' },
          { arabic: 'المَدْرَسة', english: 'the school', pronunciation: 'al-madrasa' }
        ]
      },
      {
        arabic: 'أَلْعَبُ مَعَ أَصْدِقائي',
        english: 'I play with my friends',
        pronunciation: 'al\'abu ma\'a asdiqaa\'i',
        image: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=400&h=300&fit=crop',
        words: [
          { arabic: 'أَلْعَبُ', english: 'I play', pronunciation: 'al\'abu' },
          { arabic: 'مَعَ', english: 'with', pronunciation: 'ma\'a' },
          { arabic: 'أَصْدِقائي', english: 'my friends', pronunciation: 'asdiqaa\'i' }
        ]
      },
      {
        arabic: 'أَقْرَأُ كِتاباً',
        english: 'I read a book',
        pronunciation: 'aqra\'u kitaban',
        image: 'https://images.unsplash.com/photo-1516979187457-637abb4f9353?w=400&h=300&fit=crop',
        words: [
          { arabic: 'أَقْرَأُ', english: 'I read', pronunciation: 'aqra\'u' },
          { arabic: 'كِتاباً', english: 'a book', pronunciation: 'kitaban' }
        ]
      },
      {
        arabic: 'أَكْتُبُ الدَّرْس',
        english: 'I write the lesson',
        pronunciation: 'aktubu ad-dars',
        image: 'https://images.unsplash.com/photo-1488190211105-8b0e65b80b4e?w=400&h=300&fit=crop',
        words: [
          { arabic: 'أَكْتُبُ', english: 'I write', pronunciation: 'aktubu' },
          { arabic: 'الدَّرْس', english: 'the lesson', pronunciation: 'ad-dars' }
        ]
      }
    ]
  }
];


const TOTAL_SENTENCES = sentenceCategories.reduce((sum, cat) => sum + cat.sentences.length, 0);

/** A picture for each sentence, shown while (or instead of) the photo. */
const SENTENCE_EMOJI = {
  greetings: ['👋', '🌅', '💬', '😊'],
  daily: ['🍲', '💧', '🏡', '👨‍👩‍👧‍👦'],
  feelings: ['😄', '❤️', '🤝', '🙏'],
  actions: ['🏫', '⚽', '📖', '✏️']
};

const ArabicSentencesLearning = ({ t, language, fontSize, highContrast, reducedMotion, speak, onNavigate }) => {
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [currentSentenceIndex, setCurrentSentenceIndex] = useState(0);
  // The picture comes first; the explanation video is there on request. An
  // embedded video at the top of every sentence pushed the sentence itself
  // below the fold and put a busy thumbnail in front of the lesson.
  const [showVideo, setShowVideo] = useState(false);
  const [learnedSentences, setLearnedSentences] = useState([]);
  const [celebration, setCelebration] = useState({ show: false, message: '' });
  const [userEmail, setUserEmail] = useState(null);

  // Announcements in the interface language; Arabic is said by speakArabic.
  const voiceOver = useVoiceOver(language, { autoPlayEnabled: true });
  const ar = language === 'ar';

  const autoSayArabic = (text) => {
    if (voiceOver.isEnabled && voiceOver.settings?.autoPlay !== false) speakArabic(text);
  };

  // Load user and restore previously learned sentences so progress persists
  useEffect(() => {
    try {
      const session = JSON.parse(localStorage.getItem('stellar_session') || '{}');
      if (session.email) {
        setUserEmail(session.email);
        const learned = getLearnedItems(session.email, 'sentences');
        setLearnedSentences(learned);
        checkAchievements(session.email, 'module_progress', {
          moduleId: 'sentences',
          learnedCount: learned.length,
          totalCount: TOTAL_SENTENCES,
          passPercent: PASS_PERCENT
        });
      }
    } catch (error) {
      console.error('Error loading user:', error);
    }
  }, []);

  const isSentenceLearned = (list, categoryId, index) => list.includes(`${categoryId}_${index}`);
  const categoryDone = (list, category) =>
    category.sentences.every((_, index) => isSentenceLearned(list, category.id, index));

  // Mark sentence as learned
  const markSentenceAsLearned = (categoryId, sentenceIndex) => {
    const sentenceKey = `${categoryId}_${sentenceIndex}`;
    if (learnedSentences.includes(sentenceKey)) return;

    const newLearned = [...learnedSentences, sentenceKey];
    setLearnedSentences(newLearned);
    const category = sentenceCategories.find((c) => c.id === categoryId);
    const finishedCategory = category ? categoryDone(newLearned, category) : false;
    const finishedAll = newLearned.length === TOTAL_SENTENCES;

    // Track for the Progress Dashboard
    recordModuleItemLearned(userEmail, 'sentences', sentenceKey, TOTAL_SENTENCES);

    if (userEmail) {
      awardPoints(userEmail, 'SENTENCE_LEARNED');

      // Awards `sentences_complete`, the last badge on the learning path
      // (moduleUnlockUtils.js).
      checkAchievements(userEmail, 'module_progress', {
        moduleId: 'sentences',
        learnedCount: newLearned.length,
        totalCount: TOTAL_SENTENCES,
        passPercent: PASS_PERCENT
      });

      if (finishedAll) {
        awardPoints(userEmail, 'MODULE_COMPLETED');
      }
    }

    // A soft chime per sentence; one popup per finished category.
    if (finishedAll) {
      setCelebration({ show: true, message: ar ? 'تعلّمت الجمل كلها' : 'You learned every sentence' });
    } else if (finishedCategory) {
      setCelebration({
        show: true,
        message: ar
          ? `أنهيت فئة ${category.nameAr}`
          : `You finished ${category.nameEn}: ${category.sentences.length} sentences`
      });
    } else {
      playCorrectSound();
    }

    const sentence = category?.sentences[sentenceIndex];
    voiceOver.speak(
      learnedPhrase({
        language,
        kind: 'sentence',
        name: ar ? sentence?.arabic : sentence?.english,
        points: POINT_VALUES.SENTENCE_LEARNED
      }),
      true
    );

    if (finishedAll) {
      setTimeout(() => {
        voiceOver.speak(
          moduleCompletePhrase({ language, moduleName: ar ? 'الجمل' : 'sentences lesson' }),
          true
        );
      }, 1500);
    }
  };

  const handleCategorySelect = (category) => {
    playClickSound();
    setSelectedCategory(category);
    const firstOpen = category.sentences.findIndex((_, index) => !isSentenceLearned(learnedSentences, category.id, index));
    const start = firstOpen >= 0 ? firstOpen : 0;
    setCurrentSentenceIndex(start);
    setShowVideo(false);
    setTimeout(() => autoSayArabic(category.sentences[start].arabic), 600);
  };

  const nextOpenCategory = () => {
    if (!selectedCategory) return null;
    const from = sentenceCategories.findIndex((c) => c.id === selectedCategory.id);
    for (let step = 1; step < sentenceCategories.length; step += 1) {
      const candidate = sentenceCategories[(from + step) % sentenceCategories.length];
      if (!categoryDone(learnedSentences, candidate)) return candidate;
    }
    return null;
  };

  const goToSentence = (index) => {
    if (!selectedCategory) return;
    playClickSound();
    setCurrentSentenceIndex(index);
    setShowVideo(false);
    setTimeout(() => autoSayArabic(selectedCategory.sentences[index].arabic), 400);
  };

  const handleNextSentence = () => {
    if (selectedCategory && currentSentenceIndex < selectedCategory.sentences.length - 1) {
      goToSentence(currentSentenceIndex + 1);
    }
  };

  const handlePreviousSentence = () => {
    if (currentSentenceIndex > 0) goToSentence(currentSentenceIndex - 1);
  };

  const sayCurrentSentence = () => {
    if (!selectedCategory) return;
    playClickSound();
    speakArabic(selectedCategory.sentences[currentSentenceIndex].arabic, { rate: 0.75 });
  };

  const sayWord = (word) => {
    playClickSound();
    speakArabic(word.arabic, { rate: 0.75 });
  };

  const renderCategorySelection = () => (
    <div className="sentences-categories">
      <h2 className="categories-title">
        {ar ? 'اختر فئة' : 'Choose a category'}
      </h2>
      <div className="categories-grid">
        {sentenceCategories.map((category) => {
          const Icon = CATEGORY_ICONS[category.id] || MessageSquareText;
          const learnedInCategory = category.sentences.filter((_, index) =>
            isSentenceLearned(learnedSentences, category.id, index)).length;
          const done = learnedInCategory === category.sentences.length;
          return (
            <motion.button
              type="button"
              key={category.id}
              className={`category-card ${done ? 'is-done' : ''}`}
              style={{ '--cat': category.color }}
              onClick={() => handleCategorySelect(category)}
              whileTap={{ scale: 0.98 }}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
            >
              <span className="category-icon" aria-hidden="true">
                <Icon size={22} strokeWidth={1.75} />
              </span>
              <span className="category-text">
                <span className="category-name">
                  {ar ? category.nameAr : category.nameEn}
                </span>
                <span className="category-count">
                  {ar ? `${category.sentences.length} جمل` : `${category.sentences.length} sentences`}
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
            </motion.button>
          );
        })}
      </div>
    </div>
  );

  const renderSentenceLearning = () => {
    const currentSentence = selectedCategory.sentences[currentSentenceIndex];
    const isLearned = isSentenceLearned(learnedSentences, selectedCategory.id, currentSentenceIndex);
    const isLast = currentSentenceIndex === selectedCategory.sentences.length - 1;
    const nextCategory = isLast ? nextOpenCategory() : null;
    const learnedHere = selectedCategory.sentences.filter((_, index) =>
      isSentenceLearned(learnedSentences, selectedCategory.id, index)).length;
    const Icon = CATEGORY_ICONS[selectedCategory.id] || MessageSquareText;
    const emoji = SENTENCE_EMOJI[selectedCategory.id]?.[currentSentenceIndex];

    return (
      <div className="sentence-learning" style={{ '--cat': selectedCategory.color }}>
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

        <div
          className="sentence-progress"
          role="group"
          aria-label={ar
            ? `الجملة ${currentSentenceIndex + 1} من ${selectedCategory.sentences.length}`
            : `Sentence ${currentSentenceIndex + 1} of ${selectedCategory.sentences.length}`}
        >
          {selectedCategory.sentences.map((sentence, index) => {
            const learned = isSentenceLearned(learnedSentences, selectedCategory.id, index);
            return (
              <button
                type="button"
                key={sentence.arabic}
                className={`progress-dot ${index === currentSentenceIndex ? 'active' : ''} ${learned ? 'learned' : ''}`}
                onClick={() => goToSentence(index)}
                aria-current={index === currentSentenceIndex ? 'step' : undefined}
                aria-label={`${ar ? 'الجملة' : 'Sentence'} ${index + 1}${learned ? (ar ? '، تعلّمتها' : ', learned') : ''}`}
              >
                <span className="progress-dot-mark" aria-hidden="true">
                  {learned ? <StarMark size={14} /> : index + 1}
                </span>
              </button>
            );
          })}
        </div>

        <motion.div
          key={currentSentenceIndex}
          className="sentence-card"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {/* The picture, or the video when asked for. */}
          <div className="sentence-media">
            {showVideo && currentSentence.video ? (
              <iframe
                key={currentSentence.video}
                className="sentence-video"
                src={currentSentence.video}
                title={ar ? `فيديو: ${currentSentence.arabic}` : `Video: ${currentSentence.english}`}
                frameBorder="0"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              ></iframe>
            ) : (
              <LessonPicture
                src={currentSentence.image}
                alt={currentSentence.english}
                emoji={emoji}
                caption={currentSentence.arabic}
              />
            )}
            {isLearned && (
              <div className="sentence-learned-badge">
                <Check size={16} strokeWidth={2} aria-hidden="true" />
                {ar ? 'تعلّمتها' : 'Learned'}
              </div>
            )}
          </div>

          <div className="sentence-main">
            <button
              type="button"
              className="arabic-sentence mz-arabic-display"
              lang="ar"
              dir="rtl"
              onClick={sayCurrentSentence}
              title={ar ? 'انقر لسماع الجملة' : 'Click to hear the sentence'}
            >
              {currentSentence.arabic}
            </button>

            <div className="sentence-translation">
              {currentSentence.english}
            </div>

            <div className="sentence-pronunciation">
              {currentSentence.pronunciation}
            </div>

            <div className="sentence-tools">
              <button
                type="button"
                className="sentence-listen-btn"
                onClick={sayCurrentSentence}
                aria-label={ar ? `استمع إلى الجملة ${currentSentence.arabic}` : `Listen to the sentence: ${currentSentence.english}`}
              >
                <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
                {ar ? 'استمع' : 'Listen'}
              </button>
              {currentSentence.video && (
                <button
                  type="button"
                  className="toggle-media-btn"
                  aria-pressed={showVideo}
                  onClick={() => { playClickSound(); setShowVideo((value) => !value); }}
                >
                  {showVideo
                    ? <><ImageIcon size={18} strokeWidth={1.75} aria-hidden="true" />{ar ? 'اعرض الصورة' : 'Show the picture'}</>
                    : <><PlayCircle size={18} strokeWidth={1.75} aria-hidden="true" />{ar ? 'شاهد فيديو قصيراً' : 'Watch a short video'}</>}
                </button>
              )}
            </div>
          </div>

          <div className="word-breakdown">
            <h3 className="breakdown-title">
              {ar ? 'كلمة كلمة — انقر لتسمع' : 'Word by word — tap to hear'}
            </h3>
            {/* Words follow the sentence: right to left. */}
            <div className="words-grid" dir="rtl">
              {currentSentence.words.map((word) => (
                <button
                  type="button"
                  key={word.arabic}
                  className="word-item"
                  onClick={() => sayWord(word)}
                  aria-label={ar ? `استمع إلى ${word.arabic}` : `Listen to ${word.arabic}, ${word.english}`}
                >
                  <span className="word-arabic mz-arabic-display" lang="ar">{word.arabic}</span>
                  <span className="word-english" dir="ltr">{word.english}</span>
                  <span className="word-pronunciation" dir="ltr">{word.pronunciation}</span>
                </button>
              ))}
            </div>
          </div>

          {/* I got it — the one primary action */}
          {isLearned ? (
            <div className="got-it-btn learned">
              <Check size={18} strokeWidth={1.75} aria-hidden="true" />
              {ar ? 'فهمت هذه الجملة' : 'You learned this sentence'}
            </div>
          ) : (
            <motion.button
              type="button"
              className="got-it-btn"
              onClick={() => markSentenceAsLearned(selectedCategory.id, currentSentenceIndex)}
              whileTap={{ scale: 0.97 }}
            >
              <Check size={18} strokeWidth={1.75} aria-hidden="true" />
              {ar ? 'فهمتها' : 'I got it'}
              <span className="got-it-points">
                <StarMark size={14} />
                <bdi dir="ltr">+{POINT_VALUES.SENTENCE_LEARNED}</bdi>
              </span>
            </motion.button>
          )}
        </motion.div>

        <div className="sentence-navigation">
          <button
            type="button"
            className="nav-btn-large nav-prev"
            onClick={handlePreviousSentence}
            disabled={currentSentenceIndex === 0}
          >
            <ChevronLeft size={20} strokeWidth={1.75} className="nav-icon icon-directional" aria-hidden="true" />
            <span className="nav-text">{ar ? 'السابق' : 'Previous'}</span>
          </button>

          {isLast ? (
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
              onClick={handleNextSentence}
            >
              <span className="nav-text">{ar ? 'التالي' : 'Next'}</span>
              <ChevronRight size={20} strokeWidth={1.75} className="nav-icon icon-directional" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="sentence-encouragement">
          <StarMark size={16} className="sentence-encouragement-star" />
          {learnedHere === selectedCategory.sentences.length
            ? (ar ? 'أكملت هذه الفئة' : 'You finished this category')
            : (ar
                ? `${learnedHere} من ${selectedCategory.sentences.length} جمل تعلّمتها في هذه الفئة`
                : `${learnedHere} of ${selectedCategory.sentences.length} sentences learned in this category`)}
        </div>
      </div>
    );
  };

  const totalLearned = learnedSentences.length;

  return (
    <div className={`arabic-sentences-learning ${selectedCategory ? 'is-sentence' : 'is-categories'}`}>
      <div className="sentences-header">
        <div className="sentences-header-row">
          <div>
            <h1 className="sentences-title">
              {ar ? 'الجمل العربية' : 'Arabic sentences'}
            </h1>
            <p className="sentences-subtitle">
              {ar
                ? 'جمل قصيرة، كلمة بكلمة'
                : 'Short sentences, built word by word'}
            </p>
          </div>
          {!selectedCategory && (
            <div className="sentences-learned-summary">
              <StarMark size={16} className="sentences-learned-star" />
              <span className="sentences-learned-count">{totalLearned}/{TOTAL_SENTENCES}</span>
              <span className="sentences-learned-label">{ar ? 'جملة تعلّمتها' : 'sentences learned'}</span>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {!selectedCategory ? renderCategorySelection() : renderSentenceLearning()}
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

export default ArabicSentencesLearning;
