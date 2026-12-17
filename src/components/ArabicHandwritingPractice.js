import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { playClickSound, playCorrectSound } from '../utils/soundEffects';
import { awardPoints, POINT_VALUES } from '../utils/pointsUtils';
import { arabicAlphabet } from './ArabicAlphabetLearning';
import { speakArabic } from './lessonSpeech';
import { pathLength, onGuideShare, judgeTrace, GUIDE_MASK_STROKE } from './handwritingScore';
import CelebrationPopup from './CelebrationPopup';
import StarMark from './StarMark';
import { ChevronLeft, ChevronRight, Check, Eraser, PenLine, Pencil, Timer, Volume2, SlidersHorizontal } from 'lucide-react';
import './ArabicHandwritingPractice.css';

const getSessionEmail = () => {
  try {
    return JSON.parse(localStorage.getItem('stellar_session') || '{}').email || null;
  } catch (error) {
    return null;
  }
};

/** Letters already traced, per learner, so the count survives leaving. */
const tracedKey = (email) => `stellar_handwriting_${email}`;
const loadTraced = (email) => {
  if (!email) return [];
  try {
    const saved = JSON.parse(localStorage.getItem(tracedKey(email)));
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
};

/**
 * The same 28 letters, in the same order, as the alphabet lesson — so the
 * "Practice writing this letter" jump (which passes an index) always lands on
 * the letter the learner was looking at, and the names match.
 */
const LETTERS = arabicAlphabet;

const CANVAS_W = 800;
const CANVAS_H = 600;
const BASELINE = CANVAS_H * 0.66;
const PEN_WIDTH = 12;
const GUIDE_FONT = '300px Amiri, "Noto Naskh Arabic", "Traditional Arabic", serif';

const LEVEL_SETTINGS = {
  beginner: { guideOpacity: 0.3, timePerLetter: null },
  intermediate: { guideOpacity: 0.15, timePerLetter: null },
  advanced: { guideOpacity: 0, timePerLetter: 30 }
};

const PEN_COLOURS = [
  { value: '#6d28d9', en: 'Purple', ar: 'بنفسجي' },
  { value: '#1d4ed8', en: 'Blue', ar: 'أزرق' },
  { value: '#047857', en: 'Green', ar: 'أخضر' },
  { value: '#b91c1c', en: 'Red', ar: 'أحمر' },
  { value: '#c2410c', en: 'Orange', ar: 'برتقالي' },
  { value: '#be185d', en: 'Pink', ar: 'وردي' }
];

const TEXT = {
  en: {
    title: 'Handwriting',
    selectLevel: 'Choose a level',
    levelHint: 'You can change it any time',
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    beginnerDesc: 'Trace letters over a clear guide',
    intermediateDesc: 'Trace over a lighter guide',
    advancedDesc: 'Write each letter from memory, against a timer',
    level: 'Level',
    instructionGuided: 'Trace the faint letter with your finger, pen or mouse',
    instructionFree: 'Write the letter on the line from memory',
    clear: 'Clear',
    previous: 'Previous',
    next: 'Next',
    done: 'I traced it',
    letterProgress: 'Letter',
    of: 'of',
    points: 'points',
    time: 'Time left',
    timeUp: "Time's up for this letter — clear the sheet and try again, or go on",
    brushColor: 'Pen color',
    back: 'Back',
    listen: 'Listen',
    congratulations: 'Letter traced',
    completed: 'Traced',
    tooLittle: 'Trace the whole letter first, then press "I traced it"',
    offGuide: 'Try to keep your line on the faint letter. Clear the sheet and have another go',
    endOfSet: (count) => `You reached the end of the alphabet. ${count} of 28 letters traced`
  },
  ar: {
    title: 'الكتابة',
    selectLevel: 'اختر مستواك',
    levelHint: 'يمكنك تغييره في أي وقت',
    beginner: 'مبتدئ',
    intermediate: 'متوسط',
    advanced: 'متقدم',
    beginnerDesc: 'تتبّع الحروف فوق خط مرشد واضح',
    intermediateDesc: 'تتبّع فوق خط مرشد خفيف',
    advancedDesc: 'اكتب كل حرف من ذاكرتك قبل انتهاء الوقت',
    level: 'المستوى',
    instructionGuided: 'تتبّع الحرف الباهت بإصبعك أو بالقلم أو بالفأرة',
    instructionFree: 'اكتب الحرف على السطر من ذاكرتك',
    clear: 'مسح',
    previous: 'السابق',
    next: 'التالي',
    done: 'تتبّعته',
    letterProgress: 'الحرف',
    of: 'من',
    points: 'نقطة',
    time: 'الوقت المتبقي',
    timeUp: 'انتهى وقت هذا الحرف، امسح الورقة وحاول مرة أخرى أو انتقل إلى التالي',
    brushColor: 'لون القلم',
    back: 'رجوع',
    listen: 'استمع',
    congratulations: 'تتبّعت الحرف',
    completed: 'تم التتبّع',
    tooLittle: 'تتبّع الحرف كله أولاً، ثم اضغط «تتبّعته»',
    offGuide: 'حاول أن يبقى خطك على الحرف الباهت، امسح الورقة وحاول مرة أخرى',
    endOfSet: (count) => `وصلت إلى آخر الحروف، تتبّعت ${count} من 28 حرفاً`
  }
};

const ArabicHandwritingPractice = ({ onClose, language = 'en', initialLetterIndex = null }) => {
  // Arriving from the alphabet lesson with a specific letter skips the level
  // screen: the learner already said what they want to do.
  const hasJump = typeof initialLetterIndex === 'number' && initialLetterIndex >= 0 && initialLetterIndex < LETTERS.length;
  const [level, setLevel] = useState(hasJump ? 'beginner' : null);
  const [currentIndex, setCurrentIndex] = useState(hasJump ? initialLetterIndex : 0);
  const [brushColor, setBrushColor] = useState(PEN_COLOURS[0].value);
  const userEmail = useRef(getSessionEmail());
  const [completedLetters, setCompletedLetters] = useState(() => loadTraced(userEmail.current));
  const [timeLeft, setTimeLeft] = useState(null);
  const [toast, setToast] = useState(false);
  const [feedback, setFeedback] = useState(null); // null | 'too-little' | 'off-guide' | 'time-up'
  const [endOfSet, setEndOfSet] = useState({ show: false, message: '' });

  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const strokeRef = useRef({ points: [], length: 0 });
  const maskRef = useRef(null);
  const toastTimer = useRef(null);

  const t = TEXT[language] || TEXT.en;
  const ar = language === 'ar';
  const selectedLetter = LETTERS[currentIndex];
  const settings = LEVEL_SETTINGS[level] || LEVEL_SETTINGS.beginner;
  const guided = settings.guideOpacity > 0;
  const timed = !!settings.timePerLetter;
  const score = completedLetters.length * POINT_VALUES.LETTER_TRACED;

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  /** Draw the empty sheet for the current letter: rules, then the guide. */
  const drawSheet = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    const styles = getComputedStyle(canvas);
    const ink = styles.getPropertyValue('--lesson-ink').trim() || styles.getPropertyValue('--mz-text').trim() || '#1f2937';
    const rule = styles.getPropertyValue('--lesson-rule-strong').trim() || 'rgba(0,0,0,0.18)';

    context.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // The ruled lines of the exercise book: a solid baseline the letter sits
    // on and a dashed line above it.
    context.save();
    context.strokeStyle = rule;
    context.lineWidth = 2;
    context.setLineDash([]);
    context.beginPath();
    context.moveTo(32, BASELINE);
    context.lineTo(CANVAS_W - 32, BASELINE);
    context.stroke();
    context.lineWidth = 1.5;
    context.setLineDash([10, 10]);
    context.beginPath();
    context.moveTo(32, CANVAS_H * 0.3);
    context.lineTo(CANVAS_W - 32, CANVAS_H * 0.3);
    context.stroke();
    context.restore();

    if (guided) {
      context.save();
      context.font = GUIDE_FONT;
      context.globalAlpha = settings.guideOpacity;
      context.fillStyle = ink;
      context.textAlign = 'center';
      context.textBaseline = 'alphabetic';
      context.fillText(selectedLetter.letter, CANVAS_W / 2, BASELINE);
      context.restore();
    }

    // The scoring mask: the same glyph, drawn thick, off screen.
    try {
      const mask = document.createElement('canvas');
      mask.width = CANVAS_W;
      mask.height = CANVAS_H;
      const m = mask.getContext('2d');
      m.font = GUIDE_FONT;
      m.textAlign = 'center';
      m.textBaseline = 'alphabetic';
      m.fillStyle = '#000';
      m.strokeStyle = '#000';
      m.lineWidth = GUIDE_MASK_STROKE;
      m.lineJoin = 'round';
      m.fillText(selectedLetter.letter, CANVAS_W / 2, BASELINE);
      m.strokeText(selectedLetter.letter, CANVAS_W / 2, BASELINE);
      maskRef.current = m.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
    } catch (error) {
      maskRef.current = null;
    }

    strokeRef.current = { points: [], length: 0 };
  }, [guided, settings.guideOpacity, selectedLetter.letter]);

  // A fresh sheet whenever the letter or level changes. Changing the pen
  // colour does NOT come through here any more — it used to re-run this
  // set-up and wipe the learner's drawing.
  useEffect(() => {
    if (!level) return undefined;
    drawSheet();
    setFeedback(null);
    let cancelled = false;
    // The guide is drawn in Amiri; redraw once the face has loaded (only if
    // the learner has not started drawing yet).
    if (document.fonts && document.fonts.load) {
      document.fonts.load(GUIDE_FONT, selectedLetter.letter)
        .then(() => {
          if (!cancelled && strokeRef.current.points.length === 0) drawSheet();
        })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [level, currentIndex, drawSheet, selectedLetter.letter]);

  // One clock per letter in the timed level.
  useEffect(() => {
    if (!level || !timed) {
      setTimeLeft(null);
      return;
    }
    setTimeLeft(settings.timePerLetter);
  }, [level, timed, currentIndex, settings.timePerLetter]);

  useEffect(() => {
    if (!timed || timeLeft === null) return undefined;
    if (timeLeft === 0) {
      // Time ran out: the letter is not scored. Move on — or, on the last
      // letter, stop the clock instead of looping on it for ever.
      if (currentIndex < LETTERS.length - 1) {
        setCurrentIndex((index) => Math.min(LETTERS.length - 1, index + 1));
      } else {
        setTimeLeft(null);
        setFeedback('time-up');
      }
      return undefined;
    }
    const timer = setTimeout(() => setTimeLeft((value) => (value === null ? null : Math.max(0, value - 1))), 1000);
    return () => clearTimeout(timer);
  }, [timed, timeLeft, currentIndex]);

  const getCoordinates = (event) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * CANVAS_W) / rect.width,
      y: ((event.clientY - rect.top) * CANVAS_H) / rect.height
    };
  };

  // Pointer events cover mouse, finger and stylus in one path, and with
  // `touch-action: none` on the canvas the page does not scroll while a
  // child writes — no preventDefault inside React's passive touch listeners.
  const handlePointerDown = (event) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return;
    try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* not capturable */ }
    drawingRef.current = true;
    const point = getCoordinates(event);
    lastPointRef.current = point;
    strokeRef.current.points.push(point);
    const context = canvas.getContext('2d');
    context.save();
    context.globalAlpha = 1;
    context.fillStyle = brushColor;
    context.beginPath();
    context.arc(point.x, point.y, PEN_WIDTH / 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (feedback && feedback !== 'time-up') setFeedback(null);
  };

  const handlePointerMove = (event) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const point = getCoordinates(event);
    const last = lastPointRef.current || point;
    const context = canvasRef.current.getContext('2d');
    context.save();
    context.globalAlpha = 1;
    context.setLineDash([]);
    context.strokeStyle = brushColor;
    context.lineWidth = PEN_WIDTH;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(last.x, last.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    context.restore();
    strokeRef.current.length += pathLength([last, point]);
    strokeRef.current.points.push(point);
    lastPointRef.current = point;
  };

  const stopDrawing = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const clearCanvas = () => {
    playClickSound();
    drawSheet();
    setFeedback(null);
  };

  const goTo = (index) => {
    playClickSound();
    setCurrentIndex(Math.max(0, Math.min(LETTERS.length - 1, index)));
  };

  const showToast = () => {
    setToast(true);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(false), 1800);
  };

  const handleTraced = () => {
    const { points, length } = strokeRef.current;
    const verdict = judgeTrace({
      inkLength: length,
      onGuide: onGuideShare(points, maskRef.current, CANVAS_W, CANVAS_H),
      guided
    });
    if (verdict !== 'ok') {
      playClickSound();
      setFeedback(verdict);
      return;
    }

    let traced = completedLetters;
    if (!completedLetters.includes(currentIndex)) {
      traced = [...completedLetters, currentIndex];
      setCompletedLetters(traced);
      // Saved per learner and fed into the global points, so tracing counts
      // towards the leaderboard, rewards and today's goal like everything else.
      if (userEmail.current) {
        try {
          localStorage.setItem(tracedKey(userEmail.current), JSON.stringify(traced));
        } catch (error) {
          // Storage unavailable.
        }
        awardPoints(userEmail.current, 'LETTER_TRACED');
      }
      showToast();
    }

    if (currentIndex === LETTERS.length - 1) {
      // The end of the row of letters: the one celebration of the set.
      setEndOfSet({ show: true, message: t.endOfSet(traced.length) });
      setFeedback(null);
      setTimeLeft(null); // the clock stops with the set
      return;
    }
    playCorrectSound();
    setCurrentIndex(currentIndex + 1);
  };

  // Level Selection Screen
  if (!level) {
    const levels = [
      { id: 'beginner', label: t.beginner, desc: t.beginnerDesc, Icon: Pencil, color: '#0f9f6e' },
      { id: 'intermediate', label: t.intermediate, desc: t.intermediateDesc, Icon: PenLine, color: '#d97706' },
      { id: 'advanced', label: t.advanced, desc: t.advancedDesc, Icon: Timer, color: '#dc2626' }
    ];

    return (
      <motion.div
        className="hw-level-screen"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <div className="hw-level-header">
          <h2 className="hw-level-title">{t.selectLevel}</h2>
          <p className="hw-level-subtitle">{t.levelHint}</p>
          {completedLetters.length > 0 && (
            <p className="hw-level-progress">
              <StarMark size={16} className="hw-star" />
              <span>
                {ar
                  ? <>تتبّعت <bdi>{completedLetters.length}</bdi> من 28 حرفاً</>
                  : <><bdi>{completedLetters.length}</bdi> of 28 letters traced</>}
              </span>
            </p>
          )}
        </div>

        <div className="hw-level-grid">
          {levels.map((lvl) => (
            <motion.button
              key={lvl.id}
              type="button"
              className="hw-level-card"
              style={{ '--hw-level-color': lvl.color }}
              onClick={() => {
                playClickSound();
                setLevel(lvl.id);
              }}
              whileTap={{ scale: 0.98 }}
            >
              <span className="hw-level-card-inner">
                <span className="hw-level-emoji" aria-hidden="true">
                  <lvl.Icon size={22} strokeWidth={1.75} />
                </span>
                <span className="hw-level-label">{lvl.label}</span>
                <span className="hw-level-desc">{lvl.desc}</span>
              </span>
            </motion.button>
          ))}
        </div>

        <button type="button" className="hw-level-back" onClick={onClose}>
          <ChevronLeft size={18} strokeWidth={1.75} className="hw-dir-icon" aria-hidden="true" />
          {t.back}
        </button>
      </motion.div>
    );
  }

  const isTraced = completedLetters.includes(currentIndex);
  const levelLabel = t[level];
  const feedbackText = feedback === 'too-little' ? t.tooLittle
    : feedback === 'off-guide' ? t.offGuide
      : feedback === 'time-up' ? t.timeUp
        : null;

  return (
    <motion.div
      className="handwriting-practice-container"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="handwriting-practice-page">
        <div className="handwriting-practice-header">
          <div className="header-left">
            <button type="button" className="back-button" onClick={onClose}>
              <ChevronLeft size={18} strokeWidth={1.75} className="hw-dir-icon" aria-hidden="true" />
              {t.back}
            </button>
            <h2>{t.title}</h2>
          </div>
          <div className="header-stats">
            <button
              type="button"
              className="hw-level-switch"
              onClick={() => { playClickSound(); setLevel(null); }}
              aria-label={`${t.level}: ${levelLabel}`}
            >
              <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
              {levelLabel}
            </button>
            <div className="stat-item stat-item--points">
              <StarMark size={16} className="hw-star" />
              <span className="stat-value">{score}</span>
              <span className="stat-label">{t.points}</span>
            </div>
            {timed && timeLeft !== null && (
              <div className={`stat-item ${timeLeft <= 5 ? 'is-low' : ''}`} role="timer" aria-label={`${t.time}: ${timeLeft}`}>
                <Timer size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="stat-value"><bdi dir="ltr">{timeLeft}s</bdi></span>
              </div>
            )}
          </div>
        </div>

        <div className="handwriting-practice-content">
          <div className="practice-main">
            {/* The letter being written */}
            <div className="letter-display">
              <div className="letter-showcase">
                <div className="letter-large mz-arabic-display" lang="ar">{selectedLetter.letter}</div>
                <div className="letter-names">
                  <div className="letter-name mz-arabic-display" lang="ar">{selectedLetter.name}</div>
                  <div className="letter-sound">{selectedLetter.pronunciation}</div>
                </div>
                <button
                  type="button"
                  className="hw-listen-btn"
                  onClick={() => { playClickSound(); speakArabic(selectedLetter.name); }}
                  aria-label={ar ? `استمع إلى الحرف ${selectedLetter.name}` : `Listen to the letter ${selectedLetter.pronunciation}`}
                >
                  <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span className="hw-listen-label">{t.listen}</span>
                </button>
              </div>
              <div className="progress-indicator">
                {t.letterProgress} <bdi>{currentIndex + 1}</bdi> {t.of} <bdi>{LETTERS.length}</bdi>
                {isTraced && (
                  <span className="hw-traced-badge" title={t.completed}>
                    <Check size={16} strokeWidth={2} aria-hidden="true" />
                    <span className="sr-only">{t.completed}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Instruction */}
            <div className="practice-instruction">
              <PenLine size={18} strokeWidth={1.75} aria-hidden="true" />
              {guided ? t.instructionGuided : t.instructionFree}
            </div>

            {/* The sheet: amber exercise-book paper; rules and guide are drawn
                on the canvas. */}
            <div className="canvas-wrapper">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="drawing-canvas"
                role="img"
                aria-label={ar ? `ورقة لكتابة الحرف ${selectedLetter.name}` : `Sheet for writing the letter ${selectedLetter.pronunciation}`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={stopDrawing}
                onPointerCancel={stopDrawing}
                onLostPointerCapture={stopDrawing}
              />
              {/* A quiet confirmation per letter, on the sheet, not a party */}
              <AnimatePresence>
                {toast && (
                  <motion.div
                    className="hw-celebration"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <StarMark size={20} className="hw-star" />
                    <span className="hw-celebration-text">{t.congratulations}</span>
                    <span className="hw-celebration-points">
                      <bdi dir="ltr">+{POINT_VALUES.LETTER_TRACED}</bdi> {t.points}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Calm, specific feedback when the press did not count */}
            {feedbackText && (
              <div className={`hw-feedback ${feedback === 'time-up' ? 'is-time' : ''}`} role="status">
                {feedbackText}
              </div>
            )}

            {/* Pen colours — tools, so they keep their colours */}
            <div className="color-controls" role="group" aria-label={t.brushColor}>
              <span className="color-controls-label">{t.brushColor}</span>
              {PEN_COLOURS.map((color) => (
                <button
                  type="button"
                  key={color.value}
                  className={`hw-swatch ${brushColor === color.value ? 'is-selected' : ''}`}
                  style={{ '--swatch': color.value }}
                  aria-label={ar ? color.ar : color.en}
                  aria-pressed={brushColor === color.value}
                  onClick={() => {
                    playClickSound();
                    setBrushColor(color.value);
                  }}
                />
              ))}
            </div>

            {/* Controls */}
            <div className="practice-controls">
              <button
                type="button"
                className="control-btn nav-btn"
                onClick={() => goTo(currentIndex - 1)}
                disabled={currentIndex === 0}
              >
                <ChevronLeft size={18} strokeWidth={1.75} className="hw-dir-icon" aria-hidden="true" />
                {t.previous}
              </button>

              <button type="button" className="control-btn clear-btn-main" onClick={clearCanvas}>
                <Eraser size={18} strokeWidth={1.75} aria-hidden="true" />
                {t.clear}
              </button>

              <motion.button
                type="button"
                className="control-btn done-btn"
                onClick={handleTraced}
                whileTap={{ scale: 0.97 }}
              >
                <Check size={18} strokeWidth={1.75} aria-hidden="true" />
                {t.done}
                {!isTraced && (
                  <span className="hw-done-points">
                    <StarMark size={14} />
                    <bdi dir="ltr">+{POINT_VALUES.LETTER_TRACED}</bdi>
                  </span>
                )}
              </motion.button>

              <button
                type="button"
                className="control-btn nav-btn"
                onClick={() => goTo(currentIndex + 1)}
                disabled={currentIndex === LETTERS.length - 1}
              >
                {t.next}
                <ChevronRight size={18} strokeWidth={1.75} className="hw-dir-icon" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <span className="sr-only" role="status">{toast ? `${t.congratulations}, +${POINT_VALUES.LETTER_TRACED} ${t.points}` : ''}</span>
      </div>

      <CelebrationPopup
        show={endOfSet.show}
        message={endOfSet.message || undefined}
        language={language}
        userEmail={userEmail.current}
        onClose={() => setEndOfSet((current) => ({ ...current, show: false }))}
      />
    </motion.div>
  );
};

export default ArabicHandwritingPractice;
