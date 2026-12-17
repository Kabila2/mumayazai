import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X, Backpack, Presentation, Users, Clapperboard } from 'lucide-react';
import useDialogFocus from './useDialogFocus';
import './AboutStellarModal.css';

/**
 * "About Stellar" — the why-this-was-made panel, opened from the entry page.
 *
 * THE VIDEO
 * The intro video lives at `public/about-stellar.mp4`. It is served straight
 * from the public folder, so no build config is involved. It is recorded
 * upright (portrait), so on a wide screen it sits beside the text instead of
 * in a letterboxed 16:9 frame; the frame takes the shape of whatever file is
 * there once its size is known. The `#t=0.1` fragment makes browsers that do
 * not draw a first frame on their own (Safari) show one instead of black.
 * If the file is missing or fails to load, a labelled slot replaces it rather
 * than a dead black rectangle.
 *
 * The written copy stands on its own either way — someone on a slow connection
 * or with video blocked still gets the answer.
 *
 * Portalled to <body> so it always sits above the entry page, which scrolls
 * inside its own box (body is position: fixed in index.css).
 */

const VIDEO_SRC = `${process.env.PUBLIC_URL || ''}/about-stellar.mp4#t=0.1`;

const COPY = {
  en: {
    title: 'About Stellar',
    tagline: 'Arabic letters, words and sentences for children who learn differently',
    videoLabel: 'A short video from the person who made Stellar',
    videoPending: 'The video could not be played here',
    videoPendingHint: 'Everything it says is written on this page.',
    whyTitle: 'Why I built it',
    why: [
      'Most language apps assume you can already read the script. Stellar does not: every Arabic word, letter and sentence comes with its sound and its phonetic spelling, so a child can start on day one.',
      'Lessons open one at a time. Finishing one unlocks the next, so nobody is handed sixteen choices and left to guess where to begin.',
      'It is built for learners who find a busy screen hard, including children with Down syndrome and dyslexia. Large targets, calm animation, a dyslexia-friendly typeface and a real high-contrast mode are not add-ons here; they are the design.'
    ],
    forTitle: 'Who it is for',
    forList: [
      [Backpack, 'Learners', 'Lessons, games, a tutor and points that turn into rewards.'],
      [Presentation, 'Teachers', 'Classes, homework, progress reports and a line to every family.'],
      [Users, 'Parents', 'What your child is working on, how it is going, and their teachers.']
    ],
    cta: 'Create an account',
    close: 'Close'
  },
  ar: {
    title: 'عن مميّز',
    tagline: 'حروف وكلمات وجمل عربية لأطفال يتعلّمون بطريقتهم',
    videoLabel: 'فيديو قصير من صانع مميّز',
    videoPending: 'تعذّر تشغيل الفيديو هنا',
    videoPendingHint: 'كل ما يقوله مكتوب في هذه الصفحة.',
    whyTitle: 'لماذا بنيته',
    why: [
      'معظم تطبيقات اللغة تفترض أنك تقرأ الحرف العربي أصلاً. مميّز لا يفترض ذلك: كل كلمة وحرف وجملة مع صوتها وكتابتها الصوتية، ليبدأ الطفل من اليوم الأول.',
      'تُفتح الدروس واحداً تلو الآخر. إكمال درس يفتح التالي، فلا يُترك أحد أمام ستة عشر خياراً يحاول تخمين البداية.',
      'بُني لمن تصعب عليهم الشاشة المزدحمة، ومنهم أطفال متلازمة داون وصعوبات القراءة. الأهداف الكبيرة والحركة الهادئة والخط الصديق لصعوبات القراءة ووضع التباين العالي ليست إضافات هنا، بل هي التصميم نفسه.'
    ],
    forTitle: 'لمن هو',
    forList: [
      [Backpack, 'المتعلمون', 'دروس وألعاب ومساعد ونقاط تتحول إلى مكافآت.'],
      [Presentation, 'المعلمون', 'الصفوف والواجبات وتقارير التقدم وتواصل مع كل أسرة.'],
      [Users, 'الأهل', 'ما يعمل عليه طفلك، وكيف يسير، ومعلموه.']
    ],
    cta: 'إنشاء حساب',
    close: 'إغلاق'
  }
};

const AboutStellarModal = ({ language = 'en', onClose, onSignUp }) => {
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const pressStartedOnScrim = useRef(false);
  const copy = COPY[language] || COPY.en;
  // Flips to false only if the browser cannot load the file.
  const [hasVideo, setHasVideo] = useState(true);
  // Width / height of the video once known; portrait until told otherwise,
  // because that is how the current file is recorded.
  const [ratio, setRatio] = useState(9 / 16);
  const isPortrait = ratio < 1;

  // Focus the close button on open, keep Tab inside, close on Escape and hand
  // focus back to "About Stellar" afterwards.
  useDialogFocus(panelRef, { onEscape: onClose, initialFocusRef: closeRef });

  if (typeof document === 'undefined') return null;

  return createPortal(
    <motion.div
      className="about-stellar-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onMouseDown={(e) => { pressStartedOnScrim.current = e.target === e.currentTarget; }}
      onClick={(e) => {
        if (e.target === e.currentTarget && pressStartedOnScrim.current) onClose?.();
        pressStartedOnScrim.current = false;
      }}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      lang={language === 'ar' ? 'ar' : 'en'}
    >
      <motion.div
        ref={panelRef}
        className={`about-stellar${hasVideo && isPortrait ? ' about-stellar--portrait' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-stellar-title"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      >
        <button
          type="button"
          className="about-stellar-close"
          onClick={onClose}
          ref={closeRef}
          aria-label={copy.close}
        >
          <X size={20} aria-hidden="true" />
        </button>

        <header className="about-stellar-head">
          <h2 className="about-stellar-title" id="about-stellar-title">
            {copy.title}
          </h2>
          <p className="about-stellar-tagline">{copy.tagline}</p>
        </header>

        <div className="about-stellar-layout">
          <div
            className="about-stellar-video"
            style={hasVideo ? { '--about-video-ratio': ratio } : undefined}
          >
            {hasVideo ? (
              <video
                className="about-stellar-player"
                src={VIDEO_SRC}
                controls
                preload="metadata"
                playsInline
                aria-label={copy.videoLabel}
                onLoadedMetadata={(e) => {
                  const { videoWidth, videoHeight } = e.currentTarget;
                  if (videoWidth && videoHeight) setRatio(videoWidth / videoHeight);
                }}
                onError={() => setHasVideo(false)}
              >
                {copy.videoPending}
              </video>
            ) : (
              <div className="about-stellar-video-slot" role="note">
                <Clapperboard className="about-stellar-video-icon" size={24} strokeWidth={1.75} aria-hidden="true" />
                <p className="about-stellar-video-text">{copy.videoPending}</p>
                <p className="about-stellar-video-hint">{copy.videoPendingHint}</p>
              </div>
            )}
          </div>

          <section className="about-stellar-section about-stellar-why">
            <h3 className="about-stellar-heading">{copy.whyTitle}</h3>
            {copy.why.map((paragraph) => (
              <p className="about-stellar-body" key={paragraph.slice(0, 24)}>
                {paragraph}
              </p>
            ))}
          </section>
        </div>

        <section className="about-stellar-section">
          <h3 className="about-stellar-heading">{copy.forTitle}</h3>
          <ul className="about-stellar-roles">
            {copy.forList.map(([RoleIcon, who, what]) => (
              <li className="about-stellar-role" key={who}>
                <span className="about-stellar-role-icon" aria-hidden="true">
                  <RoleIcon size={20} strokeWidth={1.75} />
                </span>
                <span>
                  <strong>{who}</strong>
                  <span className="about-stellar-role-what">{what}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        {onSignUp && (
          <div className="about-stellar-actions">
            <button type="button" className="about-stellar-btn about-stellar-btn--ghost" onClick={onClose}>
              {copy.close}
            </button>
            <button type="button" className="about-stellar-btn about-stellar-btn--primary" onClick={onSignUp}>
              {copy.cta}
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>,
    document.body
  );
};

export default AboutStellarModal;
