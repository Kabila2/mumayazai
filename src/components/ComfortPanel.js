import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import {
  getComfort,
  setComfort,
  setCalmMode,
  isCalmMode,
  READING_TINTS,
  COMFORT_CHANGED_EVENT
} from '../utils/comfortSettings';
import { playClickSound, playSuccessSound } from '../utils/soundEffects';
import {
  SlidersHorizontal, X, Moon, CloudSun, Volume2, Speech, Waves, PartyPopper,
  Focus, Palette, Type, Ban, AArrowDown, AArrowUp, Sparkles
} from 'lucide-react';
import {
  FONTS,
  getFont,
  getTextSize,
  setFont,
  stepTextSize,
  TEXT_SIZE_MIN,
  TEXT_SIZE_MAX,
  APPEARANCE_CHANGED_EVENT
} from '../utils/appearanceSettings';
import './ComfortPanel.css';

/**
 * The Comfort panel — every "how much stimulation do I want?" switch, one tap
 * from any screen.
 *
 * WHY IT IS IN THE NAV AND NOT BURIED IN SETTINGS
 * A learner who is overwhelmed right now needs the fix right now. Sound,
 * read-aloud, motion, celebrations, a reading tint and focus mode were spread
 * across keys that had no switch anywhere in the UI. They are now one panel,
 * with a single "Calm mode" button at the top for the moment when choosing
 * between six switches is itself too much.
 *
 * Every control is a real button with aria-pressed, Escape closes (and puts
 * focus back on the nav button), and the panel is portalled to <body> so no
 * ancestor can clip it.
 */

/**
 * One on/off row. Defined at module level on purpose: declared inside the
 * panel it was a new component type on every render, so React threw the
 * button away and made a new one each time a setting changed, and keyboard
 * focus fell back to <body> after every Space or Enter.
 */
const Toggle = ({ id, icon, label, hint, value, onChange }) => (
  <button
    type="button"
    className={`comfort-toggle ${value ? 'is-on' : ''}`}
    onClick={() => onChange(!value)}
    aria-pressed={value}
    id={id}
  >
    <span className="comfort-toggle-icon" aria-hidden="true">{icon}</span>
    <span className="comfort-toggle-text">
      <span className="comfort-toggle-label">{label}</span>
      <span className="comfort-toggle-hint">{hint}</span>
    </span>
    <span className="comfort-switch" aria-hidden="true"><i /></span>
  </button>
);

const ComfortPanel = ({ language = 'en', open, onClose, anchorRef }) => {
  const [comfort, setComfortState] = useState(getComfort);
  const [font, setFontState] = useState(getFont);
  const [textSize, setTextSizeState] = useState(getTextSize);
  const panelRef = useRef(null);
  // Closing is reported through a ref so the open/close effect below only
  // runs when `open` changes. With `onClose` in its deps, a parent that
  // passes a fresh arrow function re-ran it on every render and pulled
  // focus back to the first button each time.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const tr = (en, ar) => (language === 'ar' ? ar : en);

  // Stay in step if another screen changes a setting while this is open.
  useEffect(() => {
    const sync = () => setComfortState(getComfort());
    const syncAppearance = () => {
      setFontState(getFont());
      setTextSizeState(getTextSize());
    };
    window.addEventListener(COMFORT_CHANGED_EVENT, sync);
    window.addEventListener(APPEARANCE_CHANGED_EVENT, syncAppearance);
    return () => {
      window.removeEventListener(COMFORT_CHANGED_EVENT, sync);
      window.removeEventListener(APPEARANCE_CHANGED_EVENT, syncAppearance);
    };
  }, []);

  // Escape closes; a click outside closes; focus moves into the panel on
  // open and back to the nav button when it closes from the keyboard or the
  // close button (a click elsewhere leaves focus where the learner clicked).
  useEffect(() => {
    if (!open) return undefined;

    const panel = panelRef.current;
    const anchor = anchorRef?.current;
    let restoreFocus = false;
    const close = (returnFocus) => {
      restoreFocus = returnFocus;
      onCloseRef.current?.();
    };
    const onKey = (event) => {
      if (event.key === 'Escape') close(true);
    };
    const onPointer = (event) => {
      if (panelRef.current?.contains(event.target)) return;
      if (anchorRef?.current?.contains(event.target)) return;
      close(false);
    };

    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    // The panel mounts on this same commit; focus its first control.
    const raf = requestAnimationFrame(() => {
      panelRef.current?.querySelector('button')?.focus();
    });

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      const active = document.activeElement;
      const focusWasInside = !active || active === document.body || panel?.contains(active);
      if (restoreFocus || focusWasInside) anchor?.focus();
    };
  }, [open, anchorRef]);

  const update = (patch) => {
    setComfortState(setComfort(patch));
    // Only sound a click if sounds are (still) on after this change.
    if (getComfort().sounds) playClickSound();
  };

  const toggleCalm = () => {
    const next = !isCalmMode(comfort);
    setComfortState(setCalmMode(next));
    if (!next) playSuccessSound();
  };

  const applyFont = (value) => {
    setFontState(setFont(value));
    if (comfort.sounds) playClickSound();
  };

  // aria-disabled rather than disabled at the ends of the range: a button that
  // becomes truly disabled under the keyboard drops focus to <body>.
  const applyTextSize = (direction) => {
    if ((direction < 0 && textSize <= TEXT_SIZE_MIN) || (direction > 0 && textSize >= TEXT_SIZE_MAX)) return;
    setTextSizeState(stepTextSize(direction));
    if (comfort.sounds) playClickSound();
  };


  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="comfort-panel"
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby="comfort-panel-title"
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <header className="comfort-panel-header">
            <h2 className="comfort-panel-title" id="comfort-panel-title">
              <SlidersHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
              {tr('Comfort', 'الراحة')}
            </h2>
            <button
              type="button"
              className="comfort-panel-close"
              onClick={onClose}
              aria-label={tr('Close comfort panel', 'إغلاق لوحة الراحة')}
            >
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </header>

          <p className="comfort-panel-blurb">
            {tr(
              'Make the app as calm or as lively as you like. Your choices stay saved.',
              'اجعل التطبيق هادئًا أو حيويًا كما تحب. تبقى اختياراتك محفوظة.'
            )}
          </p>

          <button
            type="button"
            className={`comfort-calm-btn ${isCalmMode(comfort) ? 'is-on' : ''}`}
            onClick={toggleCalm}
            aria-pressed={isCalmMode(comfort)}
          >
            <span className="comfort-calm-icon" aria-hidden="true">
              {isCalmMode(comfort)
                ? <Moon size={20} strokeWidth={1.75} />
                : <CloudSun size={20} strokeWidth={1.75} />}
            </span>
            <span>
              <strong>{isCalmMode(comfort) ? tr('Calm mode is on', 'وضع الهدوء مفعّل') : tr('Turn on calm mode', 'تفعيل وضع الهدوء')}</strong>
              <small>{tr('No sounds, less movement, quiet celebrations and focus on the next step', 'بلا أصوات، وحركة أقل، واحتفالات هادئة، وتركيز على الخطوة التالية')}</small>
            </span>
          </button>

          <div className="comfort-toggles">
            <Toggle
              id="comfort-sounds"
              icon={<Volume2 size={18} strokeWidth={1.75} />}
              label={tr('Sound effects', 'المؤثرات الصوتية')}
              hint={tr('Clicks, chimes and cheers', 'نقرات ورنّات وتشجيع')}
              value={comfort.sounds}
              onChange={(v) => update({ sounds: v })}
            />
            <Toggle
              id="comfort-readaloud"
              icon={<Speech size={18} strokeWidth={1.75} />}
              label={tr('Read aloud', 'القراءة بصوت عالٍ')}
              hint={tr('Words, letters and feedback are spoken', 'تُنطق الكلمات والحروف والملاحظات')}
              value={comfort.readAloud}
              onChange={(v) => update({ readAloud: v })}
            />
            <Toggle
              id="comfort-motion"
              icon={<Waves size={18} strokeWidth={1.75} />}
              label={tr('Reduce motion', 'تقليل الحركة')}
              hint={tr('Shorter, stiller animations everywhere', 'حركات أقصر وأهدأ في كل مكان')}
              value={comfort.reducedMotion}
              onChange={(v) => update({ reducedMotion: v })}
            />
            <Toggle
              id="comfort-moving-background"
              icon={<Sparkles size={18} strokeWidth={1.75} />}
              label={tr('Moving background', 'خلفية متحركة')}
              hint={tr('Flowing colors behind the app and in the top bar', 'ألوان متدفقة خلف التطبيق وفي الشريط العلوي')}
              value={comfort.movingBackground}
              onChange={(v) => update({ movingBackground: v })}
            />
            <Toggle
              id="comfort-quiet"
              icon={<PartyPopper size={18} strokeWidth={1.75} />}
              label={tr('Quiet celebrations', 'احتفالات هادئة')}
              hint={tr('Praise without confetti or fanfare', 'تشجيع بلا قصاصات أو ضجيج')}
              value={comfort.quietCelebrations}
              onChange={(v) => update({ quietCelebrations: v })}
            />
            <Toggle
              id="comfort-focus"
              icon={<Focus size={18} strokeWidth={1.75} />}
              label={tr('Focus mode', 'وضع التركيز')}
              hint={tr('Hide the leaderboard and background movement', 'إخفاء لوحة المتصدرين وحركة الخلفية')}
              value={comfort.focusMode}
              onChange={(v) => update({ focusMode: v })}
            />
          </div>

          <section className="comfort-section" aria-labelledby="comfort-tint-title">
            <h3 className="comfort-section-title" id="comfort-tint-title">
              <Palette size={16} strokeWidth={1.75} aria-hidden="true" />
              {tr('Reading tint', 'لون القراءة')}
            </h3>
            <p className="comfort-section-hint">
              {tr('A soft color over the page can make text easier on the eyes', 'لون خفيف فوق الصفحة قد يريح العين عند القراءة')}
            </p>
            <div className="comfort-tints" role="group" aria-label={tr('Reading tint', 'لون القراءة')}>
              {READING_TINTS.map((tint) => (
                <button
                  key={tint.id}
                  type="button"
                  className={`comfort-tint ${comfort.readingTint === tint.id ? 'is-on' : ''} ${tint.id === 'none' ? 'is-none' : ''}`}
                  style={{ '--tint': tint.swatch }}
                  onClick={() => update({ readingTint: tint.id })}
                  aria-pressed={comfort.readingTint === tint.id}
                  title={language === 'ar' ? tint.nameAr : tint.nameEn}
                >
                  <span className="comfort-tint-swatch" aria-hidden="true">{tint.id === 'none' ? <Ban size={16} strokeWidth={1.75} /> : null}</span>
                  <span className="comfort-tint-name">{language === 'ar' ? tint.nameAr : tint.nameEn}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="comfort-section" aria-labelledby="comfort-text-title">
            <h3 className="comfort-section-title" id="comfort-text-title">
              <Type size={16} strokeWidth={1.75} aria-hidden="true" />
              {tr('Text', 'النص')}
            </h3>
            <div className="comfort-size-row">
              <button
                type="button"
                className="comfort-size-btn"
                onClick={() => applyTextSize(-1)}
                aria-disabled={textSize <= TEXT_SIZE_MIN}
                aria-label={tr('Smaller text', 'نص أصغر')}
              >
                <AArrowDown size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
              {/* Announced, so a screen-reader user hears the new size after each step. */}
              <span className="comfort-size-value" role="status" aria-live="polite">
                <bdi dir="ltr">{textSize}%</bdi>
              </span>
              <button
                type="button"
                className="comfort-size-btn comfort-size-btn--big"
                onClick={() => applyTextSize(1)}
                aria-disabled={textSize >= TEXT_SIZE_MAX}
                aria-label={tr('Bigger text', 'نص أكبر')}
              >
                <AArrowUp size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            <div className="comfort-fonts" role="group" aria-label={tr('Font', 'الخط')}>
              {FONTS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`comfort-font ${font === option.value ? 'is-on' : ''}`}
                  onClick={() => applyFont(option.value)}
                  aria-pressed={font === option.value}
                >
                  <span className="font-preview" style={{ fontFamily: option.value }}>Aa أب</span>
                  <span className="comfort-font-name">{language === 'ar' && option.labelAr ? option.labelAr : option.label}</span>
                </button>
              ))}
            </div>
          </section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default ComfortPanel;
