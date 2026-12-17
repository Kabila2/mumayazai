import React from 'react';
import { motion } from 'framer-motion';
import {
  Type, Palette, BookA, MessageSquareText, PenLine, NotebookPen, BookOpenText, Brush, Lock
} from 'lucide-react';
import { useVoiceOver } from '../hooks/useVoiceOver';
import { getCurriculumState, lockReason } from '../utils/moduleUnlockUtils';
import LessonArt, { hasLessonArt } from './LessonArt';
import StarMark from './StarMark';
import './LearnHub.css';

/**
 * The Learn hub. Shows the same lock state as the home page — the two used to
 * disagree, so a lesson that was hidden on the home page was still openable
 * from here.
 */
const LearnHub = ({ language, onSectionSelect, userEmail = null, userRole = 'student' }) => {
  // Voice Over hook for accessibility
  const voiceOver = useVoiceOver(language, { autoPlayEnabled: true });
  const t = {
    en: {
      title: 'Learning Center',
      subtitle: 'Choose what to learn today',
      basics: 'Core lessons',
      practice: 'Practice and activities',
      interactive: 'Interactive learning',
      locked: 'Locked',
      next: 'Next',
      done: 'Done',
      learned: (n) => `${n}% learned`
    },
    ar: {
      title: 'مركز التعلم',
      subtitle: 'اختر ما تتعلمه اليوم',
      basics: 'الدروس الأساسية',
      practice: 'التمرين والأنشطة',
      interactive: 'التعلم التفاعلي',
      locked: 'مقفل',
      next: 'التالي',
      done: 'مكتمل',
      learned: (n) => `تعلّمت ${n}%`
    }
  };

  const currentLang = t[language] || t.en;

  const sections = [
    {
      id: 'alphabet',
      Icon: Type,
      titleEn: 'Alphabet',
      titleAr: 'الحروف',
      descriptionEn: 'Learn all 28 Arabic letters',
      descriptionAr: 'تعلم جميع الحروف العربية الـ 28',
      accent: '#8b5cf6',
      category: 'basics'
    },
    {
      id: 'colors',
      Icon: Palette,
      titleEn: 'Colors',
      titleAr: 'الألوان',
      descriptionEn: 'Discover Arabic color names',
      descriptionAr: 'اكتشف أسماء الألوان بالعربية',
      accent: '#ec4899',
      category: 'basics'
    },
    {
      id: 'words',
      Icon: BookA,
      titleEn: 'Words',
      titleAr: 'الكلمات',
      descriptionEn: 'Build your Arabic vocabulary',
      descriptionAr: 'بناء مفرداتك العربية',
      accent: '#10b981',
      category: 'basics'
    },
    {
      id: 'sentences',
      Icon: MessageSquareText,
      titleEn: 'Sentences',
      titleAr: 'الجمل',
      descriptionEn: 'Learn common Arabic sentences',
      descriptionAr: 'تعلم الجمل العربية الشائعة',
      accent: '#0ea5e9',
      category: 'basics'
    },
    {
      id: 'handwriting',
      Icon: PenLine,
      titleEn: 'Handwriting',
      titleAr: 'الكتابة اليدوية',
      descriptionEn: 'Practice writing Arabic letters',
      descriptionAr: 'تدرب على كتابة الحروف العربية',
      accent: '#f59e0b',
      category: 'practice'
    },
    {
      id: 'homework',
      Icon: NotebookPen,
      titleEn: 'Homework',
      titleAr: 'الواجبات',
      descriptionEn: 'Complete your homework',
      descriptionAr: 'أكمل واجباتك',
      accent: '#6366f1',
      category: 'practice'
    },
    {
      id: 'story',
      Icon: BookOpenText,
      titleEn: 'Stories',
      titleAr: 'القصص',
      descriptionEn: 'Read interactive stories',
      descriptionAr: 'اقرأ قصصاً تفاعلية',
      accent: '#14b8a6',
      category: 'interactive'
    },
    {
      id: 'drawing',
      Icon: Brush,
      titleEn: 'Drawing',
      titleAr: 'الرسم',
      descriptionEn: 'Draw and create together',
      descriptionAr: 'ارسم وأبدع معاً',
      accent: '#f472b6',
      category: 'interactive'
    }
  ];

  const categories = [
    { id: 'basics', label: currentLang.basics },
    { id: 'practice', label: currentLang.practice },
    { id: 'interactive', label: currentLang.interactive }
  ];

  const curriculum = getCurriculumState(userEmail, userRole || 'student');
  const isLocked = (sectionId) => curriculum[sectionId]?.unlocked === false;

  const handleSectionClick = (section) => {
    if (isLocked(section.id)) {
      // Say why rather than doing nothing — a tile that silently ignores a tap
      // reads as broken.
      voiceOver.speak(lockReason(userEmail, section.id, language, userRole), true);
      return;
    }

    // Voice over announcement
    voiceOver.speak(
      language === 'ar'
        ? `${section.titleAr}, ${section.descriptionAr}`
        : `${section.titleEn}, ${section.descriptionEn}`,
      true
    );
    onSectionSelect(section.id);
  };

  const enter = (delay) => ({
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: Math.min(delay, 0.25), duration: 0.3, ease: [0.22, 1, 0.36, 1] }
  });

  return (
    <div className="learn-hub-container">
      <motion.header className="learn-hub-header mz-sky" {...enter(0)}>
        <h1 className="learn-hub-title">{currentLang.title}</h1>
        <p className="learn-hub-subtitle">{currentLang.subtitle}</p>
      </motion.header>

      <div className="learn-hub-content">
        {categories.map((category, catIndex) => {
          const categorySections = sections.filter(s => s.category === category.id);
          // Every locked lesson waits on the same thing (the first lesson not
          // finished yet), so the reason is said once for the group instead of
          // on every card.
          const firstLocked = categorySections.find((s) => isLocked(s.id));
          const groupReason = firstLocked
            ? lockReason(userEmail, firstLocked.id, language, userRole)
            : '';

          return (
            <section key={category.id} className="learn-category" aria-labelledby={`learn-cat-${category.id}`}>
              <motion.div className="learn-category-head" {...enter(0.05 + catIndex * 0.05)}>
                <h2 className="learn-category-title" id={`learn-cat-${category.id}`}>{category.label}</h2>
                {groupReason && (
                  <p className="learn-category-lock">
                    <Lock size={16} strokeWidth={1.75} aria-hidden="true" />
                    {groupReason}
                  </p>
                )}
              </motion.div>

              <div className="learn-sections-grid">
                {categorySections.map((section, index) => {
                  const locked = isLocked(section.id);
                  const reason = locked
                    ? lockReason(userEmail, section.id, language, userRole)
                    : '';
                  const Icon = locked ? Lock : section.Icon;

                  return (
                    <motion.div
                      key={section.id}
                      className={`learn-card ${locked ? 'learn-card--locked' : ''}`}
                      style={{ '--card-accent': section.accent }}
                      role="button"
                      tabIndex={0}
                      aria-disabled={locked}
                      aria-label={locked
                        ? `${language === 'ar' ? section.titleAr : section.titleEn}. ${reason}`
                        : undefined}
                      title={reason || undefined}
                      onClick={() => handleSectionClick(section)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          handleSectionClick(section);
                        }
                      }}
                      {...enter(0.08 + catIndex * 0.05 + index * 0.04)}
                      whileTap={locked ? undefined : { scale: 0.98 }}
                    >
                      {!locked && hasLessonArt(section.id) ? (
                        <LessonArt id={section.id} />
                      ) : (
                        <div className="learn-card-icon" aria-hidden="true">
                          <Icon size={20} strokeWidth={1.75} />
                        </div>
                      )}
                      <h3 className="learn-card-title">
                        {language === 'ar' ? section.titleAr : section.titleEn}
                      </h3>
                      <p className="learn-card-description">
                        {locked
                          ? currentLang.locked
                          : (language === 'ar' ? section.descriptionAr : section.descriptionEn)}
                      </p>
                      {/* The four core lessons show how far along they are and
                          which one is next, so the hub answers "where was I?"
                          as well as "what is there?". */}
                      {!locked && curriculum[section.id] && (
                        <div className="learn-card-progress">
                          <span className="learn-card-meter learn-card-progress-track" aria-hidden="true">
                            <span className="learn-card-progress-fill" style={{ width: `${curriculum[section.id].percent}%` }} />
                          </span>
                          <span className="learn-card-pct">
                            {currentLang.learned(curriculum[section.id].percent)}
                          </span>
                          {curriculum[section.id].complete ? (
                            <span className="learn-card-chip learn-card-chip--done">
                              <StarMark size={12} />
                              {currentLang.done}
                            </span>
                          ) : curriculum[section.id].isNext && (
                            <span className="learn-card-chip learn-card-chip--next">{currentLang.next}</span>
                          )}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};

export default LearnHub;
