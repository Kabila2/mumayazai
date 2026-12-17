import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft, ArrowRight, FileDown, Lightbulb, Check, Sprout,
  Type, Palette, BookA, MessageSquareText, Target, PenLine
} from 'lucide-react';
import { playClickSound } from '../utils/soundEffects';
import { POINTS_CHANGED_EVENT } from '../utils/leaderboardUtils';
import { STREAK_CHANGED_EVENT } from '../utils/streakUtils';
import {
  getLearnerSnapshot,
  getLearnerAdvice,
  translateQuizName,
  quizDate,
  quizzesInPeriod,
  quizzesInPreviousPeriod,
  averageScore,
  TOPIC_NAMES
} from '../utils/learnerSnapshot';
import { SECTION_GLYPHS } from './sectionGlyphs';
import AnalyticsCharts from './AnalyticsCharts';
import StarMark from './StarMark';
import './ProgressDashboard.css';

const ICON = { size: 18, strokeWidth: 1.75, 'aria-hidden': true };

/* The lesson each next step opens: its colour, icon and soft letter are the
   same ones the home tiles and the Learn hub use for that lesson. */
const SECTION_LOOK = {
  alphabet: { accent: '#8b5cf6', Icon: Type },
  colors: { accent: '#ec4899', Icon: Palette },
  words: { accent: '#10b981', Icon: BookA },
  sentences: { accent: '#0ea5e9', Icon: MessageSquareText },
  quiz: { accent: '#6366f1', Icon: Target },
  handwriting: { accent: '#f59e0b', Icon: PenLine }
};

const DAY_MS = 24 * 60 * 60 * 1000;

// A percentage inside Arabic text, isolated so it reads "50%" and not "%50"
const pct = (n) => `\u2066${n}%\u2069`;

const translations = {
  en: {
    title: 'Progress',
    subtitle: 'How your Arabic is growing',
    back: 'Back',
    period: 'Period',
    overview: 'Overview',
    strengths: 'Going well',
    weaknesses: 'To practice',
    recommendations: 'More to try',
    daysLearning: 'Days learning',
    topicsCompleted: 'Topics finished',
    avgQuizScore: 'Average test score',
    currentStreak: 'Streak',
    totalPoints: 'Points',
    week: 'This week',
    month: 'This month',
    all: 'All time',
    daysUnit: (n) => (n === 1 ? 'day' : 'days'),
    ofTopics: 'of 4',
    allTime: 'All time',
    best: 'Best',
    dayInRow: 'Days in a row',
    noTests: 'No tests yet',
    noTestsInPeriod: { week: 'No tests this week', month: 'No tests this month', all: 'No tests yet' },
    testsOne: '1 test',
    testsMany: (n) => `${n} tests`,
    vsWeek: 'vs last week',
    vsMonth: 'vs last month',
    exportPDF: 'Export PDF',
    quizPerformance: 'Recent tests',
    takeTest: 'Take a test',
    loading: 'Loading progress',
    emptyTitle: 'Your progress starts here',
    emptyBody: 'Learn your first letter, or try a short test. Your scores, streak and points will show up on this page.',
    emptyLearn: 'Learn the first letter',
    emptyTest: 'Try a short test',
    nextKicker: 'Next step',
    excellent: 'Excellent',
    good: 'Good',
    needsWork: 'Keep practicing',
    testFallback: (n) => `Test ${n}`,
    topic: (id) => TOPIC_NAMES.en[id] || id,
    list: (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`),
    advice: {
      testsGreat: ({ avg }) => `Recent tests average ${avg}%`,
      topicsDone: ({ names }) => `${names} finished`,
      streak: ({ days }) => `${days} days in a row`,
      badges: ({ count }) => `${count} badges earned`,
      testsHard: ({ avg }) => `Recent tests average ${avg}%. Going over the lesson again will help`,
      away: ({ days }) => `${days} days since your last visit. A short lesson today brings it back`,
      start: () => 'Learn the first letter',
      continue: ({ name }) => `Continue ${name}`,
      continueMeta: ({ percent }) => `${percent}% learned`,
      reviewAll: () => 'Keep it fresh with a quick review',
      reviewAllMeta: () => 'All four topics are finished',
      review: ({ name }) => `Go over ${name} once more before the next test`,
      test: ({ name }) => `Take a short test on ${name}`,
      write: () => 'Practice writing the letters you know',
      daily: () => 'Learn a little each day to build a streak'
    },
    go: {
      start: 'Start',
      continue: 'Continue',
      reviewAll: 'Review',
      review: 'Open lesson',
      test: 'Take a test',
      write: 'Write',
      daily: 'Open lesson'
    }
  },
  ar: {
    title: 'التقدم',
    subtitle: 'كيف تنمو لغتك العربية',
    back: 'رجوع',
    period: 'الفترة',
    overview: 'نظرة عامة',
    strengths: 'ما يسير جيدًا',
    weaknesses: 'ما يحتاج إلى تدريب',
    recommendations: 'جرّب أيضًا',
    daysLearning: 'أيام التعلّم',
    topicsCompleted: 'المواضيع المكتملة',
    avgQuizScore: 'متوسط درجة الاختبار',
    currentStreak: 'أيام متتالية',
    totalPoints: 'النقاط',
    week: 'هذا الأسبوع',
    month: 'هذا الشهر',
    all: 'كل الأوقات',
    daysUnit: (n) => (n === 1 ? 'يوم' : n === 2 ? 'يومان' : n <= 10 ? 'أيام' : 'يومًا'),
    ofTopics: 'من 4',
    allTime: 'كل الأوقات',
    best: 'الأفضل',
    dayInRow: 'أيام متتالية',
    noTests: 'لا اختبارات بعد',
    noTestsInPeriod: { week: 'لا اختبارات هذا الأسبوع', month: 'لا اختبارات هذا الشهر', all: 'لا اختبارات بعد' },
    testsOne: 'اختبار واحد',
    testsMany: (n) => (n === 2 ? 'اختباران' : n <= 10 ? `${n} اختبارات` : `${n} اختبارًا`),
    vsWeek: 'مقارنة بالأسبوع الماضي',
    vsMonth: 'مقارنة بالشهر الماضي',
    exportPDF: 'تصدير PDF',
    quizPerformance: 'آخر الاختبارات',
    takeTest: 'قم باختبار',
    loading: 'جارٍ تحميل التقدم',
    emptyTitle: 'من هنا يبدأ تقدّمك',
    emptyBody: 'تعلّم أول حرف، أو جرّب اختبارًا قصيرًا. ستظهر درجاتك وأيامك المتتالية ونقاطك في هذه الصفحة.',
    emptyLearn: 'تعلّم أول حرف',
    emptyTest: 'جرّب اختبارًا قصيرًا',
    nextKicker: 'الخطوة التالية',
    excellent: 'ممتاز',
    good: 'جيد',
    needsWork: 'واصل التدريب',
    testFallback: (n) => `اختبار ${n}`,
    topic: (id) => TOPIC_NAMES.ar[id] || id,
    list: (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join('، ')} و${items[items.length - 1]}`),
    advice: {
      testsGreat: ({ avg }) => `متوسط آخر الاختبارات ${pct(avg)}`,
      topicsDone: ({ names }) => `أنهيت ${names}`,
      streak: ({ days }) => (days <= 10 ? `تعلّمت ${days} أيام متتالية` : `تعلّمت ${days} يومًا متتاليًا`),
      badges: ({ count }) => `حصلت على ${count} ${count <= 10 ? 'شارات' : 'شارة'}`,
      testsHard: ({ avg }) => `متوسط آخر الاختبارات ${pct(avg)}. مراجعة الدرس مرة أخرى ستساعدك`,
      away: ({ days }) => (days <= 10
        ? `مرّت ${days} أيام منذ آخر زيارة. درس قصير اليوم يعيدك إلى المسار`
        : `مرّ ${days} يومًا منذ آخر زيارة. درس قصير اليوم يعيدك إلى المسار`),
      start: () => 'تعلّم أول حرف',
      continue: ({ name }) => `تابع ${name}`,
      continueMeta: ({ percent }) => `تعلّمت ${pct(percent)}`,
      reviewAll: () => 'حافظ على ما تعلّمته بمراجعة سريعة',
      reviewAllMeta: () => 'أنهيت المواضيع الأربعة',
      review: ({ name }) => `راجع ${name} مرة أخرى قبل الاختبار التالي`,
      test: ({ name }) => `قم باختبار قصير في ${name}`,
      write: () => 'تدرّب على كتابة الحروف التي تعرفها',
      daily: () => 'تعلّم قليلًا كل يوم لتبني أيامًا متتالية'
    },
    go: {
      start: 'ابدأ',
      continue: 'تابع',
      reviewAll: 'راجع',
      review: 'افتح الدرس',
      test: 'قم باختبار',
      write: 'اكتب',
      daily: 'افتح الدرس'
    }
  }
};

/* Average test score per week for the last 8 weeks. A week without tests has
   no score: it is drawn as a gap, not as a drop to 0%. */
const weeklyTrend = (quizzes) => {
  const trend = [];
  for (let i = 7; i >= 0; i--) {
    const weekStart = new Date();
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - i * 7 - 6);
    const start = weekStart.getTime();
    const end = start + 7 * DAY_MS;
    const week = quizzes.filter((q) => {
      const t = quizDate(q);
      return t !== null && t >= start && t < end;
    });
    trend.push({ start: weekStart.toISOString(), count: week.length, score: averageScore(week) });
  }
  return trend;
};

const ProgressDashboard = ({ userEmail, language = 'en', onClose, onNavigate }) => {
  const [snap, setSnap] = useState(null);
  const [timeRange, setTimeRange] = useState('week'); // 'week', 'month', 'all'

  const t = translations[language] || translations.en;

  const load = useCallback(() => {
    try {
      setSnap(getLearnerSnapshot(userEmail));
    } catch (error) {
      console.error('Error loading statistics:', error);
      setSnap(null);
    }
  }, [userEmail]);

  useEffect(() => {
    load();
    // Refresh the moment points or the streak change, and poll as a backstop
    // for what no event announces (quiz history, module progress).
    window.addEventListener(POINTS_CHANGED_EVENT, load);
    window.addEventListener(STREAK_CHANGED_EVENT, load);
    const interval = setInterval(load, 5000);
    return () => {
      window.removeEventListener(POINTS_CHANGED_EVENT, load);
      window.removeEventListener(STREAK_CHANGED_EVENT, load);
      clearInterval(interval);
    };
  }, [load]);

  const go = (section) => {
    if (!onNavigate || !section) return;
    onNavigate(section); // the platform plays the click sound
  };

  // "Export" opens the browser's print dialog, where "Save as PDF" is one of
  // the destinations on every platform. ProgressDashboard.css hides the nav
  // and controls for print.
  const handleExportPDF = () => {
    playClickSound();
    try {
      window.print();
    } catch (error) {
      console.error('Print failed:', error);
    }
  };

  const locale = language === 'ar' ? 'ar-u-nu-latn' : 'en-GB';
  const learnerName = (() => {
    try {
      const users = JSON.parse(localStorage.getItem('stellar_users') || '{}');
      return users[(userEmail || '').toLowerCase()]?.name || '';
    } catch (error) {
      return '';
    }
  })();
  const fmt = (n, digits = 0) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n);

  if (!snap) {
    return (
      <div className="progress-dashboard-container">
        <div className="progress-dashboard-loading" role="status">
          <span className="pd-spinner" aria-hidden="true" />
          <p>{t.loading}</p>
        </div>
      </div>
    );
  }

  /* ---- figures ---- */
  const periodQuizzes = quizzesInPeriod(snap.quizzes, timeRange);
  const avgScore = averageScore(periodQuizzes);
  const prevAvg = averageScore(quizzesInPreviousPeriod(snap.quizzes, timeRange));
  const scoreChange = avgScore !== null && prevAvg !== null ? avgScore - prevAvg : null;
  const chartData = {
    progressTrend: weeklyTrend(snap.quizzes),
    topicScores: snap.topics.map((topic) => ({ id: topic.id, score: topic.percent }))
  };

  /* ---- advice ---- */
  const advice = getLearnerAdvice(snap);
  const [featured, ...moreSteps] = advice.next;
  const nameOf = (id) => t.topic(id);
  const sayAdvice = (item) => {
    const fn = t.advice[item.key];
    if (!fn) return '';
    return fn({
      ...item,
      name: item.topic ? nameOf(item.topic) : '',
      names: item.topics ? t.list(item.topics.map(nameOf)) : ''
    });
  };

  const getScoreTone = (score) => {
    if (score >= 90) return 'excellent';
    if (score >= 70) return 'good';
    return 'practice';
  };

  const getScoreLabel = (score) => {
    if (score >= 90) return t.excellent;
    if (score >= 70) return t.good;
    return t.needsWork;
  };

  const testsMeta = () => {
    if (scoreChange !== null) {
      const sign = scoreChange > 0 ? '+' : scoreChange < 0 ? '−' : '±';
      return (
        <>
          <bdi dir="ltr" className={`pd-change ${scoreChange > 0 ? 'up' : ''}`}>
            {sign}{fmt(Math.abs(scoreChange))}
          </bdi>{' '}
          {timeRange === 'week' ? t.vsWeek : t.vsMonth}
        </>
      );
    }
    if (periodQuizzes.length === 0) return snap.quizzes.length === 0 ? t.noTests : t.noTestsInPeriod[timeRange];
    return periodQuizzes.length === 1 ? t.testsOne : t.testsMany(periodQuizzes.length);
  };

  const periods = [
    { id: 'week', label: t.week },
    { id: 'month', label: t.month },
    { id: 'all', label: t.all }
  ];

  const insightGroups = [
    { id: 'strength', title: t.strengths, items: advice.strengths, Icon: Check },
    { id: 'weakness', title: t.weaknesses, items: advice.practise, Icon: Sprout },
    { id: 'recommendation', title: t.recommendations, items: moreSteps, Icon: Lightbulb }
  ].filter((g) => g.items.length > 0);

  // The featured next step, drawn as a page from that lesson
  const renderFeatured = () => {
    if (!featured || !snap.hasActivity) return null;
    const look = SECTION_LOOK[featured.action] || SECTION_LOOK.alphabet;
    const { Icon } = look;
    const title = sayAdvice(featured);
    const meta = featured.key === 'continue'
      ? t.advice.continueMeta(featured)
      : featured.key === 'reviewAll' ? t.advice.reviewAllMeta() : null;
    return (
      <section className="pd-next" style={{ '--pd-next-accent': look.accent }} aria-label={t.nextKicker}>
        <span className="pd-next-glyph mz-arabic-display" aria-hidden="true">{SECTION_GLYPHS[featured.action] || ''}</span>
        <span className="pd-next-icon" aria-hidden="true"><Icon size={22} strokeWidth={1.75} /></span>
        <div className="pd-next-body">
          <p className="pd-next-kicker">{t.nextKicker}</p>
          <p className="pd-next-title">{title}</p>
          {meta && <p className="pd-next-meta">{meta}</p>}
          {featured.key === 'continue' && (
            <div className="pd-next-track" aria-hidden="true">
              <span style={{ width: `${Math.min(100, Math.max(0, featured.percent))}%` }} />
            </div>
          )}
        </div>
        {onNavigate && (
          <button type="button" className="pd-next-btn" onClick={() => go(featured.action)}>
            <span>{t.go[featured.key]}</span>
            <ArrowRight {...ICON} className="pd-dir-icon" />
          </button>
        )}
      </section>
    );
  };

  return (
    <motion.div
      className="progress-dashboard-container"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="progress-dashboard-page">
        <header className="progress-dashboard-header mz-sky">
          <div className="pd-sky-bar">
            <button type="button" className="pd-back" onClick={onClose}>
              <ArrowLeft {...ICON} className="pd-dir-icon" />
              <span>{t.back}</span>
            </button>
            <button type="button" className="pd-export" onClick={handleExportPDF}>
              <FileDown {...ICON} />
              <span>{t.exportPDF}</span>
            </button>
          </div>
          <h2 className="pd-title">{t.title}</h2>
          <p className="pd-subtitle">{t.subtitle}</p>
          {/* Only on paper: whose progress this is, and when it was printed */}
          <p className="pd-print-meta">
            <bdi>{learnerName}</bdi> · {new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </header>

        <div className="progress-dashboard-content">
          {!snap.hasActivity && (
            <section className="no-data-message">
              <p className="pd-empty-title">{t.emptyTitle}</p>
              <p className="pd-empty-body">{t.emptyBody}</p>
              {onNavigate && (
                <div className="pd-empty-actions">
                  <button type="button" className="pd-btn-primary" onClick={() => go('alphabet')}>
                    <Type {...ICON} />
                    <span>{t.emptyLearn}</span>
                  </button>
                  <button type="button" className="pd-btn-secondary" onClick={() => go('quiz')}>
                    <Target {...ICON} />
                    <span>{t.emptyTest}</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {renderFeatured()}

          {/* Time range — a segmented control. It changes the test figures. */}
          <div className="time-range-filter" role="radiogroup" aria-label={t.period}>
            {periods.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={timeRange === p.id}
                tabIndex={timeRange === p.id ? 0 : -1}
                className={`range-btn ${timeRange === p.id ? 'active' : ''}`}
                onClick={() => {
                  playClickSound();
                  setTimeRange(p.id);
                }}
                onKeyDown={(e) => {
                  // Arrow keys move between the options, like any radio group
                  const keys = language === 'ar' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
                  const i = periods.findIndex((x) => x.id === timeRange);
                  let n = null;
                  if (e.key === keys[0] || e.key === 'ArrowDown') n = (i + 1) % periods.length;
                  if (e.key === keys[1] || e.key === 'ArrowUp') n = (i - 1 + periods.length) % periods.length;
                  if (n === null) return;
                  e.preventDefault();
                  setTimeRange(periods[n].id);
                  const group = e.currentTarget.parentElement;
                  requestAnimationFrame(() => group?.querySelectorAll('button')[n]?.focus());
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Overview — one strip of figures */}
          <section className="overview-section" aria-label={t.overview}>
            <dl className="pd-stats">
              <div className="pd-stat">
                <dt>{t.daysLearning}</dt>
                <dd className="pd-figure">
                  {fmt(snap.daysLearned)}<span className="pd-unit">{t.daysUnit(snap.daysLearned)}</span>
                </dd>
                <dd className="pd-meta">{t.allTime}</dd>
              </div>
              <div className="pd-stat">
                <dt>{t.topicsCompleted}</dt>
                <dd className="pd-figure">
                  {fmt(snap.topicsDone)}<span className="pd-unit">{t.ofTopics}</span>
                </dd>
                <dd className="pd-meta">{t.allTime}</dd>
              </div>
              <div className="pd-stat">
                <dt>{t.avgQuizScore}</dt>
                <dd className="pd-figure">
                  {avgScore === null ? '—' : <>{fmt(avgScore)}<span className="pd-unit">%</span></>}
                </dd>
                <dd className="pd-meta">{testsMeta()}</dd>
              </div>
              <div className="pd-stat earned">
                <dt>{t.currentStreak}</dt>
                <dd className="pd-figure">
                  <StarMark size={18} className={`pd-star ${snap.currentStreak > 0 ? 'on' : ''}`} />
                  {fmt(snap.currentStreak)}<span className="pd-unit">{t.daysUnit(snap.currentStreak)}</span>
                </dd>
                <dd className="pd-meta">
                  {snap.longestStreak > snap.currentStreak ? `${t.best} ${fmt(snap.longestStreak)}` : t.dayInRow}
                </dd>
              </div>
              <div className="pd-stat earned">
                <dt>{t.totalPoints}</dt>
                <dd className="pd-figure">
                  <StarMark size={18} className={`pd-star ${snap.points > 0 ? 'on' : ''}`} />
                  {fmt(snap.points)}
                </dd>
                <dd className="pd-meta">{t.allTime}</dd>
              </div>
            </dl>
          </section>

          {/* Main chart + topic list */}
          <section className="analytics-section">
            <AnalyticsCharts data={chartData} language={language} />
          </section>

          {/* Going well / to practise / more to try */}
          {insightGroups.length > 0 && (
            <section className="pd-insights">
              {insightGroups.map(({ id, title, items, Icon }) => (
                <div key={id} className={`pd-insight-group ${id}`}>
                  <h3>{title}</h3>
                  <ul className="insights-list">
                    {items.map((item) => (
                      <li key={item.key} className={`insight-item ${id}`}>
                        <Icon {...ICON} className="insight-icon" />
                        <span className="insight-text">{sayAdvice(item)}</span>
                        {item.action && onNavigate && t.go[item.key] && (
                          <button type="button" className="pd-insight-btn" onClick={() => go(item.action)}>
                            {t.go[item.key]}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}

          {/* Recent tests in the chosen period */}
          <section className="quiz-performance-section">
            <div className="pd-section-head">
              <h3>{t.quizPerformance}</h3>
            </div>
            {periodQuizzes.length > 0 ? (
              <ul className="quiz-list">
                {periodQuizzes.slice(0, 10).map((quiz, index) => (
                  <li key={`${quiz.completedAt || quiz.timestamp}-${index}`} className="quiz-item">
                    <div className="quiz-info">
                      <div className="quiz-name">
                        <bdi>{translateQuizName(quiz.quizName, language) || t.testFallback(index + 1)}</bdi>
                      </div>
                      <time className="quiz-date" dateTime={new Date(quizDate(quiz)).toISOString()}>
                        {new Date(quizDate(quiz)).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}
                      </time>
                    </div>
                    <div className={`quiz-score-container ${getScoreTone(quiz.score || 0)}`}>
                      <div className="quiz-score">{fmt(quiz.score || 0)}%</div>
                      <div className="quiz-label">{getScoreLabel(quiz.score || 0)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="pd-quiz-empty">
                <p>{snap.quizzes.length === 0 ? t.noTests : t.noTestsInPeriod[timeRange]}</p>
                {onNavigate && (
                  <button type="button" className="pd-btn-secondary" onClick={() => go('quiz')}>
                    <Target {...ICON} />
                    <span>{t.takeTest}</span>
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </motion.div>
  );
};

export default ProgressDashboard;
