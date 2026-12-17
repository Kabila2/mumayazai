import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { playClickSound } from '../utils/soundEffects';
import { awardPoints, POINT_VALUES } from '../utils/pointsUtils';
import { useVoiceOver } from '../hooks/useVoiceOver';
import { transliterate } from '../utils/phonetics';
import { speakIn, stopSpeaking } from './lessonSpeech';
import LessonPicture from './LessonPicture';
import CelebrationPopup from './CelebrationPopup';
import StarMark from './StarMark';
import { ChevronLeft, ChevronRight, Volume2, Square, FileText, PlayCircle, Check } from 'lucide-react';
import './InteractiveStoryReader.css';

const stories = [
  {
    id: 1,
    title: 'القط الصغير',
    titleEn: 'The Little Cat',
    emoji: '🐱',
    content: [
      {
        ar: 'كان ياما كان قط صغير اسمه مش مش',
        en: 'Once upon a time there was a little cat named Mish Mish',
        emoji: '🐱',
        image: 'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=800&q=80'
      },
      {
        ar: 'يحب اللعب في الحديقة كل يوم',
        en: 'He loved to play in the garden every day',
        emoji: '🌷',
        image: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?w=800&q=80'
      },
      {
        ar: 'في يوم من الأيام وجد صديقاً جديداً',
        en: 'One day he found a new friend',
        emoji: '🐶',
        image: 'https://images.unsplash.com/photo-1615789591457-74a63395c990?w=800&q=80'
      },
      {
        ar: 'وعاشوا في سعادة وسرور',
        en: 'And they lived happily ever after',
        emoji: '💛',
        image: 'https://images.unsplash.com/photo-1513360371669-4adf3dd7dff8?w=800&q=80'
      }
    ],
    thumbnail: 'https://images.unsplash.com/photo-1574158622682-e40e69881006?w=400&q=80',
    videoUrl: 'https://www.youtube.com/embed/5BkHMIXLr_U?rel=0'
  },
  {
    id: 2,
    title: 'الشجرة السعيدة',
    titleEn: 'The Happy Tree',
    emoji: '🌳',
    content: [
      {
        ar: 'كانت هناك شجرة جميلة في الغابة',
        en: 'There was a beautiful tree in the forest',
        emoji: '🌳',
        image: 'https://images.unsplash.com/photo-1511497584788-876760111969?w=800&q=80'
      },
      {
        ar: 'تحب مساعدة جميع الحيوانات',
        en: 'She loved helping all the animals',
        emoji: '🐿️',
        image: 'https://images.unsplash.com/photo-1564349683136-77e08dba1ef7?w=800&q=80'
      },
      {
        ar: 'أعطتهم الظل والفاكهة اللذيذة',
        en: 'She gave them shade and delicious fruit',
        emoji: '🍎',
        image: 'https://images.unsplash.com/photo-1570913149827-d2ac84ab3f9a?w=800&q=80'
      },
      {
        ar: 'وأصبحت أسعد شجرة في العالم',
        en: 'And became the happiest tree in the world',
        emoji: '😊',
        image: 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?w=800&q=80'
      }
    ],
    thumbnail: 'https://images.unsplash.com/photo-1511497584788-876760111969?w=400&q=80',
    videoUrl: 'https://www.youtube.com/embed/A4Gc5-fkhfc?rel=0'
  }
];

const TEXT = {
  en: {
    title: 'Stories',
    selectStory: 'Choose a story',
    next: 'Next page',
    prev: 'Previous page',
    finish: 'Finish the story',
    back: 'Back',
    stories: 'Stories',
    readStory: 'Read aloud',
    stopReading: 'Stop',
    textMode: 'Read',
    videoMode: 'Video',
    page: 'Page',
    of: 'of',
    pages: (n) => `${n} pages`,
    read: 'Read',
    readAgain: 'Read it again',
    tapWord: 'Tap a word to hear it',
    finished: (title) => `You finished ${title}`
  },
  ar: {
    title: 'القصص',
    selectStory: 'اختر قصة',
    next: 'الصفحة التالية',
    prev: 'الصفحة السابقة',
    finish: 'أنهيت القصة',
    back: 'رجوع',
    stories: 'القصص',
    readStory: 'اقرأ بصوت عالٍ',
    stopReading: 'إيقاف',
    textMode: 'القراءة',
    videoMode: 'الفيديو',
    page: 'الصفحة',
    of: 'من',
    pages: (n) => `${n} صفحات`,
    read: 'قرأتها',
    readAgain: 'اقرأها مرة أخرى',
    tapWord: 'انقر على كلمة لتسمعها',
    finished: (title) => `أنهيت قصة ${title}`
  }
};

const getSessionEmail = () => {
  try {
    return JSON.parse(localStorage.getItem('stellar_session') || '{}').email || null;
  } catch (error) {
    return null;
  }
};

/** Stories a learner has finished, per learner, so the tick survives leaving. */
const readKey = (email) => `stellar_stories_read_${email}`;
const loadRead = (email) => {
  if (!email) return [];
  try {
    const saved = JSON.parse(localStorage.getItem(readKey(email)));
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
};

const splitWords = (text) => text.split(' ').filter(Boolean);

const InteractiveStoryReader = ({ onClose, language = 'en' }) => {
  const [selectedStory, setSelectedStory] = useState(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [viewMode, setViewMode] = useState('text'); // 'text' or 'video'
  // Which line is being read aloud ('ar' | 'en') and which word is lit.
  const [reading, setReading] = useState({ line: null, index: -1 });
  const userEmail = useRef(getSessionEmail());
  const [readStories, setReadStories] = useState(() => loadRead(userEmail.current));
  const [celebration, setCelebration] = useState({ show: false, message: '' });
  // Every read-aloud run gets a number; a run whose number is no longer
  // current stops at its next word. This is what makes Stop, turning the
  // page and leaving the screen actually stop the reading — before, the
  // queued word callbacks kept running and lit up words on the next page.
  const runRef = useRef(0);

  const voiceOver = useVoiceOver(language, { autoPlayEnabled: false });
  const t = TEXT[language] || TEXT.en;
  const ar = language === 'ar';
  const isReading = reading.line !== null;

  const stopReading = useCallback(() => {
    runRef.current += 1;
    stopSpeaking();
    setReading({ line: null, index: -1 });
  }, []);

  // Stop reading when the page or story changes, and when leaving.
  useEffect(() => { stopReading(); }, [currentPage, selectedStory, viewMode, stopReading]);
  useEffect(() => () => { runRef.current += 1; stopSpeaking(); }, []);

  /**
   * Read the page word by word, lighting each word as it is said: the Arabic
   * line first, in an Arabic voice, then — in the English interface — the
   * English line, so the learner hears the story and what it means.
   */
  const readStoryAloud = () => {
    if (!selectedStory) return;
    playClickSound();
    const run = runRef.current + 1;
    runRef.current = run;
    const content = selectedStory.content[currentPage];
    const lines = [{ line: 'ar', words: splitWords(content.ar) }];
    if (!ar) lines.push({ line: 'en', words: splitWords(content.en) });

    let lineIndex = 0;
    let wordIndex = 0;

    const step = () => {
      if (runRef.current !== run) return;
      const current = lines[lineIndex];
      if (!current) {
        setReading({ line: null, index: -1 });
        return;
      }
      if (wordIndex >= current.words.length) {
        lineIndex += 1;
        wordIndex = 0;
        setTimeout(step, 350);
        return;
      }
      setReading({ line: current.line, index: wordIndex });
      const word = current.words[wordIndex];
      wordIndex += 1;
      const utterance = speakIn(current.line, word, {
        rate: current.line === 'ar' ? 0.75 : 0.85,
        queue: true,
        onEnd: () => setTimeout(step, 180)
      });
      // No speech in this browser: still walk the highlight through the
      // words, at a reading pace.
      if (!utterance) setTimeout(step, 650);
    };

    stopSpeaking();
    step();
  };

  const sayWord = (word) => {
    stopReading();
    speakIn('ar', word, { rate: 0.75 });
  };

  const openStory = (story) => {
    playClickSound();
    setSelectedStory(story);
    setCurrentPage(0);
    setViewMode('text');
    voiceOver.speak(ar ? `قصة ${story.title}` : `Story: ${story.titleEn}`, true);
  };

  const backToList = () => {
    playClickSound();
    stopReading();
    setSelectedStory(null);
    setCurrentPage(0);
    setViewMode('text');
  };

  const goToPage = useCallback((page) => {
    if (!selectedStory) return;
    const next = Math.max(0, Math.min(selectedStory.content.length - 1, page));
    if (next === currentPage) return;
    playClickSound();
    setCurrentPage(next);
  }, [selectedStory, currentPage]);

  // Arrow keys turn the page, following the reading direction of the
  // interface (in Arabic the next page is to the left).
  useEffect(() => {
    if (!selectedStory || viewMode !== 'text') return undefined;
    const onKey = (event) => {
      const target = event.target;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); goToPage(ar ? currentPage - 1 : currentPage + 1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); goToPage(ar ? currentPage + 1 : currentPage - 1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedStory, viewMode, currentPage, ar, goToPage]);

  const handleFinish = () => {
    if (!selectedStory) return;
    stopReading();
    const title = ar ? selectedStory.title : selectedStory.titleEn;
    if (!readStories.includes(selectedStory.id)) {
      const next = [...readStories, selectedStory.id];
      setReadStories(next);
      if (userEmail.current) {
        try {
          localStorage.setItem(readKey(userEmail.current), JSON.stringify(next));
        } catch (error) {
          // Storage unavailable.
        }
        awardPoints(userEmail.current, 'LESSON_COMPLETED');
      }
    }
    // Finishing a story is the end of a set: the one celebration.
    setCelebration({ show: true, message: t.finished(title) });
    setSelectedStory(null);
    setCurrentPage(0);
    setViewMode('text');
  };

  const celebrationPopup = (
    <CelebrationPopup
      show={celebration.show}
      message={celebration.message || undefined}
      language={language}
      userEmail={userEmail.current}
      onClose={() => setCelebration((current) => ({ ...current, show: false }))}
    />
  );

  if (!selectedStory) {
    return (
      <motion.div
        className="story-reader-container"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <div className="story-reader-page">
          <div className="story-reader-header">
            <div className="header-left">
              <button type="button" className="back-button" onClick={onClose}>
                <ChevronLeft size={18} strokeWidth={1.75} className="story-dir-icon" aria-hidden="true" />
                {t.back}
              </button>
              <h2>{t.title}</h2>
            </div>
            {readStories.length > 0 && (
              <div className="story-read-summary">
                <StarMark size={16} className="story-star" />
                <span>
                  {ar
                    ? <>قرأت <bdi>{readStories.length}</bdi> من <bdi>{stories.length}</bdi></>
                    : <><bdi>{readStories.length}</bdi> of <bdi>{stories.length}</bdi> read</>}
                </span>
              </div>
            )}
          </div>
          <div className="story-list">
            <h3>{t.selectStory}</h3>
            <div className="story-cards-grid">
              {stories.map((story) => {
                const done = readStories.includes(story.id);
                return (
                  <motion.button
                    type="button"
                    key={story.id}
                    className={`story-card ${done ? 'is-read' : ''}`}
                    onClick={() => openStory(story)}
                    whileTap={{ scale: 0.98 }}
                  >
                    <span className="story-thumbnail">
                      <LessonPicture src={story.thumbnail} alt="" emoji={story.emoji} loading="lazy" />
                    </span>
                    <span className="story-card-text">
                      <span className="story-card-title-ar mz-arabic-display" lang="ar">{story.title}</span>
                      {!ar && <span className="story-card-title">{story.titleEn}</span>}
                      <span className="story-card-meta">
                        {t.pages(story.content.length)}
                        {done && (
                          <span className="story-card-read">
                            <StarMark size={12} />
                            {t.read}
                          </span>
                        )}
                      </span>
                    </span>
                    <ChevronRight size={18} strokeWidth={1.75} className="story-card-chevron story-dir-icon" aria-hidden="true" />
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
        {celebrationPopup}
      </motion.div>
    );
  }

  const currentContent = selectedStory.content[currentPage];
  const pageCount = selectedStory.content.length;
  const isLastPage = currentPage === pageCount - 1;

  // Arabic words carry their phonetic spelling underneath (see
  // src/utils/phonetics.js) and are buttons: tap one to hear it. Each word is
  // its own stacked unit so the read-along highlight lands on the right one.
  const renderArabicLine = (text) => (
    <div className="story-text ar" dir="rtl" lang="ar">
      {splitWords(text).map((word, index) => {
        const lit = reading.line === 'ar' && reading.index === index;
        return (
          <button
            type="button"
            key={`${word}-${index}`}
            className={`story-word ${lit ? 'highlighted-word' : ''}`}
            onClick={() => sayWord(word)}
            aria-label={ar ? `استمع إلى ${word}` : `Listen to ${word}`}
          >
            <span className="story-word-text mz-arabic-display">{word}</span>
            <span className="story-word-phonetic" dir="ltr">{transliterate(word)}</span>
          </button>
        );
      })}
    </div>
  );

  const renderEnglishLine = (text) => (
    <p className="story-text en" dir="ltr" lang="en">
      {splitWords(text).map((word, index) => (
        <React.Fragment key={`${word}-${index}`}>
          <span className={reading.line === 'en' && reading.index === index ? 'highlighted-word' : undefined}>{word}</span>
          {' '}
        </React.Fragment>
      ))}
    </p>
  );

  return (
    <motion.div
      className="story-reader-container"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="story-reader-page reading">
        <div className="story-reader-header">
          <div className="header-left">
            <button type="button" className="back-button" onClick={backToList}>
              <ChevronLeft size={18} strokeWidth={1.75} className="story-dir-icon" aria-hidden="true" />
              {t.stories}
            </button>
            <h2>
              <span className="story-title-ar mz-arabic-display" lang="ar">{selectedStory.title}</span>
              {!ar && <span className="story-title-en">{selectedStory.titleEn}</span>}
            </h2>
          </div>
          {selectedStory.videoUrl && (
            <div className="mode-toggle" role="group" aria-label={ar ? 'طريقة العرض' : 'How to view the story'}>
              <button
                type="button"
                aria-pressed={viewMode === 'text'}
                className={`mode-btn ${viewMode === 'text' ? 'active' : ''}`}
                onClick={() => { playClickSound(); setViewMode('text'); }}
              >
                <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
                {t.textMode}
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'video'}
                className={`mode-btn ${viewMode === 'video' ? 'active' : ''}`}
                onClick={() => { playClickSound(); setViewMode('video'); }}
              >
                <PlayCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                {t.videoMode}
              </button>
            </div>
          )}
        </div>

        <div className="story-content">
          {viewMode === 'video' && selectedStory.videoUrl ? (
            <div className="video-container">
              <iframe
                src={selectedStory.videoUrl}
                title={ar ? selectedStory.title : selectedStory.titleEn}
                frameBorder="0"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              ></iframe>
            </div>
          ) : (
            <>
              <div className="story-image-container">
                <LessonPicture
                  src={currentContent.image}
                  alt={currentContent.en}
                  emoji={currentContent.emoji}
                />
              </div>

              {/* The page of the book: teal ruled paper. */}
              <div className="story-paper">
                {renderArabicLine(currentContent.ar)}
                {renderEnglishLine(currentContent.en)}
                <div className="read-aloud-controls">
                  {!isReading ? (
                    <button type="button" className="read-btn" onClick={readStoryAloud}>
                      <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
                      {t.readStory}
                    </button>
                  ) : (
                    <button type="button" className="read-btn stop" onClick={stopReading}>
                      <Square size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t.stopReading}
                    </button>
                  )}
                  <span className="story-tap-hint">{t.tapWord}</span>
                </div>
              </div>
            </>
          )}
        </div>

        {viewMode === 'text' && (
          <>
            <div className="story-progress" aria-live="polite">
              <span className="story-progress-dots" aria-hidden="true">
                {selectedStory.content.map((page, index) => (
                  <span key={page.en} className={`story-dot ${index === currentPage ? 'is-current' : ''} ${index < currentPage ? 'is-past' : ''}`} />
                ))}
              </span>
              {t.page} <bdi>{currentPage + 1}</bdi> {t.of} <bdi>{pageCount}</bdi>
            </div>
            <div className="story-navigation">
              <button type="button" className="nav-btn" onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 0}>
                <ChevronLeft size={18} strokeWidth={1.75} className="story-dir-icon" aria-hidden="true" />
                {t.prev}
              </button>
              {!isLastPage ? (
                <button type="button" className="nav-btn is-primary" onClick={() => goToPage(currentPage + 1)}>
                  {t.next}
                  <ChevronRight size={18} strokeWidth={1.75} className="story-dir-icon" aria-hidden="true" />
                </button>
              ) : (
                <button type="button" className="nav-btn is-primary finish" onClick={handleFinish}>
                  <Check size={18} strokeWidth={1.75} aria-hidden="true" />
                  {t.finish}
                  {!readStories.includes(selectedStory.id) && (
                    <span className="story-finish-points">
                      <StarMark size={14} />
                      <bdi dir="ltr">+{POINT_VALUES.LESSON_COMPLETED}</bdi>
                    </span>
                  )}
                </button>
              )}
            </div>
          </>
        )}
      </div>
      {celebrationPopup}
    </motion.div>
  );
};

export default InteractiveStoryReader;
