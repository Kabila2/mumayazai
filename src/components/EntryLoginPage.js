import React, { useState } from "react";
import { AnimatePresence } from "framer-motion";
import {
  Languages, Volume2, Type,
  Moon, ALargeSmall, Contrast, Speech, Droplet, Backpack, Presentation, Users
} from "lucide-react";
import AuthModal from "./AuthModal";
import AboutStellarModal from "./AboutStellarModal";
import StarMark from "./StarMark";
import LessonArt from "./LessonArt";
import LivingSky from "./LivingSky";
import "./EntryLoginPage.css";
import { isElevenLabsConfigured, speakWithElevenLabs } from "../utils/elevenLabsTTS";
import { getComfort } from "../utils/comfortSettings";

const WELCOME_TEXT = {
  ar: "مرحباً بك في مميّز",
  en: "Welcome to Stellar",
};

// The entry page remembers the visitor's language switch on this device only.
// It deliberately does NOT write "app-language": App.js reads that key to decide
// whether a new account still needs the language step of onboarding. The
// language step reads this key to start on the same language (OnboardingSetup).
export const ENTRY_LANG_KEY = "stellar_entry_lang";

const readInitialLang = () => {
  try {
    const saved = localStorage.getItem(ENTRY_LANG_KEY) || localStorage.getItem("app-language");
    return saved === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
};

/* The four lessons on the locked path (utils/moduleUnlockUtils CURRICULUM),
   in order, with the same colours, icons and corner letters as their home
   tiles. */
const LESSONS = [
  { id: "alphabet", accent: "#8b5cf6" },
  { id: "colors", accent: "#ec4899" },
  { id: "words", accent: "#10b981" },
  { id: "sentences", accent: "#0ea5e9" },
];

const COMFORT_ICONS = [Moon, Type, ALargeSmall, Droplet, Contrast, Speech];
const ROLE_ICONS = [Backpack, Presentation, Users];

const COPY = {
  en: {
    brand: "Stellar",
    switchTo: "العربية",
    switchToLang: "ar",
    switchLabel: "Switch to Arabic",
    signIn: "Sign in",
    signUp: "Sign up",
    headline: "Arabic for neurodivergent children, one letter at a time",
    sub: "Letters, words and sentences with their sounds, short games and a voice tutor. Teachers and parents can follow each child's progress.",
    primary: "Create an account",
    secondary: "About Stellar",
    previewLabel: "Example lesson card: the letter Alif, with the word asad, lion",
    lesson: "Alphabet",
    count: "1 of 28",
    letterName: "Alif",
    letterSound: "Sounds like the a in apple",
    word: "asad",
    wordMeaning: "lion",
    listen: "Listen",
    points: "40 points",
    today: "3 of 5 today",

    lessonsTitle: "Four lessons, one step at a time",
    lessonsSub: "Each lesson opens when the one before it is done, so a child always knows what comes next.",
    lessonLabel: (n) => `Lesson ${n}`,
    lessons: {
      alphabet: ["Letters", "All 28 letters, each with its sound and a picture word"],
      colors: ["Colors", "Color names with pictures from everyday life"],
      words: ["Words", "Everyday words with pictures and pronunciation"],
      sentences: ["Sentences", "Short everyday sentences built from those words"],
    },
    lessonsMore: "Around them: handwriting practice, short stories, memory and matching games, and a tutor to talk to.",

    comfortTitle: "Calm by design",
    comfortSub: "Every child can make the screen work for them. These settings sit behind the Comfort button in the top bar.",
    comfort: [
      ["Calm mode", "Turns sounds, movement and celebrations down in one tap"],
      ["Reading font", "Readex Pro to start with, or OpenDyslexic and others"],
      ["Text size", "Bigger or smaller text across the whole app"],
      ["Reading tint", "A soft color over the page that many dyslexic readers find easier"],
      ["High contrast", "Strong colors and clear outlines"],
      ["Read aloud", "Lessons, quizzes and games can say each word"],
    ],

    rolesTitle: "For learners, teachers and parents",
    roles: [
      ["Learners", "Lessons, games, a tutor, and points that turn into rewards."],
      ["Teachers", "Classes, homework, progress reports and messages with every family."],
      ["Parents", "What your child is working on, how it is going, and a line to their teachers."],
    ],

    ctaTitle: "Start with the first letter",
    ctaSub: "Make an account for a learner, a teacher or a parent.",
    footerLine: "Made for children who learn differently.",
  },
  ar: {
    brand: "مميّز",
    switchTo: "English",
    switchToLang: "en",
    switchLabel: "التبديل إلى الإنجليزية",
    signIn: "تسجيل الدخول",
    signUp: "إنشاء حساب",
    // the no-break space keeps the two words for "neurodivergent" on one line
    headline: "العربية لأطفال التنوّع العصبي، حرفاً بعد حرف",
    sub: "حروف وكلمات وجمل مع أصواتها، وألعاب قصيرة، ومعلّم صوتي. ويتابع المعلمون والأهل تقدّم كل طفل.",
    primary: "إنشاء حساب",
    secondary: "عن مميّز",
    previewLabel: "مثال على بطاقة درس: حرف الألف مع كلمة أسد",
    lesson: "الحروف",
    count: "1 من 28",
    letterName: "ألف",
    letterSound: "صوته «أَ»",
    word: "أسد",
    wordMeaning: "كلمة تبدأ بالألف",
    listen: "استمع",
    points: "40 نقطة",
    today: "3 من 5 اليوم",

    lessonsTitle: "أربعة دروس، خطوة بعد خطوة",
    lessonsSub: "يُفتح كل درس بعد إتمام الدرس الذي قبله، فيعرف الطفل دائماً ما الخطوة التالية.",
    lessonLabel: (n) => `الدرس ${n}`,
    lessons: {
      alphabet: ["الحروف", "الحروف الثمانية والعشرون، لكل حرف صوته وكلمة مصوّرة"],
      colors: ["الألوان", "أسماء الألوان مع صور من الحياة اليومية"],
      words: ["الكلمات", "كلمات يومية مع الصور والنطق"],
      sentences: ["الجمل", "جمل يومية قصيرة مبنية من تلك الكلمات"],
    },
    lessonsMore: "وحولها: تدريب على الكتابة، وقصص قصيرة، وألعاب ذاكرة ومطابقة، ومعلّم تتحدث إليه.",

    comfortTitle: "هادئ في تصميمه",
    comfortSub: "يستطيع كل طفل أن يجعل الشاشة مريحة له. هذه الإعدادات خلف زر الراحة في الشريط العلوي.",
    comfort: [
      ["وضع الهدوء", "يخفض الأصوات والحركة والاحتفالات بضغطة واحدة"],
      // The Latin font names are wrapped in bidi isolates (U+2068 … U+2069) so they
      // sit in the right place inside the Arabic sentence.
      ["خط القراءة", "\u2068Readex Pro\u2069 في البداية، أو \u2068OpenDyslexic\u2069 وخطوط أخرى"],
      ["حجم النص", "نص أكبر أو أصغر في التطبيق كله"],
      ["لون القراءة", "لون خفيف فوق الصفحة يجده كثير من ذوي عسر القراءة أريح"],
      ["تباين عالٍ", "ألوان قوية وحدود واضحة"],
      ["القراءة بصوت عالٍ", "تنطق الدروس والاختبارات والألعاب كل كلمة"],
    ],

    rolesTitle: "للمتعلمين والمعلمين والأهل",
    roles: [
      ["المتعلمون", "دروس وألعاب ومعلّم، ونقاط تتحول إلى مكافآت."],
      ["المعلمون", "الصفوف والواجبات وتقارير التقدم، ورسائل مع كل أسرة."],
      ["الأهل", "ما يعمل عليه طفلك، وكيف يسير، وتواصل مع معلميه."],
    ],

    ctaTitle: "ابدأ بالحرف الأول",
    ctaSub: "أنشئ حساباً لمتعلّم أو معلّم أو وليّ أمر.",
    footerLine: "صُمّم لأطفال يتعلّمون بطريقتهم.",
  },
};

const browserSpeak = (text, lang) => {
  if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
};

// A spoken welcome after sign-up — unless this device has sounds or read-aloud
// turned off (calm mode does both), because unexpected speech can startle.
const speakWelcome = (lang) => {
  try {
    const comfort = getComfort();
    if (!comfort.sounds || !comfort.readAloud) return;
  } catch {
    // Settings unreadable: fall through and speak.
  }
  const text = WELCOME_TEXT[lang] || WELCOME_TEXT.en;

  if (lang === "ar" && isElevenLabsConfigured()) {
    speakWithElevenLabs(text).catch(() => {
      // silently fall back to browser TTS
      browserSpeak(text, "ar-SA");
    });
    return;
  }

  browserSpeak(text, lang === "ar" ? "ar-SA" : "en-US");
};

/**
 * The lesson card on the right of the hero: what a child actually sees in the
 * alphabet lesson, set on exercise-book paper. It is a picture of the product,
 * not a control, so it is one labelled image for screen readers.
 */
function LessonPreview({ t, lang }) {
  return (
    <div className="entry-preview" role="img" aria-label={t.previewLabel}>
      <div className="entry-preview-card" aria-hidden="true">
        <div className="entry-preview-meta">
          <span>{t.lesson}</span>
          <span className="entry-preview-count">{t.count}</span>
        </div>

        <div className="entry-preview-letter">
          <span className="entry-preview-glyph mz-arabic-display" lang="ar">أ</span>
          <div className="entry-preview-name">
            <span className="entry-preview-name-main">
              {lang === "ar" ? <span className="mz-arabic-display">{t.letterName}</span> : t.letterName}
            </span>
            <span className="entry-preview-name-sub">{t.letterSound}</span>
          </div>
        </div>

        <div className="entry-preview-word">
          <span className="entry-preview-picture">🦁</span>
          <span className="entry-preview-word-text">
            <span className="mz-arabic-display" lang="ar">أسد</span>
            <span className="entry-preview-word-meaning">
              {lang === "ar" ? t.wordMeaning : `${t.word} · ${t.wordMeaning}`}
            </span>
          </span>
          <span className="entry-preview-listen">
            <Volume2 size={16} strokeWidth={1.75} />
            {t.listen}
          </span>
        </div>

        <div className="entry-preview-progress">
          <span className="entry-preview-points">
            <StarMark size={16} />
            {t.points}
          </span>
          <span className="entry-preview-track">
            <span className="entry-preview-fill" />
          </span>
          <span className="entry-preview-today">{t.today}</span>
        </div>
      </div>
    </div>
  );
}

export default function EntryLoginPage({ onSignIn, onSignUp }) {
  const [showModal, setShowModal] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [mode, setMode] = useState("signin");
  const [lang, setLang] = useState(readInitialLang);

  const t = COPY[lang];
  const dir = lang === "ar" ? "rtl" : "ltr";

  const switchLanguage = () => {
    const next = t.switchToLang;
    setLang(next);
    try { localStorage.setItem(ENTRY_LANG_KEY, next); } catch { /* private mode */ }
  };

  const openAuth = (nextMode) => {
    setMode(nextMode);
    setShowModal(true);
  };

  const langButton = (className) => (
    <button
      type="button"
      className={className}
      onClick={switchLanguage}
      aria-label={t.switchLabel}
      lang={t.switchToLang}
    >
      <Languages size={18} strokeWidth={1.75} aria-hidden="true" />
      <span>{t.switchTo}</span>
    </button>
  );

  return (
    <>
      <div className="entry-page" dir={dir} lang={lang}>
        <LivingSky />
        <header className="entry-nav">
          <div className="entry-brand">
            <span className="entry-brand-mark" aria-hidden="true"><StarMark size={18} /></span>
            <span className="entry-brand-name">{t.brand}</span>
          </div>

          <div className="entry-nav-actions">
            {langButton("entry-lang")}
            <button type="button" className="entry-signin" onClick={() => openAuth("signin")}>
              {t.signIn}
            </button>
            <button type="button" className="entry-signup" onClick={() => openAuth("signup")}>
              {t.signUp}
            </button>
          </div>
        </header>

        <main className="entry-main">
          <section className="entry-hero" aria-labelledby="entry-headline">
            <div className="entry-hero-text">
              <h1 className="entry-headline" id="entry-headline">{t.headline}</h1>
              <p className="entry-sub">{t.sub}</p>
              <div className="entry-actions">
                <button type="button" className="entry-btn entry-btn-primary" onClick={() => openAuth("signup")}>
                  {t.primary}
                </button>
                <button type="button" className="entry-btn entry-btn-secondary" onClick={() => setShowAbout(true)}>
                  {t.secondary}
                </button>
              </div>
            </div>

            <LessonPreview t={t} lang={lang} />
          </section>

          <section className="entry-section" aria-labelledby="entry-lessons-title">
            <div className="entry-section-head">
              <h2 className="entry-section-title mz-display" id="entry-lessons-title">{t.lessonsTitle}</h2>
              <p className="entry-section-sub">{t.lessonsSub}</p>
            </div>
            <ol className="entry-lessons">
              {LESSONS.map(({ id, accent }, index) => (
                <li className="entry-lesson" key={id} style={{ "--card-accent": accent }}>
                  {/* A page of the lesson itself, the same strip the app's tiles use. */}
                  <LessonArt id={id} className="entry-lesson-art" />
                  <span className="entry-lesson-step">{t.lessonLabel(index + 1)}</span>
                  <h3 className="entry-lesson-title">{t.lessons[id][0]}</h3>
                  <p className="entry-lesson-text">{t.lessons[id][1]}</p>
                </li>
              ))}
            </ol>
            <p className="entry-lessons-more">{t.lessonsMore}</p>
          </section>

          <section className="entry-section" aria-labelledby="entry-comfort-title">
            <div className="entry-section-head">
              <h2 className="entry-section-title mz-display" id="entry-comfort-title">{t.comfortTitle}</h2>
              <p className="entry-section-sub">{t.comfortSub}</p>
            </div>
            <ul className="entry-comfort">
              {t.comfort.map(([title, text], index) => {
                const Icon = COMFORT_ICONS[index];
                return (
                  <li className="entry-comfort-item" key={title}>
                    <span className="entry-comfort-icon" aria-hidden="true">
                      <Icon size={20} strokeWidth={1.75} />
                    </span>
                    <span className="entry-comfort-text">
                      <strong>{title}</strong>
                      <span>{text}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="entry-section" aria-labelledby="entry-roles-title">
            <div className="entry-section-head">
              <h2 className="entry-section-title mz-display" id="entry-roles-title">{t.rolesTitle}</h2>
            </div>
            <ul className="entry-roles">
              {t.roles.map(([who, what], index) => {
                const Icon = ROLE_ICONS[index];
                return (
                  <li className="entry-role" key={who}>
                    <span className="entry-role-icon" aria-hidden="true">
                      <Icon size={20} strokeWidth={1.75} />
                    </span>
                    <h3 className="entry-role-title">{who}</h3>
                    <p className="entry-role-text">{what}</p>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="entry-cta" aria-labelledby="entry-cta-title">
            <span className="entry-cta-mark" aria-hidden="true"><StarMark size={22} /></span>
            <h2 className="entry-cta-title" id="entry-cta-title">{t.ctaTitle}</h2>
            <p className="entry-cta-sub">{t.ctaSub}</p>
            <div className="entry-cta-actions">
              <button type="button" className="entry-btn entry-btn-primary" onClick={() => openAuth("signup")}>
                {t.primary}
              </button>
              <button type="button" className="entry-btn entry-btn-secondary" onClick={() => openAuth("signin")}>
                {t.signIn}
              </button>
            </div>
          </section>
        </main>

        <footer className="entry-footer">
          <div className="entry-footer-brand">
            <span className="entry-brand-mark" aria-hidden="true"><StarMark size={16} /></span>
            <span>
              <span className="entry-footer-name">{t.brand}</span>
              <span className="entry-footer-line">{t.footerLine}</span>
            </span>
          </div>
          <div className="entry-footer-links">
            <button type="button" className="entry-footer-link" onClick={() => setShowAbout(true)}>
              {t.secondary}
            </button>
            {langButton("entry-footer-link")}
          </div>
        </footer>
      </div>

      <AnimatePresence>
        {showAbout && (
          <AboutStellarModal
            language={lang}
            onClose={() => setShowAbout(false)}
            onSignUp={() => {
              setShowAbout(false);
              openAuth("signup");
            }}
          />
        )}
      </AnimatePresence>

      {showModal && (
        <AuthModal
          lang={lang}
          mode={mode}
          setMode={setMode}
          onClose={() => setShowModal(false)}
          // Pass through to App; AuthModal will display success or error based on result
          onSubmit={async (type, payload) => {
            if (type === "signup") {
              const result = await onSignUp(payload);
              if (result?.ok) speakWelcome(lang);
              return result;
            }
            return await onSignIn(payload);     // {ok, message?}
          }}
        />
      )}
    </>
  );
}
