import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { X, Download, Users, Lightbulb, Check, Sprout } from 'lucide-react';
import StarMark from './StarMark';
import { playClickSound } from '../utils/soundEffects';
import { toast } from '../hooks/useToast';
import { getParentData } from '../utils/parentTrackingUtils';
import { getTeacherClasses } from '../utils/teacherUtils';
import {
  getLearnerSnapshot,
  getLearnerAdvice,
  getLearnerStatus,
  translateQuizName,
  quizDate,
  quizzesInPeriod,
  averageScore,
  TOPIC_NAMES
} from '../utils/learnerSnapshot';
import { generateLearningRecommendations } from '../utils/improvementAnalysisUtils';
import './StudentProgressReport.css';

const readJSON = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
};

/* The lesson colours used on every topic bar in the app */
const TOPIC_COLORS = { alphabet: '#8b5cf6', colors: '#ec4899', words: '#10b981', sentences: '#0ea5e9' };

// A percentage inside Arabic text, isolated so it reads "50%" and not "%50"
const pct = (n) => `⁦${n}%⁩`;

/**
 * Who this viewer can report on: a student sees themselves, a parent their
 * linked children, a teacher every student enrolled in their classes.
 */
export const getReportSubjects = (viewerEmail) => {
  if (!viewerEmail) return [];
  const users = readJSON('stellar_users', {});
  const viewer = users[viewerEmail.toLowerCase()];
  const nameOf = (email, fallback) => users[email.toLowerCase()]?.name || fallback || email;

  if (viewer?.role === 'parent') {
    return (getParentData(viewerEmail)?.children || [])
      .map(child => ({ email: child.email, name: nameOf(child.email, child.name) }));
  }

  if (viewer?.role === 'teacher') {
    const seen = new Map();
    getTeacherClasses(viewerEmail).forEach(cls => {
      (cls.students || []).forEach(student => {
        const email = (student.email || '').toLowerCase();
        if (email && !seen.has(email)) seen.set(email, { email, name: nameOf(email, student.name) });
      });
    });
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  return [{ email: viewerEmail, name: nameOf(viewerEmail) }];
};

const STRINGS = {
  en: {
    locale: 'en-GB',
    title: 'Progress report',
    download: 'Download report',
    student: 'Student',
    noStudents: 'No students to report on yet',
    noStudentsHint: 'Parents: link a child from the parent dashboard. Teachers: add students to a class from the teacher dashboard. Their reports will appear here.',
    noStudentsTeacher: 'Add students to one of your classes, and a report for each of them appears here.',
    noStudentsParent: 'Link your child to your account, and their report appears here.',
    openTeacher: 'Open teacher dashboard',
    openParent: 'Add a child',
    close: 'Close',
    timeRange: 'Period',
    week: 'This week',
    month: 'This month',
    all: 'All time',
    overview: 'Overview',
    daysLearning: 'Days learning',
    lessonsCompleted: 'Topics finished',
    quizzesTaken: 'Tests taken',
    avgScore: 'Average score',
    streak: 'Streak',
    achievements: 'Badges earned',
    points: 'Points',
    topicsProgress: 'Topics',
    ofFour: 'of 4',
    day: 'day',
    days: 'days',
    strengths: 'Going well',
    areasToImprove: 'To practice',
    recommendations: 'What to do next',
    recentTests: 'Recent tests',
    noStrengths: 'Strengths appear as lessons and tests are finished',
    noWeaknesses: 'Nothing needs extra practice right now',
    noTests: { week: 'No tests this week', month: 'No tests this month', all: 'No tests yet' },
    status: {
      new: 'Not started yet',
      active: 'Learning regularly',
      quiet: 'A few quiet days',
      away: 'Not learning lately'
    },
    lastVisit: (d) => (d === 0 ? 'Last visit today' : d === 1 ? 'Last visit yesterday' : `Last visit ${d} days ago`),
    topic: (id) => TOPIC_NAMES.en[id] || id,
    list: (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`),
    advice: {
      testsGreat: ({ avg }) => `Recent tests average ${avg}%`,
      topicsDone: ({ names }) => `Finished ${names}`,
      streak: ({ days }) => `Learned ${days} days in a row`,
      badges: ({ count }) => `${count} badges earned`,
      testsHard: ({ avg, name }) => `Recent tests average ${avg}%: ${name} needs another look`,
      away: ({ days }) => `No learning for ${days} days`
    },
    reportDate: 'Report date',
    studentName: 'Student',
    generatedBy: 'Made with Stellar',
    downloaded: 'Report downloaded',
    downloadFailed: 'Could not make the report'
  },
  ar: {
    locale: 'ar-u-nu-latn',
    title: 'تقرير التقدم',
    download: 'تحميل التقرير',
    student: 'الطالب',
    noStudents: 'لا يوجد طلاب لعرض تقاريرهم بعد',
    noStudentsHint: 'لأولياء الأمور: اربط طفلك من لوحة ولي الأمر. للمعلمين: أضف طلابًا إلى صف من لوحة المعلم. ستظهر تقاريرهم هنا.',
    noStudentsTeacher: 'أضف طلابًا إلى أحد صفوفك، وسيظهر هنا تقرير لكل منهم.',
    noStudentsParent: 'اربط طفلك بحسابك، وسيظهر تقريره هنا.',
    openTeacher: 'فتح لوحة المعلم',
    openParent: 'إضافة طفل',
    close: 'إغلاق',
    timeRange: 'الفترة',
    week: 'هذا الأسبوع',
    month: 'هذا الشهر',
    all: 'كل الأوقات',
    overview: 'نظرة عامة',
    daysLearning: 'أيام التعلّم',
    lessonsCompleted: 'المواضيع المكتملة',
    quizzesTaken: 'الاختبارات',
    avgScore: 'متوسط الدرجة',
    streak: 'أيام متتالية',
    achievements: 'الشارات',
    points: 'النقاط',
    topicsProgress: 'المواضيع',
    ofFour: 'من 4',
    day: 'يوم',
    days: 'أيام',
    strengths: 'ما يسير جيدًا',
    areasToImprove: 'ما يحتاج إلى تدريب',
    recommendations: 'الخطوة التالية',
    recentTests: 'آخر الاختبارات',
    noStrengths: 'تظهر نقاط القوة مع إنهاء الدروس والاختبارات',
    noWeaknesses: 'لا شيء يحتاج إلى تدريب إضافي الآن',
    noTests: { week: 'لا اختبارات هذا الأسبوع', month: 'لا اختبارات هذا الشهر', all: 'لا اختبارات بعد' },
    status: {
      new: 'لم يبدأ بعد',
      active: 'يتعلّم بانتظام',
      quiet: 'بضعة أيام هادئة',
      away: 'لم يتعلّم مؤخرًا'
    },
    lastVisit: (d) => (d === 0 ? 'آخر زيارة اليوم' : d === 1 ? 'آخر زيارة أمس'
      : d === 2 ? 'آخر زيارة قبل يومين' : d <= 10 ? `آخر زيارة قبل ${d} أيام` : `آخر زيارة قبل ${d} يومًا`),
    topic: (id) => TOPIC_NAMES.ar[id] || id,
    list: (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join('، ')} و${items[items.length - 1]}`),
    advice: {
      testsGreat: ({ avg }) => `متوسط آخر الاختبارات ${pct(avg)}`,
      topicsDone: ({ names }) => `أنهى ${names}`,
      streak: ({ days }) => (days <= 10 ? `تعلّم ${days} أيام متتالية` : `تعلّم ${days} يومًا متتاليًا`),
      badges: ({ count }) => `${count} ${count <= 10 ? 'شارات' : 'شارة'}`,
      testsHard: ({ avg, name }) => `متوسط آخر الاختبارات ${pct(avg)}: ${name} يحتاج إلى مراجعة`,
      away: ({ days }) => (days <= 10 ? `لا تعلّم منذ ${days} أيام` : `لا تعلّم منذ ${days} يومًا`)
    },
    reportDate: 'تاريخ التقرير',
    studentName: 'الطالب',
    generatedBy: 'أُعدّ باستخدام مميّز',
    downloaded: 'تم تحميل التقرير',
    downloadFailed: 'تعذّر إعداد التقرير'
  }
};

const StudentProgressReport = ({ userEmail, language = 'en', onClose, onNavigate = null, initialEmail = null }) => {
  const t = STRINGS[language] || STRINGS.en;
  const [timeRange, setTimeRange] = useState('month'); // 'week', 'month', 'all'
  const [isGenerating, setIsGenerating] = useState(false);
  const [subjects] = useState(() => getReportSubjects(userEmail));
  const [subjectEmail, setSubjectEmail] = useState(() => {
    const wanted = initialEmail && subjects.find((s) => s.email.toLowerCase() === initialEmail.toLowerCase());
    return wanted ? wanted.email : (subjects[0]?.email || null);
  });
  const [tick, setTick] = useState(0);
  const closeRef = useRef(null);
  const [viewerRole] = useState(() => readJSON('stellar_users', {})[(userEmail || '').toLowerCase()]?.role || null);

  // Escape closes, like every other dialog in the app; focus starts on Close
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // A light refresh so a report left open keeps up with the learner
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 15000);
    return () => clearInterval(id);
  }, []);

  const snap = useMemo(
    () => (subjectEmail ? getLearnerSnapshot(subjectEmail) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subjectEmail, tick]
  );

  const subjectName = subjects.find((s) => s.email === subjectEmail)?.name || subjectEmail || '';
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  const shell = (children, extraClass = '') => (
    <motion.div
      className="student-progress-report-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      dir={dir}
    >
      <motion.div
        className={`student-progress-report-modal ${extraClass}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="spr-title"
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </motion.div>
    </motion.div>
  );

  const header = (
    <div className="report-header">
      <div className="report-heading">
        <h2 id="spr-title">{t.title}</h2>
        {snap && <p className="report-subject"><bdi>{subjectName}</bdi></p>}
      </div>
      <button type="button" ref={closeRef} className="close-btn" onClick={onClose} aria-label={t.close}>
        <X size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );

  if (!subjectEmail || !snap) {
    return shell(
      <>
        {header}
        <div className="report-empty">
          <div className="report-empty-icon" aria-hidden="true"><Users size={20} strokeWidth={1.75} /></div>
          <h3>{t.noStudents}</h3>
          <p>{viewerRole === 'teacher' ? t.noStudentsTeacher : viewerRole === 'parent' ? t.noStudentsParent : t.noStudentsHint}</p>
          {onNavigate && (viewerRole === 'teacher' || viewerRole === 'parent') && (
            <button
              type="button"
              className="download-btn report-empty-action"
              onClick={() => onNavigate(viewerRole === 'teacher' ? 'teacherdashboard' : 'parentdashboard')}
            >
              {viewerRole === 'teacher' ? t.openTeacher : t.openParent}
            </button>
          )}
        </div>
      </>,
      'report-empty-modal'
    );
  }

  /* ---- figures for the chosen period ---- */
  const periodTests = quizzesInPeriod(snap.quizzes, timeRange);
  const avg = averageScore(periodTests);
  const status = getLearnerStatus(snap);
  const advice = getLearnerAdvice(snap);
  const recommendations = generateLearningRecommendations(null, { email: snap.email }, language, snap);
  const nameOf = (id) => t.topic(id);
  const say = (item) => {
    const fn = t.advice[item.key];
    return fn ? fn({
      ...item,
      name: item.topic ? nameOf(item.topic) : '',
      names: item.topics ? t.list(item.topics.map(nameOf)) : ''
    }) : '';
  };
  const strengths = advice.strengths.map(say).filter(Boolean);
  const practise = advice.practise.map(say).filter(Boolean);
  const dayWord = (n) => {
    if (language !== 'ar') return n === 1 ? t.day : t.days;
    return n === 1 ? 'يوم' : n === 2 ? 'يومان' : n <= 10 ? 'أيام' : 'يومًا';
  };
  const fmtDate = (ms, opts) => new Date(ms).toLocaleDateString(t.locale, opts || { day: 'numeric', month: 'short', year: 'numeric' });

  const generateReport = () => {
    playClickSound();
    setIsGenerating(true);
    try {
      const line = '========================================';
      const reportDate = new Date().toLocaleDateString(t.locale, { year: 'numeric', month: 'long', day: 'numeric' });
      const section = (title, rows) => [line, title, line, '', ...rows, ''].join('\n');
      const text = [
        line, t.title, line, '',
        `${t.studentName}: ${subjectName}`,
        `${t.reportDate}: ${reportDate}`,
        `${t.timeRange}: ${t[timeRange]}`,
        `${t.status[status]}${snap.idleDays !== null && status !== 'new' ? ` · ${t.lastVisit(snap.idleDays)}` : ''}`,
        '',
        section(t.overview, [
          `${t.daysLearning}: ${snap.daysLearned}`,
          `${t.lessonsCompleted}: ${snap.topicsDone} ${t.ofFour}`,
          `${t.quizzesTaken}: ${periodTests.length}`,
          `${t.avgScore}: ${avg === null ? '—' : `${avg}%`}`,
          `${t.streak}: ${snap.currentStreak} ${dayWord(snap.currentStreak)}`,
          `${t.achievements}: ${snap.badges.length}`,
          `${t.points}: ${snap.points}`
        ]),
        section(t.topicsProgress, snap.topics.map((topic) => `${nameOf(topic.id)}: ${topic.percent}%`)),
        section(t.strengths, strengths.length ? strengths.map((s) => `• ${s}`) : [t.noStrengths]),
        section(t.areasToImprove, practise.length ? practise.map((s) => `• ${s}`) : [t.noWeaknesses]),
        section(t.recommendations, recommendations.map((r, i) => `${i + 1}. ${r.title}: ${r.description}`)),
        section(t.recentTests, periodTests.length
          ? periodTests.slice(0, 10).map((q) => `${fmtDate(quizDate(q))} · ${translateQuizName(q.quizName, language)} · ${q.score || 0}%`)
          : [t.noTests[timeRange]]),
        line, t.generatedBy, line
      ].join('\n')
        // Plain-text files have no direction; drop the isolates used on screen
        .replace(/[⁦-⁩]/g, '');

      // A byte-order mark so Arabic opens correctly in every text editor
      const blob = new Blob(['﻿', text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeName = subjectName.replace(/[\\/:*?"<>|]+/g, '').trim().replace(/\s+/g, '-') || 'student';
      link.href = url;
      link.download = `progress-report-${safeName}-${new Date().toISOString().slice(0, 10)}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(t.downloaded);
    } catch (error) {
      console.error('Error generating report:', error);
      toast.error(t.downloadFailed);
    } finally {
      setIsGenerating(false);
    }
  };

  const periods = ['week', 'month', 'all'];

  return shell(
    <>
      {header}

      <div className="report-controls">
        {subjects.length > 1 && (
          <label className="report-student-picker">
            <span>{t.student}</span>
            <select
              value={subjectEmail}
              onChange={(event) => {
                playClickSound();
                setSubjectEmail(event.target.value);
              }}
            >
              {subjects.map(subject => (
                <option key={subject.email} value={subject.email}>{subject.name}</option>
              ))}
            </select>
          </label>
        )}
        <div className="time-range-selector">
          <span className="report-sr-label" id="report-range-label">{t.timeRange}</span>
          <div className="range-buttons" role="radiogroup" aria-labelledby="report-range-label">
            {periods.map((range, i) => (
              <button
                key={range}
                type="button"
                role="radio"
                aria-checked={timeRange === range}
                tabIndex={timeRange === range ? 0 : -1}
                className={`range-btn ${timeRange === range ? 'active' : ''}`}
                onClick={() => {
                  playClickSound();
                  setTimeRange(range);
                }}
                onKeyDown={(e) => {
                  const fwd = language === 'ar' ? 'ArrowLeft' : 'ArrowRight';
                  const back = language === 'ar' ? 'ArrowRight' : 'ArrowLeft';
                  let n = null;
                  if (e.key === fwd || e.key === 'ArrowDown') n = (i + 1) % periods.length;
                  if (e.key === back || e.key === 'ArrowUp') n = (i - 1 + periods.length) % periods.length;
                  if (n === null) return;
                  e.preventDefault();
                  setTimeRange(periods[n]);
                  const group = e.currentTarget.parentElement;
                  requestAnimationFrame(() => group?.querySelectorAll('button')[n]?.focus());
                }}
              >
                {t[range]}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="download-btn"
          onClick={generateReport}
          disabled={isGenerating}
        >
          <Download size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{t.download}</span>
        </button>
      </div>

      <div className="report-content">
        {/* How things stand, in one line */}
        <p className={`report-status ${status}`}>
          <span className="report-status-dot" aria-hidden="true" />
          <strong>{t.status[status]}</strong>
          {status !== 'new' && snap.idleDays !== null && <span className="report-status-meta">{t.lastVisit(snap.idleDays)}</span>}
        </p>

        {/* Overview */}
        <section className="report-section overview-section">
          <h3>{t.overview}</h3>
          <dl className="stats-grid">
            <div className="stat-card">
              <dt className="stat-label">{t.daysLearning}</dt>
              <dd className="stat-value">{snap.daysLearned}<span className="stat-unit">{dayWord(snap.daysLearned)}</span></dd>
            </div>
            <div className="stat-card">
              <dt className="stat-label">{t.lessonsCompleted}</dt>
              <dd className="stat-value">
                {snap.topicsDone > 0 && <StarMark size={16} className="report-star" />}
                {snap.topicsDone}<span className="stat-unit">{t.ofFour}</span>
              </dd>
            </div>
            <div className="stat-card">
              <dt className="stat-label">{t.quizzesTaken}</dt>
              <dd className="stat-value">{periodTests.length}</dd>
            </div>
            <div className="stat-card">
              <dt className="stat-label">{t.avgScore}</dt>
              <dd className="stat-value">
                {avg !== null ? <>{avg}<span className="stat-unit">%</span></> : '—'}
              </dd>
            </div>
            <div className="stat-card">
              <dt className="stat-label">{t.streak}</dt>
              <dd className="stat-value">
                {snap.currentStreak > 0 && <StarMark size={16} className="report-star" />}
                {snap.currentStreak}<span className="stat-unit">{dayWord(snap.currentStreak)}</span>
              </dd>
            </div>
            <div className="stat-card">
              <dt className="stat-label">{t.achievements}</dt>
              <dd className="stat-value">
                {snap.badges.length > 0 && <StarMark size={16} className="report-star" />}
                {snap.badges.length}
              </dd>
            </div>
          </dl>
        </section>

        {/* What to do next — the part a parent or teacher acts on */}
        <section className="report-section recommendations-section">
          <h3>{t.recommendations}</h3>
          <div className="recommendations-list">
            {recommendations.map((rec, index) => (
              <div key={index} className={`recommendation-item ${rec.priority}`}>
                <Lightbulb size={18} strokeWidth={1.75} aria-hidden="true" className="rec-icon" />
                <span className="rec-text">
                  <strong>{rec.title}</strong>
                  <span>{rec.description}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Topics */}
        <section className="report-section">
          <h3>{t.topicsProgress}</h3>
          <div className="topics-list">
            {snap.topics.map((topic) => (
              <div key={topic.id} className="topic-item">
                <div className="topic-header">
                  <span className="topic-name">{nameOf(topic.id)}</span>
                  <span className="topic-percentage">
                    {topic.percent >= 100 && <StarMark size={14} className="report-star" />}
                    {topic.percent}%
                  </span>
                </div>
                <div
                  className="topic-progress-bar"
                  role="progressbar"
                  aria-label={nameOf(topic.id)}
                  aria-valuenow={topic.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="topic-progress-fill"
                    style={{ width: `${topic.percent}%`, background: TOPIC_COLORS[topic.id] }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Going well / to practise */}
        <div className="insights-row">
          <section className="report-section half-section">
            <h3>{t.strengths}</h3>
            <div className="insights-list">
              {strengths.length > 0 ? strengths.map((text) => (
                <div key={text} className="insight-item strength">
                  <Check size={18} strokeWidth={1.75} aria-hidden="true" className="insight-icon" />
                  <span>{text}</span>
                </div>
              )) : (
                <div className="no-data-message">{t.noStrengths}</div>
              )}
            </div>
          </section>

          <section className="report-section half-section">
            <h3>{t.areasToImprove}</h3>
            <div className="insights-list">
              {practise.length > 0 ? practise.map((text) => (
                <div key={text} className="insight-item weakness">
                  <Sprout size={18} strokeWidth={1.75} aria-hidden="true" className="insight-icon" />
                  <span>{text}</span>
                </div>
              )) : (
                <div className="no-data-message">{t.noWeaknesses}</div>
              )}
            </div>
          </section>
        </div>

        {/* Recent tests in the period */}
        <section className="report-section">
          <h3>{t.recentTests}</h3>
          {periodTests.length > 0 ? (
            <ul className="report-tests">
              {periodTests.slice(0, 8).map((q, i) => (
                <li key={`${quizDate(q)}-${i}`}>
                  <span className="report-test-name"><bdi>{translateQuizName(q.quizName, language)}</bdi></span>
                  <time className="report-test-date">{fmtDate(quizDate(q), { day: 'numeric', month: 'short' })}</time>
                  <span className="report-test-score">{q.score || 0}%</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="no-data-message">{t.noTests[timeRange]}</div>
          )}
        </section>
      </div>
    </>
  );
};

export default StudentProgressReport;
