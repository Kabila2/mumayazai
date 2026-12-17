import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Type, ALargeSmall, House, Compass, BookOpen, Target, ChartColumn, SlidersHorizontal, Settings,
  LayoutDashboard
} from 'lucide-react';
import { playClickSound, playSuccessSound } from '../utils/soundEffects';
import { shouldReduceMotion } from '../utils/comfortSettings';
import {
  FONTS,
  getFont,
  getTextSize,
  setFont,
  stepTextSize,
  TEXT_SIZE_MIN,
  TEXT_SIZE_MAX
} from '../utils/appearanceSettings';
import useDialogFocus from './useDialogFocus';
import { markOnboardingComplete, sessionEmail } from '../utils/onboardingState';
import './OnboardingTutorial.css';

/*
 * The first-time tour of the home page (Algorithm 10, success criterion 8).
 *
 * Two appearance steps (reading font, text size) come first for everyone, then
 * a short tour of the home page. The tour is different for learners, teachers
 * and parents, because their home pages are different: a teacher has no
 * lessons, points or "next lesson" button to be shown.
 *
 * Each tour step can point at a part of the page. That part is scrolled into
 * view and lit through a cut-out in the dimmed backdrop (the "spotlight"), and
 * the step card moves to the top or bottom of the screen, whichever leaves the
 * part visible. A step whose part is not on the page is shown without one.
 */

// The two appearance steps every role starts with
const APPEARANCE = {
  en: [
    {
      icon: Type,
      kind: 'font',
      title: 'Choose a reading font',
      description: 'Pick the font that is easiest for you to read. It is used across the whole app, and you can change it later from the Comfort button.'
    },
    {
      icon: ALargeSmall,
      kind: 'size',
      title: 'Text size',
      description: 'Make the text bigger or smaller until it feels comfortable.'
    }
  ],
  ar: [
    {
      icon: Type,
      kind: 'font',
      title: 'اختر خط القراءة',
      description: 'اختر الخط الأسهل عليك في القراءة. سيُستخدم في كل التطبيق، ويمكنك تغييره لاحقاً من زر الراحة.'
    },
    {
      icon: ALargeSmall,
      kind: 'size',
      title: 'حجم النص',
      description: 'كبّر النص أو صغّره حتى يصبح مريحاً لك.'
    }
  ]
};

const COMFORT_STEP = {
  en: {
    icon: SlidersHorizontal,
    title: 'Comfort settings',
    description: 'Too loud, too busy, too much movement? The Comfort button turns sounds, animations and celebrations down, or back on. Calm mode does it all at once.',
    highlight: '.comfort-nav-btn'
  },
  ar: {
    icon: SlidersHorizontal,
    title: 'إعدادات الراحة',
    description: 'صوت عالٍ؟ حركة كثيرة؟ زر الراحة يخفض الأصوات والحركات والاحتفالات، أو يعيدها. ووضع الهدوء يفعل كل ذلك بضغطة واحدة.',
    highlight: '.comfort-nav-btn'
  }
};

const PROFILE_STEP = {
  en: {
    icon: Settings,
    title: 'Settings and profile',
    description: 'Change your name, picture and preferences, or export your data, from your profile.',
    highlight: '.nav-profile-btn'
  },
  ar: {
    icon: Settings,
    title: 'الإعدادات والملف الشخصي',
    description: 'غيّر اسمك وصورتك وتفضيلاتك، أو صدّر بياناتك، من ملفك الشخصي.',
    highlight: '.nav-profile-btn'
  }
};

const TOUR = {
  student: {
    en: [
      {
        icon: House,
        title: 'Home',
        description: 'Every lesson and game starts from the home screen. Pick what you want to learn today.'
      },
      {
        icon: Compass,
        title: 'Navigation',
        description: 'The bar at the top takes you to Learn, Test yourself, Progress, Chat and Voice.',
        highlight: '.platform-nav'
      },
      {
        icon: BookOpen,
        title: 'Lessons',
        description: 'There are lessons for letters, colors, words and sentences. Each one opens after the one before it.',
        highlight: '.learning-sections'
      },
      {
        icon: Target,
        title: 'Your next step',
        description: 'This button always takes you to the next lesson, and the ring shows how today is going. Five things a day is the goal.',
        highlight: '.home-hero-row'
      },
      {
        icon: ChartColumn,
        title: 'Your progress',
        description: 'Your points, streak and test scores are on the Progress page.',
        highlight: '.home-card--progress'
      }
    ],
    ar: [
      {
        icon: House,
        title: 'الصفحة الرئيسية',
        description: 'كل الدروس والألعاب تبدأ من الشاشة الرئيسية. اختر ما تريد تعلّمه اليوم.'
      },
      {
        icon: Compass,
        title: 'التنقل',
        description: 'الشريط في الأعلى يأخذك إلى التعلّم والاختبار والتقدم والمحادثة والصوت.',
        highlight: '.platform-nav'
      },
      {
        icon: BookOpen,
        title: 'الدروس',
        description: 'هناك دروس للحروف والألوان والكلمات والجمل. يُفتح كل درس بعد الذي قبله.',
        highlight: '.learning-sections'
      },
      {
        icon: Target,
        title: 'خطوتك التالية',
        description: 'هذا الزر يأخذك دائماً إلى الدرس التالي، والحلقة تُظهر كيف يسير يومك. خمسة أنشطة في اليوم هي الهدف.',
        highlight: '.home-hero-row'
      },
      {
        icon: ChartColumn,
        title: 'تقدمك',
        description: 'نقاطك وأيامك المتتالية ودرجات اختباراتك في صفحة التقدم.',
        highlight: '.home-card--progress'
      }
    ]
  },
  teacher: {
    en: [
      {
        icon: LayoutDashboard,
        title: 'Your tools',
        description: 'Your dashboard for classes, students and points; messages with families; progress reports to print; and homework to set and review.',
        highlight: '.learning-sections'
      },
      {
        icon: Compass,
        title: 'Navigation',
        description: 'The bar at the top takes you to your dashboard, reports, homework and messages from any page.',
        highlight: '.platform-nav'
      }
    ],
    ar: [
      {
        icon: LayoutDashboard,
        title: 'أدواتك',
        description: 'لوحتك للصفوف والطلاب والنقاط، والرسائل مع الأسر، وتقارير التقدم للطباعة، والواجبات لإسنادها ومراجعتها.',
        highlight: '.learning-sections'
      },
      {
        icon: Compass,
        title: 'التنقل',
        description: 'الشريط في الأعلى يأخذك إلى لوحتك والتقارير والواجبات والرسائل من أي صفحة.',
        highlight: '.platform-nav'
      }
    ]
  },
  parent: {
    en: [
      {
        icon: LayoutDashboard,
        title: 'Your tools',
        description: "Your dashboard to follow your child's learning, messages with their teachers, progress reports to print, and the homework they have been set.",
        highlight: '.learning-sections'
      },
      {
        icon: Compass,
        title: 'Navigation',
        description: 'The bar at the top takes you to your dashboard, reports, homework and messages from any page.',
        highlight: '.platform-nav'
      }
    ],
    ar: [
      {
        icon: LayoutDashboard,
        title: 'أدواتك',
        description: 'لوحتك لمتابعة تعلّم طفلك، والرسائل مع معلميه، وتقارير التقدم للطباعة، والواجبات المُسندة إليه.',
        highlight: '.learning-sections'
      },
      {
        icon: Compass,
        title: 'التنقل',
        description: 'الشريط في الأعلى يأخذك إلى لوحتك والتقارير والواجبات والرسائل من أي صفحة.',
        highlight: '.platform-nav'
      }
    ]
  }
};

const UI = {
  en: {
    skip: 'Skip',
    next: 'Next',
    back: 'Back',
    finish: 'Start learning',
    finishStaff: 'Done',
    stepOf: (n, total) => `Step ${n} of ${total}`,
    smaller: 'Smaller text',
    larger: 'Larger text',
    textSize: 'Text size',
    sample: 'The quick brown fox · أَبْجَد'
  },
  ar: {
    skip: 'تخطي',
    next: 'التالي',
    back: 'السابق',
    finish: 'ابدأ التعلّم',
    finishStaff: 'تم',
    stepOf: (n, total) => `الخطوة ${n} من ${total}`,
    smaller: 'تصغير النص',
    larger: 'تكبير النص',
    textSize: 'حجم النص',
    sample: 'أَبْجَد هَوَّز · Aa'
  }
};

/** The steps for a role and language: appearance, the role's tour, comfort, profile. */
export const buildSteps = (role, language) => {
  const lang = language === 'ar' ? 'ar' : 'en';
  const tour = (TOUR[role] || TOUR.student)[lang];
  return [...APPEARANCE[lang], ...tour, COMFORT_STEP[lang], PROFILE_STEP[lang]];
};

const readRole = () => {
  try {
    const role = localStorage.getItem('stellar_role');
    return role === 'teacher' || role === 'parent' ? role : 'student';
  } catch {
    return 'student';
  }
};

/** Scrolls every scrolled box around the home page back to its top. */
const scrollPageToTop = () => {
  const behavior = shouldReduceMotion() ? 'auto' : 'smooth';
  let node = document.querySelector('.home-section');
  while (node && node !== document.documentElement) {
    if (node.scrollTop > 0) node.scrollTo({ top: 0, behavior });
    node = node.parentElement;
  }
  if (window.scrollY > 0) window.scrollTo({ top: 0, behavior });
};

/** Space kept between the spotlight ring and the part it lights. */
const SPOT_PAD = 6;

const OnboardingTutorial = ({ language = 'en', onComplete }) => {
  const lang = language === 'ar' ? 'ar' : 'en';
  const [role] = useState(readRole);
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [selectedFont, setSelectedFont] = useState(getFont);
  const [textSize, setTextSizeState] = useState(getTextSize);
  // The lit part of the page, in viewport pixels, or null for no spotlight
  const [spot, setSpot] = useState(null);
  const modalRef = useRef(null);
  const nextRef = useRef(null);
  const doneRef = useRef(false);

  const t = UI[lang];
  const steps = buildSteps(role, lang);
  const totalSteps = steps.length;
  const step = steps[currentStep];
  const highlight = step.highlight || null;
  const isLast = currentStep === totalSteps - 1;

  // Runs for "Start learning" on the last step, "Skip" and Escape.
  // Saving the flag is what stops the tutorial appearing at the next sign-in.
  const handleComplete = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    playSuccessSound();
    markOnboardingComplete(sessionEmail());
    setIsVisible(false);
    // The tour scrolled down the page; finish back at the top, where the
    // "next lesson" button is.
    scrollPageToTop();
    setTimeout(() => {
      if (onComplete) onComplete();
    }, 300);
  };

  // Focus starts on Next; Tab stays in the card; Escape skips the tour.
  useDialogFocus(modalRef, { onEscape: handleComplete, initialFocusRef: nextRef, active: isVisible });

  // Light up the part of the page this step is about.
  useEffect(() => {
    const element = highlight ? document.querySelector(highlight) : null;
    const visible = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    if (!visible(element)) {
      setSpot(null);
      return undefined;
    }

    // Bring it into view below the sticky top bar. The top bar itself (and
    // the buttons in it) is always on screen and needs no scrolling.
    const nav = document.querySelector('.platform-nav');
    const inNav = nav && nav.contains(element);
    if (!inNav) {
      const navHeight = nav ? nav.getBoundingClientRect().height : 0;
      const previousMargin = element.style.scrollMarginTop;
      element.style.scrollMarginTop = `${Math.round(navHeight + 16)}px`;
      element.scrollIntoView({ behavior: shouldReduceMotion() ? 'auto' : 'smooth', block: 'start' });
      element.style.scrollMarginTop = previousMargin;
    }

    let frame = 0;
    const measure = () => {
      const r = element.getBoundingClientRect();
      setSpot((previous) => {
        const next = {
          top: Math.round(r.top - SPOT_PAD),
          left: Math.round(r.left - SPOT_PAD),
          width: Math.round(r.width + SPOT_PAD * 2),
          height: Math.round(r.height + SPOT_PAD * 2)
        };
        if (previous && previous.top === next.top && previous.left === next.left
          && previous.width === next.width && previous.height === next.height) return previous;
        return next;
      });
    };
    // Follow a smooth scroll for its first moments, then listen for changes.
    const started = performance.now();
    const follow = () => {
      measure();
      if (performance.now() - started < 900) frame = requestAnimationFrame(follow);
    };
    follow();
    const onChange = () => measure();
    window.addEventListener('resize', onChange);
    document.addEventListener('scroll', onChange, true);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onChange);
      document.removeEventListener('scroll', onChange, true);
    };
    // textSize: a new size reflows the page, so measure again.
  }, [highlight, currentStep, textSize]);

  const goTo = (index) => {
    playClickSound();
    setCurrentStep(Math.max(0, Math.min(totalSteps - 1, index)));
  };

  const handleNext = () => {
    if (isLast) {
      playClickSound();
      handleComplete();
    } else {
      goTo(currentStep + 1);
    }
  };

  const handleFontChange = (fontValue) => {
    setSelectedFont(setFont(fontValue));
  };

  const handleTextSizeChange = (direction) => {
    setTextSizeState(stepTextSize(direction));
  };

  if (!isVisible) return null;

  // The card goes where it does not cover the lit part: at the bottom of the
  // screen when the part starts in the upper half (the usual case, since it is
  // scrolled up under the top bar), at the top otherwise. A part taller than
  // the screen keeps its top — the start of it — in view.
  let placement = 'center';
  if (spot) {
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    placement = spot.top < viewportHeight / 2 ? 'bottom' : 'top';
  }

  const StepIcon = step.icon || Type;
  const finishLabel = role === 'student' ? t.finish : t.finishStaff;
  const sizePercent = ((textSize - TEXT_SIZE_MIN) / (TEXT_SIZE_MAX - TEXT_SIZE_MIN)) * 100;

  return (
    <div
      className={`onboarding-overlay onboarding-overlay--${placement}${spot ? ' has-spot' : ''}`}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      lang={lang}
    >
      {spot && (
        <div
          className="onboarding-spotlight"
          aria-hidden="true"
          style={{ top: spot.top, left: spot.left, width: spot.width, height: spot.height }}
        />
      )}

      <motion.div
        ref={modalRef}
        className="onboarding-modal"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        aria-describedby="onboarding-description"
      >
        <button type="button" className="onboarding-skip" onClick={() => { playClickSound(); handleComplete(); }}>
          {t.skip}
        </button>

        <div className={`onboarding-content${step.kind ? ' onboarding-content--appearance' : ''}`}>
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="onboarding-icon" aria-hidden="true">
              <StepIcon size={20} strokeWidth={1.75} />
            </div>
            <h2 className="onboarding-title" id="onboarding-title">{step.title}</h2>
            <p className="onboarding-description" id="onboarding-description">{step.description}</p>

            {step.kind === 'font' && (
              <div className="onboarding-appearance">
                <div className="onboarding-font-grid">
                  {FONTS.map(font => {
                    const active = selectedFont === font.value;
                    return (
                      <button
                        type="button"
                        key={font.value}
                        className={`onboarding-font-btn${active ? ' active' : ''}`}
                        aria-pressed={active}
                        onClick={() => handleFontChange(font.value)}
                      >
                        <span className="onboarding-font-name">
                          {lang === 'ar' && font.labelAr ? font.labelAr : font.label}
                        </span>
                        <span className="onboarding-font-preview" style={{ fontFamily: font.value }} lang="ar">
                          أَبْجَد · <span lang="en">Aa</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step.kind === 'size' && (
              <div className="onboarding-appearance">
                <div className="onboarding-size-control" role="group" aria-label={t.textSize}>
                  <button
                    type="button"
                    className="onboarding-size-btn"
                    onClick={() => handleTextSizeChange(-1)}
                    disabled={textSize <= TEXT_SIZE_MIN}
                    aria-label={t.smaller}
                  ><span dir="ltr">A−</span></button>
                  <div className="onboarding-size-bar-wrap">
                    <span className="onboarding-size-value" aria-live="polite">{textSize}%</span>
                    <div className="onboarding-size-bar" aria-hidden="true">
                      <div className="onboarding-size-fill" style={{ width: `${sizePercent}%` }} />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="onboarding-size-btn onboarding-size-btn--large"
                    onClick={() => handleTextSizeChange(1)}
                    disabled={textSize >= TEXT_SIZE_MAX}
                    aria-label={t.larger}
                  ><span dir="ltr">A+</span></button>
                </div>
                <p className="onboarding-size-sample">{t.sample}</p>
              </div>
            )}
          </motion.div>
        </div>

        <div className="onboarding-progress">
          <div className="progress-dots" aria-hidden="true">
            {steps.map((_, index) => (
              <span
                key={index}
                className={`progress-dot ${index === currentStep ? 'active' : ''} ${index < currentStep ? 'completed' : ''}`}
              >
                <span className="progress-dot-mark" />
              </span>
            ))}
          </div>
          <div className="progress-text" aria-live="polite">
            {t.stepOf(currentStep + 1, totalSteps)}
          </div>
        </div>

        <div className="onboarding-actions">
          {currentStep > 0 && (
            <button type="button" className="onboarding-btn secondary" onClick={() => goTo(currentStep - 1)}>
              {t.back}
            </button>
          )}
          <button type="button" className="onboarding-btn primary" onClick={handleNext} ref={nextRef}>
            {isLast ? finishLabel : t.next}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default OnboardingTutorial;
