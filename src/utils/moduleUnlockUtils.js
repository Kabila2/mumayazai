import { getModulePercent } from './progressUtils';
import { getUserAchievements } from './achievementsSystem';

/** The percentage a module must reach before the next one opens. */
export const PASS_PERCENT = 70;

export const CURRICULUM = [
  {
    id: 'alphabet',
    testTopic: 'alphabet',
    achievement: 'alphabet_intermediate',
    titleEn: 'Arabic Alphabet',
    titleAr: 'الحروف العربية'
  },
  {
    id: 'colors',
    testTopic: 'colors',
    achievement: 'colors_complete',
    titleEn: 'Colors',
    titleAr: 'الألوان'
  },
  {
    id: 'words',
    testTopic: 'words',
    achievement: 'words_complete',
    titleEn: 'Words',
    titleAr: 'الكلمات'
  },
  {
    id: 'sentences',
    testTopic: 'sentences',
    achievement: 'sentences_complete',
    titleEn: 'Sentences',
    titleAr: 'الجمل'
  }
];

/** The ids of the lessons that are on the locked path, for quick lookups. */
export const SEQUENCED_SECTIONS = CURRICULUM.map((m) => m.id);

/** The quiz topics that are on the locked path. */
export const SEQUENCED_TOPICS = CURRICULUM.map((m) => m.testTopic);

const unlockedAchievementIds = (userEmail) => {
  if (!userEmail) return [];
  try {
    const achievements = getUserAchievements(userEmail);
    return Array.isArray(achievements)
      ? achievements.map((a) => a.id || a)
      : Object.keys(achievements || {});
  } catch (error) {
    return [];
  }
};


/**
 * Has the learner finished this lesson (Algorithm 11, success criterion 1)?
 *
 * Two things are needed: 70% of the lesson learned, and the lesson's badge.
 * "<" means exactly 70% passes. With 28 letters, 19 learned is 68% (still
 * locked) and 20 learned is 71% (unlocked).
 */
export const isModuleComplete = (userEmail, moduleId, unlockedIds = null) => {
  const entry = CURRICULUM.find((m) => m.id === moduleId);
  if (!entry) return false;

  if (getModulePercent(userEmail, moduleId) < PASS_PERCENT) return false;
  if (!entry.achievement) return true;

  const ids = unlockedIds || unlockedAchievementIds(userEmail);
  return ids.includes(entry.achievement);
};

/**
 * Works out, for each of the four core lessons, whether it is open.
 * The lessons are checked in order with one pass of the list. A lesson is
 * open only when every lesson before it is complete, so one true or false
 * value (allPreviousComplete) is carried forward instead of re-checking the
 * earlier lessons each time.
 */
export const getCurriculumState = (userEmail, role = 'student') => {
  // Teachers and parents can open every lesson to see what a child will see
  const bypass = role === 'teacher' || role === 'parent';
  const unlockedIds = unlockedAchievementIds(userEmail);

  const state = {};

  let allPreviousComplete = true;

  CURRICULUM.forEach((entry, index) => {
    const percent = getModulePercent(userEmail, entry.id);
    const complete = isModuleComplete(userEmail, entry.id, unlockedIds);
    const unlocked = bypass || index === 0 || allPreviousComplete;

    state[entry.id] = {
      id: entry.id,
      index,
      unlocked,
      complete,
      percent,
      isNext: unlocked && !complete,
      requires: index === 0 ? null : CURRICULUM[index - 1].id,
      titleEn: entry.titleEn,
      titleAr: entry.titleAr
    };

    allPreviousComplete = allPreviousComplete && complete;
  });

  return state;
};

/** Is this lesson open for this learner? Lessons not on the path are always open. */
export const isSectionUnlocked = (userEmail, sectionId, role = 'student') => {
  if (!SEQUENCED_SECTIONS.includes(sectionId)) return true;
  return !!getCurriculumState(userEmail, role)[sectionId]?.unlocked;
};

/** Is this Quiz Centre topic open? A topic is open whenever its lesson is open. */
export const isTopicUnlocked = (userEmail, topicId, role = 'student') => {
  const entry = CURRICULUM.find((m) => m.testTopic === topicId);
  if (!entry) return true;
  return !!getCurriculumState(userEmail, role)[entry.id]?.unlocked;
};

/**
 * The module the learner should do next: the first one that is unlocked but
 * not finished, or the last module once everything is done. Used by the "Continue" card.
 */
export const getNextModule = (userEmail, role = 'student') => {
  const state = getCurriculumState(userEmail, role);
  const next = CURRICULUM.find((m) => state[m.id].unlocked && !state[m.id].complete);
  return next ? state[next.id] : state[CURRICULUM[CURRICULUM.length - 1].id];
};

/**
 * A short reason a child can read for why a tile is locked.
 *
 * It names the FIRST unfinished module before this one, not just the one
 * directly before it. These can be different when a learner finished a later
 * module out of order, and telling them to go back to a module they have
 * already finished would be confusing.
 */
export const lockReason = (userEmail, sectionId, language = 'en', role = 'student') => {
  const state = getCurriculumState(userEmail, role);
  const entry = state[sectionId];
  if (!entry || entry.unlocked) return '';

  const blockerEntry = CURRICULUM
    .slice(0, entry.index)
    .find((m) => !state[m.id].complete);

  const name = language === 'ar'
    ? (blockerEntry?.titleAr || state[entry.requires]?.titleAr)
    : (blockerEntry?.titleEn || state[entry.requires]?.titleEn);

  return language === 'ar'
    ? `أكمل ${name} أولاً (${PASS_PERCENT}% على الأقل)`
    : `Finish ${name} first (${PASS_PERCENT}% or more)`;
};

/**
 * How many more items a learner needs in a module to reach the pass mark,
 * using the same rounding getModulePercent uses (so the number a lesson
 * shows is the number that actually opens the next lesson). 0 once passed.
 *
 *   itemsToPass(14, 28) === 6   // 20/28 = 71%
 *   itemsToPass(8, 12)  === 1   //  9/12 = 75%
 */
export const itemsToPass = (learnedCount, totalCount, passPercent = PASS_PERCENT) => {
  const total = Number(totalCount) || 0;
  const learned = Math.max(0, Number(learnedCount) || 0);
  if (!total || learned >= total) return 0;
  for (let n = learned; n <= total; n += 1) {
    if (Math.round((n / total) * 100) >= passPercent) return n - learned;
  }
  return Math.max(0, total - learned);
};

const moduleUnlockUtils = {
  PASS_PERCENT,
  CURRICULUM,
  SEQUENCED_SECTIONS,
  SEQUENCED_TOPICS,
  isModuleComplete,
  getCurriculumState,
  isSectionUnlocked,
  isTopicUnlocked,
  getNextModule,
  lockReason,
  itemsToPass
};

export default moduleUnlockUtils;
