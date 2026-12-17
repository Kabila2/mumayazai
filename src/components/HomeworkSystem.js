import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { playClickSound } from '../utils/soundEffects';
import { awardPoints, POINT_VALUES } from '../utils/pointsUtils';
import { getTeacherClasses, getStudentClasses } from '../utils/teacherUtils';
import { getParentData } from '../utils/parentTrackingUtils';
import {
  readHomework, writeHomework, todayISO, dueState, daysUntilDue, formatDue, validateHomework,
  homeworkForStudent, homeworkForTeacher, submissionOf, studentStatus, sortByDue,
  createHomework, submitHomework, reviewSubmission, deleteHomework,
  MAX_TITLE, MAX_DESCRIPTION, MAX_ANSWER
} from './homeworkModel';
import CelebrationPopup from './CelebrationPopup';
import StarMark from './StarMark';
import { ChevronLeft, Plus, Check, Clock, Calendar, User, Users, Trash2, ClipboardList, Send, PenLine, MessageSquare, X } from 'lucide-react';
import './HomeworkSystem.css';

const TEXT = {
  en: {
    title: 'Homework',
    back: 'Back',
    createHomework: 'New homework',
    all: 'All',
    todo: 'To do',
    handedIn: 'Handed in',
    reviewed: 'Teacher replied',
    due: 'Due',
    dueToday: 'Due today',
    dueTomorrow: 'Due tomorrow',
    overdue: 'Past the due date',
    from: 'From',
    doIt: 'Do this homework',
    yourAnswer: 'Your answer',
    answer: 'Answer',
    teacherFeedback: "Teacher's feedback",
    answerHint: 'Write your answer here. You can write in Arabic or English.',
    handIn: 'Hand it in',
    saveChanges: 'Save my answer',
    editAnswer: 'Change my answer',
    cancel: 'Cancel',
    answerRequired: 'Write your answer first, then hand it in',
    handedInOn: (d) => `Handed in on ${d}`,
    teacherSays: 'Your teacher says',
    noHomework: 'No homework yet',
    noHomeworkHint: 'When your teacher sets homework, it shows up here.',
    backHome: 'Back to home',
    nothingTodo: 'Nothing left to do',
    nothingTodoHint: 'You have handed in all your homework.',
    nothingHanded: 'Nothing handed in yet',
    nothingHandedHint: 'Homework you hand in will show up here.',
    showAll: 'Show all homework',
    toDoCount: (n) => (n === 1 ? '1 to do' : `${n} to do`),
    // teacher
    teacherEmpty: 'You have not set any homework yet',
    teacherEmptyHint: 'Set a short task and your students will see it on their Homework page.',
    assignedAll: 'All students',
    assignedClass: (c) => `Class: ${c}`,
    progress: (handed, total) => `${handed} of ${total} handed in`,
    noStudents: 'No students on this device yet',
    toReview: (n) => `${n} to review`,
    review: 'See answers',
    hideAnswers: 'Hide answers',
    noAnswersYet: 'Nobody has handed this in yet.',
    stillToHandIn: 'Still to hand in',
    feedback: 'Feedback',
    feedbackHint: 'A short, kind note for the student',
    stars: 'Stars',
    starLabels: ['Keep going', 'Good work', 'Excellent'],
    sendFeedback: 'Send feedback',
    feedbackSent: 'Feedback sent',
    editFeedback: 'Change feedback',
    noAnswerText: 'Marked as done (no written answer)',
    delete: 'Delete',
    confirmDelete: 'Delete this homework and the answers to it?',
    yesDelete: 'Yes, delete',
    keep: 'Keep it',
    // parent
    parentIntro: 'Homework your child has been set, and what their teacher said. This page is read-only.',
    parentNoChildren: 'No child linked yet',
    parentNoChildrenHint: 'Add your child on the parent dashboard, then their homework shows up here.',
    parentChildEmpty: (n) => `No homework set for ${n} yet.`,
    // modal
    createNew: 'New homework',
    fTitle: 'Title',
    fDescription: 'What should students do?',
    fDue: 'Due date',
    fAssign: 'Set for',
    create: 'Set homework',
    errors: {
      title: { required: 'Add a short title', 'too-long': `Keep the title under ${MAX_TITLE} characters` },
      description: { required: 'Say what students should do', 'too-long': `Keep it under ${MAX_DESCRIPTION} characters` },
      dueDate: { required: 'Choose a due date', past: 'Choose today or a later day', invalid: 'Choose a due date' }
    },
    handedInPopup: 'Homework handed in',
    pointsLabel: 'points'
  },
  ar: {
    title: 'الواجبات',
    back: 'رجوع',
    createHomework: 'واجب جديد',
    all: 'الكل',
    todo: 'لم يُنجز',
    handedIn: 'سُلِّم',
    reviewed: 'ردّ المعلم',
    due: 'التسليم',
    dueToday: 'التسليم اليوم',
    dueTomorrow: 'التسليم غداً',
    overdue: 'فات موعد التسليم',
    from: 'من',
    doIt: 'حلّ هذا الواجب',
    yourAnswer: 'إجابتك',
    answer: 'الإجابة',
    teacherFeedback: 'ملاحظة المعلم',
    answerHint: 'اكتب إجابتك هنا، بالعربية أو بالإنجليزية.',
    handIn: 'سلّم الواجب',
    saveChanges: 'احفظ إجابتي',
    editAnswer: 'عدّل إجابتي',
    cancel: 'إلغاء',
    answerRequired: 'اكتب إجابتك أولاً ثم سلّم الواجب',
    handedInOn: (d) => `سُلِّم في ${d}`,
    teacherSays: 'يقول معلمك',
    noHomework: 'لا توجد واجبات بعد',
    noHomeworkHint: 'عندما يضع معلمك واجباً سيظهر هنا.',
    backHome: 'العودة إلى الرئيسية',
    nothingTodo: 'لا شيء متبقٍّ',
    nothingTodoHint: 'لقد سلّمت كل واجباتك.',
    nothingHanded: 'لم تسلّم شيئاً بعد',
    nothingHandedHint: 'ستظهر هنا الواجبات التي تسلّمها.',
    showAll: 'اعرض كل الواجبات',
    toDoCount: (n) => `بقي ${n}`,
    teacherEmpty: 'لم تضع أي واجب بعد',
    teacherEmptyHint: 'ضع مهمة قصيرة وسيراها طلابك في صفحة الواجبات.',
    assignedAll: 'جميع الطلاب',
    assignedClass: (c) => `الصف: ${c}`,
    progress: (handed, total) => `سلّمه ${handed} من ${total}`,
    noStudents: 'لا يوجد طلاب على هذا الجهاز بعد',
    toReview: (n) => `${n} بانتظار ردّك`,
    review: 'اعرض الإجابات',
    hideAnswers: 'أخفِ الإجابات',
    noAnswersYet: 'لم يسلّمه أحد بعد.',
    stillToHandIn: 'لم يسلّموا بعد',
    feedback: 'ملاحظتك',
    feedbackHint: 'ملاحظة قصيرة ولطيفة للطالب',
    stars: 'النجوم',
    starLabels: ['استمر', 'عمل جيد', 'ممتاز'],
    sendFeedback: 'أرسل الملاحظة',
    feedbackSent: 'أُرسلت الملاحظة',
    editFeedback: 'عدّل الملاحظة',
    noAnswerText: 'أُنجز دون إجابة مكتوبة',
    delete: 'حذف',
    confirmDelete: 'هل تحذف هذا الواجب وإجاباته؟',
    yesDelete: 'نعم، احذف',
    keep: 'أبقِه',
    parentIntro: 'الواجبات المطلوبة من طفلك وما قاله معلمه. هذه الصفحة للاطلاع فقط.',
    parentNoChildren: 'لم تربط طفلاً بعد',
    parentNoChildrenHint: 'أضف طفلك من لوحة ولي الأمر، وستظهر واجباته هنا.',
    parentChildEmpty: (n) => `لا توجد واجبات لـ ${n} بعد.`,
    createNew: 'واجب جديد',
    fTitle: 'العنوان',
    fDescription: 'ماذا يفعل الطلاب؟',
    fDue: 'موعد التسليم',
    fAssign: 'لمن',
    create: 'ضع الواجب',
    errors: {
      title: { required: 'أضف عنواناً قصيراً', 'too-long': `اجعل العنوان أقل من ${MAX_TITLE} حرفاً` },
      description: { required: 'اكتب ما يجب على الطلاب فعله', 'too-long': `اجعله أقل من ${MAX_DESCRIPTION} حرفاً` },
      dueDate: { required: 'اختر موعد التسليم', past: 'اختر اليوم أو يوماً بعده', invalid: 'اختر موعد التسليم' }
    },
    handedInPopup: 'سلّمت الواجب',
    pointsLabel: 'نقطة'
  }
};

const readUsers = () => {
  try {
    return JSON.parse(localStorage.getItem('stellar_users') || '{}') || {};
  } catch (error) {
    return {};
  }
};

const nameOf = (email, users, fallback = '') => {
  const user = users[(email || '').toLowerCase()];
  return (user && user.name) || fallback || email || '';
};

/** Who should hand a piece of homework in, as [{ email, name }]. */
const rosterFor = (hw, users, teacherClasses) => {
  if (hw.classId) {
    const cls = teacherClasses.find((c) => c.id === hw.classId);
    const students = cls ? cls.students || [] : (hw.assignedToGroup || []);
    return students.map((s) => {
      const email = (typeof s === 'string' ? s : s.email || '').toLowerCase();
      return { email, name: nameOf(email, users, typeof s === 'string' ? '' : s.name) };
    }).filter((s) => s.email);
  }
  if (hw.assignedTo && hw.assignedTo !== 'all') {
    return [{ email: hw.assignedTo.toLowerCase(), name: nameOf(hw.assignedTo, users) }];
  }
  return Object.values(users)
    .filter((u) => u && u.role === 'student' && u.email)
    .map((u) => ({ email: u.email.toLowerCase(), name: u.name || u.email }));
};

/** Calm due-date line: "Due 20 December", "Due today", "Past the due date". */
const DueLine = ({ dueDate, language, t, done }) => {
  // Once the work is handed in, the date is just information, not a warning.
  const state = done ? 'later' : dueState(dueDate);
  const date = formatDue(dueDate, language);
  const label = state === 'today' ? t.dueToday
    : state === 'overdue' ? `${t.overdue} · ${date}`
      : state === 'soon' && daysUntilDue(dueDate) === 1 ? t.dueTomorrow
        : `${t.due} ${date}`;
  return (
    <span className={`hw-due hw-due--${state}`}>
      <Calendar size={16} strokeWidth={1.75} aria-hidden="true" />
      <time dateTime={dueDate}>{label}</time>
    </span>
  );
};

const StatusPill = ({ status, t }) => (
  <span className={`homework-status is-${status}`}>
    {status === 'todo'
      ? <><Clock size={14} strokeWidth={1.75} aria-hidden="true" />{t.todo}</>
      : status === 'submitted'
        ? <><Check size={14} strokeWidth={2} aria-hidden="true" />{t.handedIn}</>
        : <><MessageSquare size={14} strokeWidth={1.75} aria-hidden="true" />{t.reviewed}</>}
  </span>
);

const Stars = ({ count, label }) => (
  <span className="hw-stars" role="img" aria-label={label}>
    {[1, 2, 3].map((n) => (
      <span key={n} className={`hw-star ${n <= count ? 'is-on' : ''}`} aria-hidden="true">
        <StarMark size={16} />
      </span>
    ))}
  </span>
);

const formatDay = (iso, language) => {
  try {
    return new Date(iso).toLocaleDateString(language === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long' });
  } catch (error) {
    return '';
  }
};

/* ---------------------------------------------------------------------------
   Student: see it, do it, hand it in, read the reply
   --------------------------------------------------------------------------- */
const StudentHomeworkCard = ({ hw, userEmail, users, language, t, onSubmit, index }) => {
  const submission = submissionOf(hw, userEmail);
  const status = studentStatus(hw, userEmail);
  const [editing, setEditing] = useState(false);
  const [answer, setAnswer] = useState(submission?.answer || '');
  const [error, setError] = useState(false);
  const textareaRef = useRef(null);
  const fieldId = `hw-answer-${hw.id}`;

  useEffect(() => {
    const el = textareaRef.current;
    if (!editing || !el) return;
    el.focus();
    // Carry on writing at the end of what is already there.
    const end = el.value.length;
    try { el.setSelectionRange(end, end); } catch (error) { /* not a text field */ }
  }, [editing]);

  const handIn = () => {
    if (!answer.trim()) {
      setError(true);
      textareaRef.current?.focus();
      return;
    }
    onSubmit(hw, answer);
    setEditing(false);
    setError(false);
  };

  return (
    <motion.article
      className={`homework-card is-${status}`}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index, 5) * 0.03 }}
      aria-labelledby={`hw-title-${hw.id}`}
    >
      <div className="homework-card-header">
        <h3 id={`hw-title-${hw.id}`}><bdi>{hw.title}</bdi></h3>
        <StatusPill status={status} t={t} />
      </div>

      <p className="homework-description" dir="auto">{hw.description}</p>

      <div className="homework-meta">
        <DueLine dueDate={hw.dueDate} language={language} t={t} done={status !== 'todo'} />
        <span className="hw-meta-item">
          <User size={16} strokeWidth={1.75} aria-hidden="true" />
          {t.from} <bdi>{nameOf(hw.createdBy, users, hw.createdByName)}</bdi>
        </span>
      </div>

      {/* The work itself */}
      {(status === 'todo' && !editing) && (
        <div className="homework-actions">
          <button type="button" className="hw-primary-btn" onClick={() => { playClickSound(); setEditing(true); }}>
            <PenLine size={18} strokeWidth={1.75} aria-hidden="true" />
            {t.doIt}
          </button>
        </div>
      )}

      {editing && (
        <div className="hw-answer-editor">
          <label htmlFor={fieldId} className="hw-field-label">{t.yourAnswer}</label>
          <p className="hw-field-hint" id={`${fieldId}-hint`}>{t.answerHint}</p>
          <textarea
            id={fieldId}
            ref={textareaRef}
            className="hw-textarea"
            dir="auto"
            rows={4}
            maxLength={MAX_ANSWER}
            value={answer}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={`${fieldId}-hint${error ? ` ${fieldId}-error` : ''}`}
            onChange={(e) => { setAnswer(e.target.value); if (error && e.target.value.trim()) setError(false); }}
          />
          {error && <p className="hw-field-error" id={`${fieldId}-error`} role="alert">{t.answerRequired}</p>}
          <div className="homework-actions">
            <button type="button" className="hw-secondary-btn" onClick={() => { setEditing(false); setError(false); setAnswer(submission?.answer || ''); }}>
              {t.cancel}
            </button>
            <button type="button" className="hw-primary-btn" onClick={handIn}>
              <Send size={18} strokeWidth={1.75} className="hw-sys-dir-icon" aria-hidden="true" />
              {status === 'todo' ? t.handIn : t.saveChanges}
              {status === 'todo' && (
                <span className="hw-points">
                  <StarMark size={14} />
                  <bdi dir="ltr">+{POINT_VALUES.PRACTICE_SESSION}</bdi>
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {submission && !editing && (
        <div className="hw-submission">
          <div className="hw-submission-head">
            <span className="hw-field-label">{t.yourAnswer}</span>
            <span className="hw-submission-date">{t.handedInOn(formatDay(submission.completedAt, language))}</span>
          </div>
          <p className="hw-answer-text" dir="auto">{submission.answer || t.noAnswerText}</p>
          {status === 'submitted' && (
            <button type="button" className="hw-link-btn" onClick={() => { playClickSound(); setAnswer(submission.answer || ''); setEditing(true); }}>
              <PenLine size={16} strokeWidth={1.75} aria-hidden="true" />
              {t.editAnswer}
            </button>
          )}
        </div>
      )}

      {status === 'reviewed' && (
        <div className="hw-feedback-box">
          <div className="hw-feedback-head">
            <span className="hw-field-label">{t.teacherSays}</span>
            <Stars count={submission.stars || 1} label={t.starLabels[(submission.stars || 1) - 1]} />
            <span className="hw-star-label">{t.starLabels[(submission.stars || 1) - 1]}</span>
          </div>
          {submission.feedback && <p className="hw-feedback-text" dir="auto">{submission.feedback}</p>}
        </div>
      )}
    </motion.article>
  );
};

/* ---------------------------------------------------------------------------
   Teacher: set it, see who handed it in, reply
   --------------------------------------------------------------------------- */
const ReviewRow = ({ hw, student, submission, language, t, onReview }) => {
  const [editing, setEditing] = useState(!submission.reviewedAt);
  const [feedback, setFeedback] = useState(submission.feedback || '');
  const [stars, setStars] = useState(submission.stars || 2);
  const fieldId = `hw-fb-${hw.id}-${student.email.replace(/[^a-z0-9]/gi, '')}`;

  const send = () => {
    onReview(hw, student.email, { feedback, stars });
    setEditing(false);
  };

  return (
    <li className="hw-review-row">
      <div className="hw-review-head">
        <span className="hw-review-name"><User size={16} strokeWidth={1.75} aria-hidden="true" /><bdi>{student.name}</bdi></span>
        <span className="hw-submission-date">{t.handedInOn(formatDay(submission.completedAt, language))}</span>
      </div>
      <p className="hw-answer-text" dir="auto">{submission.answer || t.noAnswerText}</p>

      {editing ? (
        <div className="hw-review-form">
          <fieldset className="hw-star-picker">
            <legend className="hw-field-label">{t.stars}</legend>
            {[1, 2, 3].map((n) => (
              <label key={n} className={`hw-star-option ${stars === n ? 'is-selected' : ''}`}>
                <input type="radio" name={`${fieldId}-stars`} value={n} checked={stars === n} onChange={() => setStars(n)} />
                <Stars count={n} label={t.starLabels[n - 1]} />
                <span>{t.starLabels[n - 1]}</span>
              </label>
            ))}
          </fieldset>
          <label htmlFor={fieldId} className="hw-field-label">{t.feedback}</label>
          <textarea
            id={fieldId}
            className="hw-textarea"
            dir="auto"
            rows={2}
            maxLength={400}
            placeholder={t.feedbackHint}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
          />
          <div className="homework-actions">
            <button type="button" className="hw-primary-btn" onClick={send}>
              <Send size={16} strokeWidth={1.75} className="hw-sys-dir-icon" aria-hidden="true" />
              {t.sendFeedback}
            </button>
          </div>
        </div>
      ) : (
        <div className="hw-feedback-box is-teacher">
          <div className="hw-feedback-head">
            <span className="hw-feedback-sent"><Check size={16} strokeWidth={2} aria-hidden="true" />{t.feedbackSent}</span>
            <Stars count={submission.stars || 1} label={t.starLabels[(submission.stars || 1) - 1]} />
          </div>
          {submission.feedback && <p className="hw-feedback-text" dir="auto">{submission.feedback}</p>}
          <button type="button" className="hw-link-btn" onClick={() => setEditing(true)}>
            <PenLine size={16} strokeWidth={1.75} aria-hidden="true" />
            {t.editFeedback}
          </button>
        </div>
      )}
    </li>
  );
};

const TeacherHomeworkCard = ({ hw, users, teacherClasses, language, t, onReview, onDelete, index }) => {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const roster = rosterFor(hw, users, teacherClasses);
  const submissions = hw.completions || [];
  const handedEmails = submissions.map((c) => (c.studentEmail || '').toLowerCase());
  const waiting = roster.filter((s) => !handedEmails.includes(s.email));
  const toReview = submissions.filter((c) => !c.reviewedAt).length;
  const total = Math.max(roster.length, submissions.length);
  const classLabel = hw.classId
    ? t.assignedClass(teacherClasses.find((c) => c.id === hw.classId)?.name || hw.className || '')
    : hw.assignedTo === 'all' ? t.assignedAll : nameOf(hw.assignedTo, users);

  return (
    <motion.article
      className="homework-card is-teacher"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index, 5) * 0.03 }}
      aria-labelledby={`hw-title-${hw.id}`}
    >
      <div className="homework-card-header">
        <h3 id={`hw-title-${hw.id}`}><bdi>{hw.title}</bdi></h3>
        {toReview > 0 && <span className="homework-status is-review">{t.toReview(toReview)}</span>}
      </div>
      <p className="homework-description" dir="auto">{hw.description}</p>
      <div className="homework-meta">
        <DueLine dueDate={hw.dueDate} language={language} t={t} done={false} />
        <span className="hw-meta-item"><Users size={16} strokeWidth={1.75} aria-hidden="true" /><bdi>{classLabel}</bdi></span>
        <span className="hw-meta-item hw-progress-label">
          <Check size={16} strokeWidth={1.75} aria-hidden="true" />
          {total === 0 ? t.noStudents : t.progress(submissions.length, total)}
        </span>
      </div>

      <div className="homework-actions">
        {!confirming ? (
          <>
            <button type="button" className="hw-danger-btn" onClick={() => { playClickSound(); setConfirming(true); }}>
              <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
              {t.delete}
            </button>
            <button
              type="button"
              className={toReview > 0 ? 'hw-primary-btn' : 'hw-secondary-btn'}
              aria-expanded={open}
              onClick={() => { playClickSound(); setOpen((value) => !value); }}
            >
              <MessageSquare size={16} strokeWidth={1.75} aria-hidden="true" />
              {open ? t.hideAnswers : t.review}
            </button>
          </>
        ) : (
          <div className="hw-confirm" role="alertdialog" aria-label={t.confirmDelete}>
            <span>{t.confirmDelete}</span>
            <button type="button" className="hw-secondary-btn" onClick={() => setConfirming(false)} autoFocus>{t.keep}</button>
            <button type="button" className="hw-danger-btn is-solid" onClick={() => onDelete(hw)}>{t.yesDelete}</button>
          </div>
        )}
      </div>

      {open && (
        <div className="hw-review">
          {submissions.length === 0 ? (
            <p className="hw-review-empty">{t.noAnswersYet}</p>
          ) : (
            <ul className="hw-review-list">
              {submissions.map((submission) => {
                const email = (submission.studentEmail || '').toLowerCase();
                return (
                  <ReviewRow
                    key={email}
                    hw={hw}
                    student={{ email, name: nameOf(email, users, submission.studentName) }}
                    submission={submission}
                    language={language}
                    t={t}
                    onReview={onReview}
                  />
                );
              })}
            </ul>
          )}
          {waiting.length > 0 && (
            <p className="hw-waiting">
              <span className="hw-field-label">{t.stillToHandIn}:</span>{' '}
              {waiting.map((s, i) => (
                <React.Fragment key={s.email}>{i > 0 && (language === 'ar' ? '، ' : ', ')}<bdi>{s.name}</bdi></React.Fragment>
              ))}
            </p>
          )}
        </div>
      )}
    </motion.article>
  );
};

/* ---------------------------------------------------------------------------
   The screen
   --------------------------------------------------------------------------- */
const HomeworkSystem = ({ userEmail, userRole, language = 'en', onClose }) => {
  const t = TEXT[language] || TEXT.en;
  const ar = language === 'ar';
  const role = userRole === 'teacher' || userRole === 'parent' ? userRole : 'student';
  const email = (userEmail || '').toLowerCase();

  const [allHomework, setAllHomework] = useState(readHomework);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [filter, setFilter] = useState('all'); // 'all' | 'todo' | 'done'
  const [celebration, setCelebration] = useState({ show: false, message: '' });
  const createBtnRef = useRef(null);

  const users = useMemo(readUsers, [allHomework]);
  const teacherClasses = useMemo(() => (role === 'teacher' && email ? getTeacherClasses(email) : []), [role, email]);
  const studentClassIds = useMemo(() => (role === 'student' && email ? getStudentClasses(email).map((c) => c.id) : []), [role, email]);
  const children = useMemo(() => {
    if (role !== 'parent' || !email) return [];
    const data = getParentData(email);
    return (data?.children || []).map((c) => ({ email: (c.email || '').toLowerCase(), name: nameOf(c.email, users, c.name) }));
  }, [role, email, users]);

  // Another tab (or the teacher on this device) may change homework.
  useEffect(() => {
    const onStorage = (event) => { if (event.key === 'stellar_homework') setAllHomework(readHomework()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const save = useCallback((next) => {
    writeHomework(next);
    setAllHomework(next);
  }, []);

  const handleCreate = (data) => {
    const teacher = { email, name: users[email]?.name || '' };
    save(createHomework(readHomework(), data, teacher));
    playClickSound();
    setShowCreateModal(false);
    setTimeout(() => createBtnRef.current?.focus(), 0);
  };

  const handleSubmit = (hw, answer) => {
    const firstTime = studentStatus(hw, email) === 'todo';
    save(submitHomework(readHomework(), hw.id, { email, name: users[email]?.name || '' }, answer));
    if (firstTime) {
      awardPoints(email, 'PRACTICE_SESSION');
      setCelebration({ show: true, message: t.handedInPopup });
    } else {
      playClickSound();
    }
  };

  const handleReview = (hw, studentEmail, review) => {
    save(reviewSubmission(readHomework(), hw.id, studentEmail, review));
    playClickSound();
  };

  const handleDelete = (hw) => {
    save(deleteHomework(readHomework(), hw.id));
    playClickSound();
  };

  // ---- what this person sees ----
  const mine = role === 'teacher'
    ? sortByDue(homeworkForTeacher(allHomework, email))
    : sortByDue(homeworkForStudent(allHomework, email, studentClassIds));

  const statusMatches = (hw, who) => {
    const status = studentStatus(hw, who);
    if (filter === 'todo') return status === 'todo';
    if (filter === 'done') return status !== 'todo';
    return true;
  };

  const studentList = mine.filter((hw) => statusMatches(hw, email));
  const toDoCount = role === 'student' ? mine.filter((hw) => studentStatus(hw, email) === 'todo').length : 0;

  const filters = role === 'teacher' ? null : (
    <div className="homework-filters" role="group" aria-label={ar ? 'تصفية الواجبات' : 'Filter homework'}>
      {[
        { id: 'all', label: t.all },
        { id: 'todo', label: t.todo },
        { id: 'done', label: t.handedIn }
      ].map((f) => (
        <button
          key={f.id}
          type="button"
          aria-pressed={filter === f.id}
          className={`filter-btn ${filter === f.id ? 'active' : ''}`}
          onClick={() => { playClickSound(); setFilter(f.id); }}
        >
          {f.label}
        </button>
      ))}
    </div>
  );

  const emptyState = (title, hint, action) => (
    <div className="no-homework">
      <div className="no-homework-icon" aria-hidden="true">
        <ClipboardList size={24} strokeWidth={1.75} />
      </div>
      <p className="no-homework-title">{title}</p>
      {hint && <p className="no-homework-hint">{hint}</p>}
      {action}
    </div>
  );

  const renderStudent = () => {
    if (mine.length === 0) {
      return emptyState(t.noHomework, t.noHomeworkHint, (
        <button type="button" className="hw-secondary-btn" onClick={onClose}>{t.backHome}</button>
      ));
    }
    if (studentList.length === 0) {
      return emptyState(
        filter === 'todo' ? t.nothingTodo : t.nothingHanded,
        filter === 'todo' ? t.nothingTodoHint : t.nothingHandedHint,
        <button type="button" className="hw-secondary-btn" onClick={() => setFilter('all')}>{t.showAll}</button>
      );
    }
    return studentList.map((hw, index) => (
      <StudentHomeworkCard
        key={hw.id}
        hw={hw}
        index={index}
        userEmail={email}
        users={users}
        language={language}
        t={t}
        onSubmit={handleSubmit}
      />
    ));
  };

  const renderTeacher = () => {
    if (mine.length === 0) {
      return emptyState(t.teacherEmpty, t.teacherEmptyHint, (
        <button type="button" className="hw-primary-btn" onClick={() => { playClickSound(); setShowCreateModal(true); }}>
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          {t.createHomework}
        </button>
      ));
    }
    return mine.map((hw, index) => (
      <TeacherHomeworkCard
        key={hw.id}
        hw={hw}
        index={index}
        users={users}
        teacherClasses={teacherClasses}
        language={language}
        t={t}
        onReview={handleReview}
        onDelete={handleDelete}
      />
    ));
  };

  const renderParent = () => {
    if (children.length === 0) {
      return emptyState(t.parentNoChildren, t.parentNoChildrenHint, (
        <button type="button" className="hw-secondary-btn" onClick={onClose}>{t.backHome}</button>
      ));
    }
    return children.map((child) => {
      const childClassIds = getStudentClasses(child.email).map((c) => c.id);
      const list = sortByDue(homeworkForStudent(allHomework, child.email, childClassIds))
        .filter((hw) => statusMatches(hw, child.email));
      return (
        <section key={child.email} className="hw-child-section" aria-labelledby={`hw-child-${child.email}`}>
          <h3 className="hw-child-name" id={`hw-child-${child.email}`}>
            <User size={18} strokeWidth={1.75} aria-hidden="true" />
            <bdi>{child.name}</bdi>
          </h3>
          {list.length === 0 ? (
            <p className="hw-review-empty">{t.parentChildEmpty(child.name)}</p>
          ) : list.map((hw, index) => {
            const status = studentStatus(hw, child.email);
            const submission = submissionOf(hw, child.email);
            return (
              <motion.article
                key={hw.id}
                className={`homework-card is-${status} is-readonly`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(index, 5) * 0.03 }}
              >
                <div className="homework-card-header">
                  <h4><bdi>{hw.title}</bdi></h4>
                  <StatusPill status={status} t={t} />
                </div>
                <p className="homework-description" dir="auto">{hw.description}</p>
                <div className="homework-meta">
                  <DueLine dueDate={hw.dueDate} language={language} t={t} done={status !== 'todo'} />
                  <span className="hw-meta-item"><User size={16} strokeWidth={1.75} aria-hidden="true" />{t.from} <bdi>{nameOf(hw.createdBy, users, hw.createdByName)}</bdi></span>
                </div>
                {submission && (
                  <div className="hw-submission">
                    <div className="hw-submission-head">
                      <span className="hw-field-label">{t.answer}</span>
                      <span className="hw-submission-date">{t.handedInOn(formatDay(submission.completedAt, language))}</span>
                    </div>
                    <p className="hw-answer-text" dir="auto">{submission.answer || t.noAnswerText}</p>
                  </div>
                )}
                {status === 'reviewed' && (
                  <div className="hw-feedback-box">
                    <div className="hw-feedback-head">
                      <span className="hw-field-label">{t.teacherFeedback}</span>
                      <Stars count={submission.stars || 1} label={t.starLabels[(submission.stars || 1) - 1]} />
                      <span className="hw-star-label">{t.starLabels[(submission.stars || 1) - 1]}</span>
                    </div>
                    {submission.feedback && <p className="hw-feedback-text" dir="auto">{submission.feedback}</p>}
                  </div>
                )}
              </motion.article>
            );
          })}
        </section>
      );
    });
  };

  return (
    <motion.div
      className="homework-system-container"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="homework-system-page">
        <div className="homework-system-header">
          <div className="header-left">
            <button type="button" className="back-button" onClick={onClose}>
              <ChevronLeft size={18} strokeWidth={1.75} className="hw-sys-dir-icon" aria-hidden="true" />
              {t.back}
            </button>
            <h2>{t.title}</h2>
          </div>
          {role === 'student' && mine.length > 0 && (
            <span className={`hw-count-chip ${toDoCount === 0 ? 'is-clear' : ''}`}>
              {toDoCount === 0
                ? <><StarMark size={16} />{ar ? 'سلّمت كل شيء' : 'All handed in'}</>
                : <><Clock size={16} strokeWidth={1.75} aria-hidden="true" />{t.toDoCount(toDoCount)}</>}
            </span>
          )}
        </div>

        {role === 'parent' && <p className="hw-parent-intro">{t.parentIntro}</p>}

        {(role === 'teacher' ? mine.length > 0 : (role === 'parent' ? children.length > 0 : mine.length > 0)) && (
          <div className="homework-system-actions">
            {role === 'teacher' && (
              <button
                ref={createBtnRef}
                type="button"
                className="create-homework-btn"
                onClick={() => { playClickSound(); setShowCreateModal(true); }}
              >
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                {t.createHomework}
              </button>
            )}
            {filters}
          </div>
        )}

        <div className="homework-list">
          {role === 'teacher' ? renderTeacher() : role === 'parent' ? renderParent() : renderStudent()}
        </div>
      </div>

      <AnimatePresence>
        {showCreateModal && (
          <CreateHomeworkModal
            onClose={() => { setShowCreateModal(false); setTimeout(() => createBtnRef.current?.focus(), 0); }}
            onCreate={handleCreate}
            classes={teacherClasses}
            language={language}
            t={t}
          />
        )}
      </AnimatePresence>

      <CelebrationPopup
        show={celebration.show}
        message={celebration.message || undefined}
        language={language}
        userEmail={email}
        onClose={() => setCelebration((current) => ({ ...current, show: false }))}
      />
    </motion.div>
  );
};

const CreateHomeworkModal = ({ onClose, onCreate, classes, language, t }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assignTo, setAssignTo] = useState('all');
  const [errors, setErrors] = useState({});
  const [tried, setTried] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    const first = dialogRef.current?.querySelector('input');
    first?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Once the teacher has tried to save, problems update as they type.
  useEffect(() => {
    if (tried) setErrors(validateHomework({ title, description, dueDate }));
  }, [tried, title, description, dueDate]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const found = validateHomework({ title, description, dueDate });
    setTried(true);
    setErrors(found);
    const firstBad = ['title', 'description', 'dueDate'].find((field) => found[field]);
    if (firstBad) {
      dialogRef.current?.querySelector(`[data-field="${firstBad}"]`)?.focus();
      return;
    }
    const cls = classes.find((c) => c.id === assignTo);
    onCreate({
      title,
      description,
      dueDate,
      assignedTo: cls ? 'class' : 'all',
      ...(cls ? {
        classId: cls.id,
        className: cls.name,
        assignedToGroup: (cls.students || []).map((s) => (typeof s === 'string' ? s : s.email)).filter(Boolean)
      } : {})
    });
  };

  const errorText = (field) => (errors[field] ? t.errors[field][errors[field]] : null);

  return (
    <motion.div
      className="create-homework-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.form
        ref={dialogRef}
        className="create-homework-modal"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="hw-create-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        noValidate
      >
        <div className="hw-modal-head">
          <h3 id="hw-create-title">{t.createNew}</h3>
          <button type="button" className="hw-icon-btn" onClick={onClose} aria-label={t.cancel}>
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="form-group">
          <label htmlFor="hw-create-name">{t.fTitle}</label>
          <input
            id="hw-create-name"
            data-field="title"
            type="text"
            dir="auto"
            maxLength={MAX_TITLE + 20}
            value={title}
            aria-invalid={errors.title ? 'true' : undefined}
            aria-describedby={errors.title ? 'hw-create-name-error' : undefined}
            onChange={(e) => setTitle(e.target.value)}
          />
          {errorText('title') && <p className="hw-field-error" id="hw-create-name-error">{errorText('title')}</p>}
        </div>

        <div className="form-group">
          <label htmlFor="hw-create-desc">{t.fDescription}</label>
          <textarea
            id="hw-create-desc"
            data-field="description"
            dir="auto"
            rows="4"
            maxLength={MAX_DESCRIPTION + 50}
            value={description}
            aria-invalid={errors.description ? 'true' : undefined}
            aria-describedby={errors.description ? 'hw-create-desc-error' : undefined}
            onChange={(e) => setDescription(e.target.value)}
          />
          {errorText('description') && <p className="hw-field-error" id="hw-create-desc-error">{errorText('description')}</p>}
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="hw-create-due">{t.fDue}</label>
            <input
              id="hw-create-due"
              data-field="dueDate"
              type="date"
              min={todayISO()}
              value={dueDate}
              aria-invalid={errors.dueDate ? 'true' : undefined}
              aria-describedby={errors.dueDate ? 'hw-create-due-error' : undefined}
              onChange={(e) => setDueDate(e.target.value)}
            />
            {errorText('dueDate') && <p className="hw-field-error" id="hw-create-due-error">{errorText('dueDate')}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="hw-create-assign">{t.fAssign}</label>
            <select id="hw-create-assign" value={assignTo} onChange={(e) => setAssignTo(e.target.value)}>
              <option value="all">{t.assignedAll}</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>{t.assignedClass(cls.name)}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="cancel-btn" onClick={onClose}>{t.cancel}</button>
          <button type="submit" className="create-btn">{t.create}</button>
        </div>
      </motion.form>
    </motion.div>
  );
};

export default HomeworkSystem;
