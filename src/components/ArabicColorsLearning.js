import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from "framer-motion";
import './ArabicColorsLearning.css';
import { useVoiceOver } from '../hooks/useVoiceOver';
import { recordModuleItemLearned, getLearnedItems } from '../utils/progressUtils';
import { awardPoints, POINT_VALUES } from '../utils/pointsUtils';
import { checkAchievements } from '../utils/achievementsSystem';
import { PASS_PERCENT } from '../utils/moduleUnlockUtils';
import { learnedPhrase, moduleCompletePhrase } from '../utils/speechPhrasing';
import { playClickSound, playCorrectSound } from '../utils/soundEffects';
import { speakArabic } from './lessonSpeech';
import CelebrationPopup from './CelebrationPopup';
import LessonPathNote from './LessonPathNote';
import StarMark from './StarMark';
import { Check, X, Volume2, ChevronRight } from 'lucide-react';

/**
 * The colours this module teaches. Exported for the same reason as
 * arabicAlphabet: the ids progressUtils records are the `english` values here.
 *
 * Each colour comes with three everyday things of that colour, drawn as
 * emoji. These replaced remote photos, five of which showed the wrong colour
 * (a mixed fruit basket for red, a garden trowel for green, a pink sunset for
 * black, a wooden world map for grey, a white clock for gold) — exactly the
 * confusion a colour lesson must not create. Emoji also never fail to load.
 * Gold used to share yellow's hex, so the two swatches were identical.
 */
export const arabicColors = [
  {
    arabic: 'أحمر', english: 'Red', pronunciation: 'ahmar', hex: '#E53935',
    objects: ['تفاحة', 'وردة', 'فراولة'], objectsEnglish: ['apple', 'rose', 'strawberry'], emoji: ['🍎', '🌹', '🍓']
  },
  {
    arabic: 'أزرق', english: 'Blue', pronunciation: 'azraq', hex: '#1E63D6',
    objects: ['بحر', 'حوت', 'فراشة'], objectsEnglish: ['sea', 'whale', 'butterfly'], emoji: ['🌊', '🐳', '🦋']
  },
  {
    arabic: 'أخضر', english: 'Green', pronunciation: 'akhdar', hex: '#2E9E44',
    objects: ['شجرة', 'عشب', 'خضار'], objectsEnglish: ['tree', 'grass', 'vegetables'], emoji: ['🌳', '🌿', '🥦']
  },
  {
    arabic: 'أصفر', english: 'Yellow', pronunciation: 'asfar', hex: '#FBD000',
    objects: ['شمس', 'ليمون', 'موز'], objectsEnglish: ['sun', 'lemon', 'banana'], emoji: ['☀️', '🍋', '🍌']
  },
  {
    arabic: 'بنفسجي', english: 'Purple', pronunciation: 'banafsaji', hex: '#7B2FA8',
    objects: ['عنب', 'باذنجان', 'دائرة'], objectsEnglish: ['grapes', 'aubergine', 'circle'], emoji: ['🍇', '🍆', '🟣']
  },
  {
    arabic: 'وردي', english: 'Pink', pronunciation: 'wardi', hex: '#F06AAE',
    objects: ['زهرة', 'شريطة', 'فلامنغو'], objectsEnglish: ['blossom', 'ribbon', 'flamingo'], emoji: ['🌸', '🎀', '🦩']
  },
  {
    arabic: 'برتقالي', english: 'Orange', pronunciation: 'burtuqali', hex: '#F57C00',
    objects: ['برتقال', 'جزر', 'قرع'], objectsEnglish: ['orange', 'carrot', 'pumpkin'], emoji: ['🍊', '🥕', '🎃']
  },
  {
    arabic: 'بني', english: 'Brown', pronunciation: 'bunni', hex: '#7B4A26',
    objects: ['دب', 'شوكولاتة', 'بطاطا'], objectsEnglish: ['bear', 'chocolate', 'potato'], emoji: ['🐻', '🍫', '🥔']
  },
  {
    arabic: 'أبيض', english: 'White', pronunciation: 'abyad', hex: '#FFFFFF',
    objects: ['سحاب', 'حليب', 'خروف'], objectsEnglish: ['cloud', 'milk', 'sheep'], emoji: ['☁️', '🥛', '🐑']
  },
  {
    arabic: 'أسود', english: 'Black', pronunciation: 'aswad', hex: '#111111',
    objects: ['قبعة', 'دائرة', 'قلب'], objectsEnglish: ['hat', 'circle', 'heart'], emoji: ['🎩', '⚫', '🖤']
  },
  {
    arabic: 'رمادي', english: 'Gray', pronunciation: 'ramadi', hex: '#8A8A8A',
    objects: ['فيل', 'فأر', 'ذئب'], objectsEnglish: ['elephant', 'mouse', 'wolf'], emoji: ['🐘', '🐭', '🐺']
  },
  {
    arabic: 'ذهبي', english: 'Gold', pronunciation: 'dhahabi', hex: '#C9A227',
    objects: ['تاج', 'كأس', 'ميدالية'], objectsEnglish: ['crown', 'trophy', 'medal'], emoji: ['👑', '🏆', '🥇']
  }
];

/** English colour names in the interface language's spelling. */
const displayEnglish = (color) => (color.english === 'Gray' ? 'Grey' : color.english);

const ArabicColorsLearning = ({ t, language, fontSize, highContrast, reducedMotion, speak, onNavigate }) => {
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [completedColors, setCompletedColors] = useState([]);
  const [userEmail, setUserEmail] = useState(null);
  const lastCardRef = useRef(null);
  const dialogRef = useRef(null);

  // Voice Over hook for accessibility
  const voiceOver = useVoiceOver(language, { autoPlayEnabled: true });
  // The hook returns a new object every render; the dialog's key handler
  // reads it through a ref so it is not re-bound (and focus not re-moved) on
  // every render.
  const voiceOverRef = useRef(voiceOver);
  voiceOverRef.current = voiceOver;

  const ar = language === 'ar';
  const selectedColor = selectedIndex === null ? null : arabicColors[selectedIndex];

  // Load user and restore previously completed colors so progress persists
  useEffect(() => {
    try {
      const session = JSON.parse(localStorage.getItem('stellar_session') || '{}');
      if (session.email) {
        setUserEmail(session.email);
        const learned = getLearnedItems(session.email, 'colors');
        setCompletedColors(learned);
        // Award the badge for progress made before it was checked here, so a
        // learner already past the mark is not kept out of Words.
        checkAchievements(session.email, 'module_progress', {
          moduleId: 'colors',
          learnedCount: learned.length,
          totalCount: arabicColors.length,
          passPercent: PASS_PERCENT
        });
      }
    } catch (error) {
      console.error('Error loading user:', error);
    }
  }, []);

  // Opening a colour only shows it. Nothing is scored until the learner
  // presses "I learned it" — tapping a swatch is not learning it.
  const openColor = (index, cardEl) => {
    playClickSound();
    if (cardEl) lastCardRef.current = cardEl;
    setSelectedIndex(index);
    const color = arabicColors[index];
    voiceOver.speak(
      ar ? `لون ${color.arabic}` : `Color ${displayEnglish(color)}, ${color.pronunciation}`,
      true
    );
  };

  const closeDetail = useCallback(() => {
    setSelectedIndex(null);
    voiceOverRef.current.stop();
    // Back to the card the learner opened, so keyboard users keep their place.
    setTimeout(() => lastCardRef.current?.focus(), 0);
  }, []);

  // Focus moves into the page when it opens (and when Next colour swaps it).
  const isOpen = selectedIndex !== null;
  useEffect(() => {
    if (selectedIndex === null) return undefined;
    const focusTimer = setTimeout(() => {
      dialogRef.current?.querySelector('.complete-color-btn, .next-color-btn, .close-fullscreen-btn')?.focus();
    }, 50);
    return () => clearTimeout(focusTimer);
  }, [selectedIndex]);

  // Escape closes it.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDetail();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, closeDetail]);

  const handleCompleteColor = (color) => {
    if (!color || completedColors.includes(color.english)) return;

    const newCompleted = [...completedColors, color.english];
    setCompletedColors(newCompleted);
    const finishedAll = newCompleted.length === arabicColors.length;

    // Track for the Progress Dashboard
    recordModuleItemLearned(userEmail, 'colors', color.english, arabicColors.length);

    if (userEmail) {
      awardPoints(userEmail, 'COLOR_LEARNED');

      // Awards `colors_complete` once coverage passes the mark, which is what
      // unlocks the Words module on the learning path (moduleUnlockUtils.js).
      checkAchievements(userEmail, 'module_progress', {
        moduleId: 'colors',
        learnedCount: newCompleted.length,
        totalCount: arabicColors.length,
        passPercent: PASS_PERCENT
      });

      if (finishedAll) {
        awardPoints(userEmail, 'MODULE_COMPLETED');
      }
    }

    // A soft chime per colour; the popup waits for the whole set.
    if (finishedAll) {
      setSelectedIndex(null);
      setShowCelebration(true);
    } else {
      playCorrectSound();
    }

    voiceOver.speak(
      learnedPhrase({
        language,
        kind: 'color',
        name: ar ? color.arabic : displayEnglish(color),
        points: POINT_VALUES.COLOR_LEARNED
      }),
      true
    );

    if (finishedAll) {
      setTimeout(() => {
        voiceOver.speak(
          moduleCompletePhrase({ language, moduleName: ar ? 'الألوان' : 'colors lesson' }),
          true
        );
      }, 1500);
    }

    // Focus follows the next step.
    setTimeout(() => dialogRef.current?.querySelector('.next-color-btn')?.focus(), 50);
  };

  /** The next colour to look at: the next one not yet learned, else the next. */
  const nextIndexFrom = (index) => {
    for (let step = 1; step <= arabicColors.length; step += 1) {
      const candidate = (index + step) % arabicColors.length;
      if (!completedColors.includes(arabicColors[candidate].english)) return candidate;
    }
    return (index + 1) % arabicColors.length;
  };

  const learnedCount = completedColors.length;
  const isLearned = selectedColor ? completedColors.includes(selectedColor.english) : false;

  const dialog = (
    <AnimatePresence>
      {selectedColor && (
        <motion.div
          className="colors-dialog-root color-fullscreen-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={closeDetail}
        >
          <motion.div
            ref={dialogRef}
            className="fullscreen-color-info"
            role="dialog"
            aria-modal="true"
            aria-labelledby="color-dialog-name"
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="close-fullscreen-btn"
              aria-label={ar ? 'إغلاق' : 'Close'}
              onClick={(e) => { e.stopPropagation(); closeDetail(); }}
            >
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>

            {/* The swatch is the lesson, so it keeps its real colour. */}
            <div className="fullscreen-swatch" style={{ backgroundColor: selectedColor.hex }}>
              <span className="fullscreen-swatch-chip" aria-hidden="true">{selectedColor.emoji[0]}</span>
            </div>

            {/* The exercise-book page for this colour. */}
            <div className="fullscreen-text">
              <div id="color-dialog-name" className="fullscreen-arabic-name mz-arabic-display" lang="ar">
                {selectedColor.arabic}
              </div>
              <div className="fullscreen-english-name">
                <bdi>{displayEnglish(selectedColor)}</bdi>
                <span className="fullscreen-sep" aria-hidden="true">·</span>
                <bdi className="fullscreen-pronunciation">{selectedColor.pronunciation}</bdi>
              </div>

              <button
                type="button"
                className="color-listen-btn"
                onClick={() => { playClickSound(); speakArabic(selectedColor.arabic); }}
                aria-label={ar ? `استمع إلى ${selectedColor.arabic}` : `Listen to ${selectedColor.arabic}, ${displayEnglish(selectedColor)}`}
              >
                <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
                {ar ? 'استمع' : 'Listen'}
              </button>

              {/* Three things of this colour — tap one to hear its name. */}
              <div className="color-things">
                <div className="color-things-title">
                  {ar ? `أشياء لونها ${selectedColor.arabic}` : `Things that are ${displayEnglish(selectedColor).toLowerCase()}`}
                </div>
                <div className="color-things-row">
                  {selectedColor.objects.map((object, i) => (
                    <button
                      type="button"
                      key={object}
                      className="color-thing"
                      onClick={() => { playClickSound(); speakArabic(`${object} ${selectedColor.arabic}`); }}
                      aria-label={ar ? `استمع إلى ${object}` : `Listen to ${object}, ${selectedColor.objectsEnglish[i]}`}
                    >
                      <span className="color-thing-emoji" aria-hidden="true">{selectedColor.emoji[i]}</span>
                      <span className="color-thing-arabic mz-arabic-display" lang="ar">{object}</span>
                      <span className="color-thing-english">{selectedColor.objectsEnglish[i]}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Learning it is the learner's call; once learned, "Next color"
                  becomes the one primary action. */}
              <div className="color-actions">
                {!isLearned ? (
                  <motion.button
                    type="button"
                    className="complete-color-btn"
                    onClick={() => handleCompleteColor(selectedColor)}
                    whileTap={{ scale: 0.97 }}
                  >
                    <Check size={18} strokeWidth={1.75} aria-hidden="true" />
                    {ar ? 'تعلّمت هذا اللون' : 'I learned it'}
                    <span className="complete-points-badge">
                      <StarMark size={14} />
                      <bdi dir="ltr">+{POINT_VALUES.COLOR_LEARNED}</bdi>
                    </span>
                  </motion.button>
                ) : (
                  <div className="completed-color-badge">
                    <Check size={18} strokeWidth={1.75} aria-hidden="true" />
                    {ar ? 'تعلّمته' : 'Learned'}
                  </div>
                )}
                <button
                  type="button"
                  className={`next-color-btn ${isLearned ? 'is-primary' : ''}`}
                  onClick={() => openColor(nextIndexFrom(selectedIndex))}
                >
                  {ar ? 'اللون التالي' : 'Next color'}
                  <ChevronRight size={18} strokeWidth={1.75} className="colors-dir-icon" aria-hidden="true" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="arabic-colors-learning">
      <div className="colors-header">
        <div>
          <h1 className="colors-main-title">
            {ar ? 'الألوان بالعربية' : 'Colors in Arabic'}
          </h1>
          <p className="colors-subtitle">
            {ar
              ? 'اختر لوناً لترى اسمه وتسمعه'
              : 'Choose a color to see and hear its name'}
          </p>
        </div>
        <div className="colors-learned-summary">
          <StarMark size={16} className="colors-star" />
          <span className="colors-learned-count">{learnedCount}/{arabicColors.length}</span>
          <span className="colors-learned-label">{ar ? 'ألوان تعلّمتها' : 'colors learned'}</span>
        </div>
      </div>

      <div className="colors-path">
        <LessonPathNote
          moduleId="colors"
          learnedCount={learnedCount}
          totalCount={arabicColors.length}
          language={language}
          userEmail={userEmail}
          onNavigate={onNavigate}
        />
      </div>

      {/* Colors Grid */}
      <div className="modern-colors-grid">
        {arabicColors.map((color, index) => {
          const learned = completedColors.includes(color.english);
          return (
            <motion.button
              type="button"
              key={color.english}
              className={`modern-color-card ${learned ? 'is-learned' : ''}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: Math.min(index, 8) * 0.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={(event) => openColor(index, event.currentTarget)}
              aria-label={`${color.arabic}, ${displayEnglish(color)}${learned ? (ar ? '، تعلّمته' : ', learned') : ''}`}
            >
              <span className="color-image-container" style={{ backgroundColor: color.hex }}>
                <span className="color-object-chip" aria-hidden="true">{color.emoji[0]}</span>
              </span>

              <span className="modern-color-bottom">
                <span className="modern-color-arabic mz-arabic-display" lang="ar">{color.arabic}</span>
                <span className="modern-color-english">{displayEnglish(color)}</span>
                {learned && (
                  <span className="modern-color-learned" aria-hidden="true">
                    <Check size={16} strokeWidth={2} />
                  </span>
                )}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* The page opens over everything, so it is portalled to <body>: no
          ancestor transform or stacking context can crop it or tuck it under
          the points bar. */}
      {typeof document !== 'undefined' ? createPortal(dialog, document.body) : null}

      {/* One celebration, for the whole set of twelve. */}
      <CelebrationPopup
        show={showCelebration}
        language={language}
        userEmail={userEmail}
        message={ar ? 'تعلّمت الألوان الاثني عشر كلها' : 'You learned all 12 colors'}
        onClose={() => setShowCelebration(false)}
      />
    </div>
  );
};

export default ArabicColorsLearning;
