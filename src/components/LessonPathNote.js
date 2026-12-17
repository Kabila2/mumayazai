import React from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import { CURRICULUM, getCurriculumState, itemsToPass } from '../utils/moduleUnlockUtils';
import StarMark from './StarMark';
import './LessonPathNote.css';

/**
 * One calm line under a lesson's header that answers "what is next?".
 *
 * Before the pass mark:  "Learn 6 more letters to open Colors"
 * After it:              "Colors is open now   [Go to Colors >]"
 *
 * The number comes from itemsToPass, which uses the same rounding the unlock
 * check uses, so the promise on screen is the one the app keeps. The button
 * only appears when the platform passes `onNavigate`; without it the note is
 * still true, just not a shortcut.
 */
const NAMES = {
  colors: { en: 'Colors', ar: 'الألوان' },
  words: { en: 'Words', ar: 'الكلمات' },
  sentences: { en: 'Sentences', ar: 'الجمل' }
};

const UNITS = {
  alphabet: { one: 'letter', many: 'letters', ar: 'الحروف' },
  colors: { one: 'color', many: 'colors', ar: 'الألوان' },
  words: { one: 'word', many: 'words', ar: 'الكلمات' },
  sentences: { one: 'sentence', many: 'sentences', ar: 'الجمل' }
};

const LessonPathNote = ({ moduleId, learnedCount, totalCount, language, userEmail, onNavigate }) => {
  const index = CURRICULUM.findIndex((entry) => entry.id === moduleId);
  const next = index >= 0 ? CURRICULUM[index + 1] : null;
  if (!next || !userEmail) return null;

  const ar = language === 'ar';
  const name = NAMES[next.id]?.[ar ? 'ar' : 'en'] || (ar ? next.titleAr : next.titleEn);
  const state = getCurriculumState(userEmail, 'student')[next.id];

  if (state?.unlocked) {
    return (
      <div className="lesson-path-note is-open">
        <StarMark size={16} className="lesson-path-note-star" />
        <span className="lesson-path-note-text">
          {ar ? `فُتح درس ${name}` : `${name} is open now`}
        </span>
        {onNavigate && (
          <button
            type="button"
            className="lesson-path-note-btn"
            onClick={() => onNavigate(next.id)}
          >
            {ar ? `اذهب إلى ${name}` : `Go to ${name}`}
            <ChevronRight size={16} strokeWidth={1.75} className="lesson-path-note-dir" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  const needed = itemsToPass(learnedCount, totalCount);
  if (needed <= 0) return null;
  const unit = UNITS[moduleId] || UNITS.alphabet;

  return (
    <div className="lesson-path-note">
      <Lock size={16} strokeWidth={1.75} className="lesson-path-note-lock" aria-hidden="true" />
      <span className="lesson-path-note-text">
        {ar
          ? <>بقي <bdi>{needed}</bdi> من {unit.ar} لفتح درس {name}</>
          : <>Learn <bdi>{needed}</bdi> more {needed === 1 ? unit.one : unit.many} to open {name}</>}
      </span>
    </div>
  );
};

export default LessonPathNote;
