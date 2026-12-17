/**
 * Homework: the data rules, kept apart from the screen so they can be tested.
 *
 * Storage is the existing `stellar_homework` array (storageRegistry.js knows
 * its shape: `createdBy`, `assignedTo`, `assignedToGroup`, `completions[]`).
 * A completion used to be just "I pressed done"; it now carries the learner's
 * answer and, once the teacher has looked, their feedback and stars:
 *
 *   { studentEmail, studentName, completedAt, answer,
 *     feedback, stars (1-3), reviewedAt }
 *
 * Old completions without an answer still read as "handed in".
 */

export const HOMEWORK_KEY = 'stellar_homework';
export const MAX_TITLE = 80;
export const MAX_DESCRIPTION = 600;
export const MAX_ANSWER = 1000;

const low = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

export const readHomework = () => {
  try {
    const list = JSON.parse(localStorage.getItem(HOMEWORK_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (error) {
    return [];
  }
};

export const writeHomework = (list) => {
  try {
    localStorage.setItem(HOMEWORK_KEY, JSON.stringify(list));
    return true;
  } catch (error) {
    return false;
  }
};

/** Today as YYYY-MM-DD in the learner's own time zone. */
export const todayISO = (now = new Date()) => {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/**
 * A due date as a local calendar day. `new Date('2026-12-20')` is midnight
 * UTC, which is the 19th for anyone west of Greenwich — so dates are built
 * from their parts instead.
 */
export const parseDueDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
};

/** Whole days from today to the due date (negative once it has passed). */
export const daysUntilDue = (dueDate, now = new Date()) => {
  const due = parseDueDate(dueDate);
  if (!due) return null;
  const today = parseDueDate(todayISO(now));
  return Math.round((due - today) / 86400000);
};

/** 'overdue' | 'today' | 'soon' (1–2 days) | 'later' | 'none' */
export const dueState = (dueDate, now = new Date()) => {
  const days = daysUntilDue(dueDate, now);
  if (days === null) return 'none';
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  if (days <= 2) return 'soon';
  return 'later';
};

/** "20 December" / "20 ديسمبر" — Latin digits, like the rest of the app. */
export const formatDue = (dueDate, language = 'en') => {
  const due = parseDueDate(dueDate);
  if (!due) return '';
  try {
    return due.toLocaleDateString(language === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long' });
  } catch (error) {
    return dueDate;
  }
};

/**
 * Check a new piece of homework. Returns an object of field -> problem code
 * ('required' | 'too-long' | 'past' | 'invalid'); empty when it is fine.
 */
export const validateHomework = ({ title, description, dueDate }, now = new Date()) => {
  const errors = {};
  const cleanTitle = (title || '').trim();
  const cleanDescription = (description || '').trim();
  if (!cleanTitle) errors.title = 'required';
  else if (cleanTitle.length > MAX_TITLE) errors.title = 'too-long';
  if (!cleanDescription) errors.description = 'required';
  else if (cleanDescription.length > MAX_DESCRIPTION) errors.description = 'too-long';
  if (!dueDate) errors.dueDate = 'required';
  else if (!parseDueDate(dueDate)) errors.dueDate = 'invalid';
  else if (daysUntilDue(dueDate, now) < 0) errors.dueDate = 'past';
  return errors;
};

/** Is this homework set for this learner (directly, for everyone, or their class)? */
export const isAssignedTo = (hw, email, classIds = []) => {
  const me = low(email);
  if (!hw || !me) return false;
  if (hw.assignedTo === 'all') return true;
  if (low(hw.assignedTo) === me) return true;
  if ((hw.assignedToGroup || []).some((e) => low(e) === me)) return true;
  if (hw.classId && classIds.includes(hw.classId)) return true;
  return false;
};

export const homeworkForStudent = (list, email, classIds = []) =>
  (list || []).filter((hw) => isAssignedTo(hw, email, classIds));

export const homeworkForTeacher = (list, email) =>
  (list || []).filter((hw) => low(hw.createdBy) === low(email));

export const submissionOf = (hw, email) =>
  (hw?.completions || []).find((c) => low(c.studentEmail) === low(email)) || null;

/** 'todo' | 'submitted' | 'reviewed' */
export const studentStatus = (hw, email) => {
  const submission = submissionOf(hw, email);
  if (!submission) return 'todo';
  return submission.reviewedAt ? 'reviewed' : 'submitted';
};

/** Newest due date last; homework without a date at the end. */
export const sortByDue = (list) =>
  [...(list || [])].sort((a, b) => {
    const da = parseDueDate(a.dueDate);
    const db = parseDueDate(b.dueDate);
    if (!da && !db) return 0;
    if (!da) return 1;
    if (!db) return -1;
    return da - db;
  });

export const createHomework = (list, data, teacher, now = new Date()) => {
  const item = {
    id: `${now.getTime()}_${Math.random().toString(36).slice(2, 8)}`,
    title: data.title.trim(),
    description: data.description.trim(),
    dueDate: data.dueDate,
    assignedTo: data.assignedTo || 'all',
    ...(data.classId ? { classId: data.classId, className: data.className || '' } : {}),
    ...(Array.isArray(data.assignedToGroup) ? { assignedToGroup: data.assignedToGroup } : {}),
    createdBy: teacher.email,
    createdByName: teacher.name || '',
    createdAt: now.toISOString(),
    completions: []
  };
  return [...(list || []), item];
};

/** Hand in (or update, until it has been reviewed) a learner's answer. */
export const submitHomework = (list, id, student, answer, now = new Date()) =>
  (list || []).map((hw) => {
    if (hw.id !== id) return hw;
    const completions = [...(hw.completions || [])];
    const at = completions.findIndex((c) => low(c.studentEmail) === low(student.email));
    const existing = at >= 0 ? completions[at] : null;
    if (existing?.reviewedAt) return hw; // reviewed work is final
    const entry = {
      ...(existing || {}),
      studentEmail: student.email,
      studentName: student.name || existing?.studentName || '',
      answer: (answer || '').trim(),
      completedAt: now.toISOString()
    };
    if (at >= 0) completions[at] = entry;
    else completions.push(entry);
    return { ...hw, completions };
  });

/** The teacher's feedback on one learner's work. */
export const reviewSubmission = (list, id, studentEmail, { feedback, stars }, now = new Date()) =>
  (list || []).map((hw) => {
    if (hw.id !== id) return hw;
    return {
      ...hw,
      completions: (hw.completions || []).map((c) =>
        low(c.studentEmail) === low(studentEmail)
          ? { ...c, feedback: (feedback || '').trim(), stars: Math.max(1, Math.min(3, Number(stars) || 1)), reviewedAt: now.toISOString() }
          : c)
    };
  });

export const deleteHomework = (list, id) => (list || []).filter((hw) => hw.id !== id);
