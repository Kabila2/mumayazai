// src/components/ParentDashboard.js - Parent dashboard: how each linked child
// is getting on, and what to do next. Lessons, tests, streak and badges come
// from the child's own learning records (the same ones their Progress page
// reads); time with the AI tutor comes from parent tracking. Colors come from
// the --mz-* tokens so the page follows light, dark and high-contrast modes.

import React, { useState, useEffect, useCallback, useRef, createContext, useContext } from 'react';
import {
  Box,
  Card,
  CardContent,
  Container,
  Grid,
  Typography,
  Button,
  IconButton,
  Tab,
  Tabs,
  Avatar,
  LinearProgress,
  Alert,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  InputAdornment,
  Tooltip
} from '@mui/material';
import {
  ArrowLeft,
  Users,
  UserPlus,
  Settings,
  Award,
  Trash2,
  MessageCircle,
  BarChart3,
  Shield,
  Search,
  Lightbulb,
  Target,
  Check,
  AlertCircle,
  Info,
  FileText,
  ClipboardList
} from 'lucide-react';
import StarMark from './StarMark';
import StudentProgressReport from './StudentProgressReport';
import {
  getChildStatistics,
  updateParentSettings,
  removeChildFromParent,
  linkChildToParent
} from '../utils/parentTrackingUtils';
import { ensureParentRecord } from '../utils/staffAccounts';
import {
  analyzeAreasForImprovement,
  calculateImprovementScore,
  generateLearningRecommendations,
  getLearningInsights
} from '../utils/improvementAnalysisUtils';
import {
  getLearnerSnapshot,
  getLearnerStatus,
  translateQuizName,
  badgeName,
  badgeDescription,
  quizDate,
  TOPIC_NAMES
} from '../utils/learnerSnapshot';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip
} from 'recharts';

/* ---------------------------------------------------------------------------
   Tokens and shared styles
   --------------------------------------------------------------------------- */
const C = {
  accent: 'var(--mz-accent)',
  accentHover: 'var(--mz-accent-hover)',
  accentText: 'var(--mz-accent-text)',
  accentSoft: 'var(--mz-accent-soft)',
  onAccent: 'var(--mz-accent-contrast)',
  text: 'var(--mz-text)',
  text2: 'var(--mz-text-2)',
  text3: 'var(--mz-text-3)',
  border: 'var(--mz-border)',
  borderStrong: 'var(--mz-border-strong)',
  bg: 'var(--mz-bg)',
  surface: 'var(--mz-surface)',
  surface2: 'var(--mz-surface-2)',
  surface3: 'var(--mz-surface-3)',
  star: 'var(--mz-star)',
  success: 'var(--mz-success)',
  warning: 'var(--mz-warning)',
  danger: 'var(--mz-danger)',
  dangerSoft: 'var(--mz-danger-soft)',
  ring: 'var(--mz-ring)'
};

/* Each lesson's own colour, the same as its tile on the home page */
const TOPIC_COLORS = { alphabet: '#8b5cf6', colors: '#ec4899', words: '#10b981', sentences: '#0ea5e9' };

const STATUS_COLORS = { new: C.text3, active: C.success, quiet: C.warning, away: C.danger };

const ICON = { size: 18, strokeWidth: 1.75 };
const NUM = { fontVariantNumeric: 'tabular-nums' };

const cardSx = {
  borderRadius: '16px',
  border: `1px solid ${C.border}`,
  boxShadow: 'none',
  background: C.surface,
  backgroundImage: 'none',
  color: C.text
};

const focusSx = {
  '&.Mui-focusVisible, &:focus-visible': { outline: `2px solid ${C.ring}`, outlineOffset: 2 }
};

const primaryBtnSx = {
  background: C.accent,
  color: C.onAccent,
  minHeight: 44,
  px: 2.5,
  borderRadius: '10px',
  fontWeight: 500,
  textTransform: 'none',
  boxShadow: 'none',
  '&:hover': { background: C.accentHover, boxShadow: 'none' },
  '&:active': { transform: 'scale(0.98)' },
  ...focusSx
};

const secondaryBtnSx = {
  background: C.surface2,
  color: C.text,
  border: `1px solid ${C.border}`,
  minHeight: 44,
  px: 2,
  borderRadius: '10px',
  fontWeight: 500,
  textTransform: 'none',
  '&:hover': { background: C.surface3, borderColor: C.borderStrong },
  '&:active': { transform: 'scale(0.98)' },
  ...focusSx
};

const quietBtnSx = {
  color: C.text2,
  minHeight: 44,
  px: 2,
  borderRadius: '10px',
  fontWeight: 500,
  textTransform: 'none',
  '&:hover': { background: C.surface2, color: C.text },
  ...focusSx
};

// The danger colour as a filled button: in dark mode the token is a light
// coral, so the label takes the surface colour (dark there, white in light).
const dangerBtnSx = {
  ...primaryBtnSx,
  background: C.danger,
  color: C.surface,
  '&:hover': { background: C.danger, filter: 'brightness(0.95)', boxShadow: 'none' }
};

// MUI positions button icons with physical margins; logical ones mirror in RTL
const startIconSx = (gap = 8) => ({ '& .MuiButton-startIcon': { margin: 0, marginInlineEnd: `${gap}px` } });

const iconBtnSx = {
  width: 44,
  height: 44,
  borderRadius: '10px',
  color: C.text3,
  '&:hover': { background: C.surface2, color: C.text },
  ...focusSx
};

const fieldSx = {
  '& .MuiOutlinedInput-root': {
    color: C.text,
    background: C.surface2,
    borderRadius: '10px',
    minHeight: 44,
    '& fieldset': { borderColor: C.border },
    '&:hover fieldset': { borderColor: C.borderStrong },
    '&.Mui-focused fieldset': { borderColor: C.accent, borderWidth: 1 }
  },
  '& .MuiInputLabel-root': { color: C.text2 },
  '& .MuiInputLabel-root.Mui-focused': { color: C.accentText },
  '& .MuiFormHelperText-root': { color: C.text3 },
  '& .MuiFormHelperText-root.Mui-error': { color: C.danger },
  '& input::placeholder, & textarea::placeholder': { color: C.text3, opacity: 1 },
  // MUI places the floating label and its notch with physical left offsets
  // (the app has no RTL style plugin), so in Arabic the label sat on the left
  // with the border running through it. Mirror both to the right.
  '[dir="rtl"] & .MuiInputLabel-root': { left: 'auto', right: 28, transformOrigin: 'top right' },
  '[dir="rtl"] & .MuiOutlinedInput-notchedOutline': { textAlign: 'right' },
  '[dir="rtl"] & .MuiFormHelperText-root': { textAlign: 'right' },
  // Native pickers (the clock in a time field) follow the page theme
  'html.dark-mode & input': { colorScheme: 'dark' }
};

const dialogPaperSx = {
  borderRadius: '20px',
  background: C.surface,
  backgroundImage: 'none',
  color: C.text,
  border: `1px solid ${C.border}`,
  boxShadow: 'var(--mz-shadow-lg)'
};

const avatarSx = (size = 32) => ({
  width: size,
  height: size,
  background: C.surface3,
  color: C.text2,
  fontSize: size > 32 ? 14 : 12,
  fontWeight: 500
});

const tabsSx = {
  mb: 2.5,
  borderBottom: `1px solid ${C.border}`,
  minHeight: 44,
  '& .MuiTab-root': { minHeight: 44, textTransform: 'none', color: C.text2, fontWeight: 500, px: 2, ...focusSx },
  '& .MuiTab-root.Mui-selected': { color: C.text },
  '& .MuiTabs-indicator': { background: C.accent, height: 2, borderRadius: 0 },
  '& .MuiTabs-scrollButtons': { color: C.text3 }
};

const emptySx = {
  textAlign: 'center',
  py: 6,
  px: 3,
  border: `1px dashed ${C.borderStrong}`,
  borderRadius: '16px',
  color: C.text3
};

const sectionTitleSx = { color: C.text, fontWeight: 600, fontSize: '1rem', mb: 0.5 };

// A percentage inside Arabic text, isolated so it reads "50%" and not "%50"
const pct = (n) => `⁦${n}%⁩`;

/* ---------------------------------------------------------------------------
   Copy (EN / AR)
   --------------------------------------------------------------------------- */
const STRINGS = {
  en: {
    lang: 'en',
    locale: 'en-GB',
    title: 'Parent dashboard',
    back: 'Back to home',
    notFoundTitle: 'Parent account not found',
    notFoundBody: 'Your parent data could not be loaded. Sign in again to continue.',
    backToSignIn: 'Back to sign in',
    settings: 'Settings',
    addChild: 'Add child',
    children: 'Children',
    search: 'Search',
    noChildren: 'No children linked yet',
    noChildrenHint: "Add your child with the email of their student account. You'll see their lessons, tests and streak here.",
    selectChild: 'Select a child',
    selectChildHint: 'Choose a child on the side to see their progress',
    linked: (date) => `Linked ${date}`,
    remove: 'Remove from dashboard',
    viewReport: 'Full report',
    tabs: ['Overview', 'Progress', 'AI tutor', 'Focus areas', 'Badges'],
    // Status
    status: { new: 'Not started yet', active: 'Learning regularly', quiet: 'A few quiet days', away: 'Not learning lately' },
    newHint: 'Their first lesson, test and points will show up here',
    seen: (d) => (d === 0 ? 'Learned today' : d === 1 ? 'Learned yesterday' : `Last learned ${d} days ago`),
    learningNow: (topic) => `Learning ${topic}`,
    allDone: 'All four topics finished',
    learnedPct: (n) => `${n}% learned`,
    today: (n, goal) => `Today: ${n} of ${goal} activities`,
    todayDone: 'Today’s goal reached',
    // Figures
    topicsDone: 'Topics finished',
    ofFour: 'of 4',
    recentTests: 'Recent tests',
    recentTestsMeta: (n) => (n === 0 ? 'No tests yet' : n === 1 ? 'last test' : `average of last ${Math.min(3, n)}`),
    streak: 'Streak',
    days: (n) => (n === 1 ? 'day' : 'days'),
    best: (n) => `Best ${n}`,
    points: 'Points',
    badges: 'Badges',
    allTime: 'All time',
    whatNext: 'What to do next',
    // Tutor
    tutorWeek: 'AI tutor · last 7 days',
    tutorTime: 'Time',
    chats: 'Chats',
    messages: 'Messages',
    lastChat: 'Last chat',
    never: 'Not yet',
    tutorChart: 'Time with the AI tutor per day',
    minutes: 'minutes',
    last7: 'last 7 days',
    chatsPerDay: 'Chats per day',
    topicsExplored: 'Topics talked about',
    noTutor: 'No time with the AI tutor in the last 7 days',
    noTutorHint: 'The AI tutor is the chat in Stellar, where your child can ask questions in Arabic or English. Chats show up here.',
    insights: 'Trends',
    // Progress tab
    topics: 'Topics',
    topicsCaption: 'Share of each topic learned',
    testsTitle: 'Tests',
    noTests: 'No tests yet',
    noTestsHint: 'A short test in Test yourself shows what has stuck. Scores appear here.',
    // Focus
    learningScore: 'Learning score',
    scoreMeta: 'From regular learning, topic progress, recent test scores and badges',
    focusAreas: 'Focus areas',
    noConcerns: 'Nothing needs attention right now',
    recommendations: 'Recommendations',
    noRecs: 'Recommendations appear as more learning is recorded',
    priority: { high: 'Do this first', medium: 'Worth doing', low: 'When there is time' },
    // Badges
    noBadges: 'No badges yet',
    noBadgesHint: 'Badges come with finished lessons, tests and days in a row. They appear here as your child earns them.',
    // Add child
    addChildTitle: 'Add child',
    addChildInfo: 'Your child needs a student account with this email first',
    childEmail: "Child's email",
    displayName: 'Display name (optional)',
    displayNameHelp: 'Leave empty to use the name on their account',
    cancel: 'Cancel',
    add: 'Add',
    // Settings
    settingsTitle: 'Settings',
    allowedHours: 'Tutor hours',
    allowedHoursHint: 'Chats with the AI tutor between these times are recorded for this dashboard',
    start: 'Start',
    end: 'End',
    endBeforeStart: 'The end time must be after the start time',
    save: 'Save',
    // Confirm
    confirmRemoveTitle: 'Remove child',
    confirmRemoveBody: (name) => `${name} will leave your dashboard and the tutor time recorded here is cleared. Their lessons, tests and badges stay with their own account, and you can add them again later.`,
    removeAction: 'Remove',
    // Toasts
    childAdded: 'Child added',
    addFailed: 'Could not add the child',
    childRemoved: 'Child removed',
    removeFailed: 'Could not remove the child',
    settingsSaved: 'Settings saved',
    saveFailed: 'Could not save settings',
    errNotFound: 'No student account uses this email. Your child needs to sign up first',
    errNotStudent: 'This email belongs to a teacher or parent account, not a student',
    errOtherParent: 'This child is linked to another parent account',
    errAlready: 'This child is already on your dashboard',
    h: 'h',
    m: 'm',
    tutorBadges: {
      first_chat: ['First conversation', 'Finished a first chat with the tutor'],
      hour_explorer: ['An hour of learning', 'Spent an hour with the tutor'],
      chatty_learner: ['Chatty learner', 'Sent 50 messages to the tutor'],
      curious_mind: ['Curious mind', 'Talked about 5 different topics']
    }
  },
  ar: {
    lang: 'ar',
    locale: 'ar-u-nu-latn',
    title: 'لوحة ولي الأمر',
    back: 'العودة إلى الرئيسية',
    notFoundTitle: 'لم يُعثر على حساب ولي الأمر',
    notFoundBody: 'تعذّر تحميل بيانات ولي الأمر. سجّل الدخول مرة أخرى للمتابعة.',
    backToSignIn: 'العودة إلى تسجيل الدخول',
    settings: 'الإعدادات',
    addChild: 'إضافة طفل',
    children: 'الأطفال',
    search: 'بحث',
    noChildren: 'لم يُربط أي طفل بعد',
    noChildrenHint: 'أضف طفلك ببريد حساب الطالب الخاص به. سترى هنا دروسه واختباراته وأيامه المتتالية.',
    selectChild: 'اختر طفلًا',
    selectChildHint: 'اختر طفلًا من القائمة الجانبية لرؤية تقدّمه',
    linked: (date) => `رُبط في ${date}`,
    remove: 'إزالة من اللوحة',
    viewReport: 'التقرير الكامل',
    tabs: ['نظرة عامة', 'التقدّم', 'المعلم الذكي', 'مجالات التركيز', 'الشارات'],
    status: { new: 'لم يبدأ بعد', active: 'يتعلّم بانتظام', quiet: 'بضعة أيام هادئة', away: 'لم يتعلّم مؤخرًا' },
    newHint: 'سيظهر هنا أول درس واختبار ونقاط',
    seen: (d) => (d === 0 ? 'تعلّم اليوم' : d === 1 ? 'تعلّم أمس' : d === 2 ? 'آخر تعلّم قبل يومين' : d <= 10 ? `آخر تعلّم قبل ${d} أيام` : `آخر تعلّم قبل ${d} يومًا`),
    learningNow: (topic) => `يتعلّم ${topic}`,
    allDone: 'أنهى المواضيع الأربعة',
    learnedPct: (n) => `تعلّم ${pct(n)}`,
    today: (n, goal) => `اليوم: ${n} من ${goal} أنشطة`,
    todayDone: 'حقّق هدف اليوم',
    topicsDone: 'المواضيع المكتملة',
    ofFour: 'من 4',
    recentTests: 'آخر الاختبارات',
    recentTestsMeta: (n) => (n === 0 ? 'لا اختبارات بعد' : n === 1 ? 'آخر اختبار' : `متوسط آخر ${Math.min(3, n) === 2 ? 'اختبارين' : '3 اختبارات'}`),
    streak: 'أيام متتالية',
    days: (n) => (n === 1 ? 'يوم' : n === 2 ? 'يومان' : n <= 10 ? 'أيام' : 'يومًا'),
    best: (n) => `الأفضل ${n}`,
    points: 'النقاط',
    badges: 'الشارات',
    allTime: 'كل الأوقات',
    whatNext: 'الخطوة التالية',
    tutorWeek: 'المعلم الذكي · آخر 7 أيام',
    tutorTime: 'الوقت',
    chats: 'المحادثات',
    messages: 'الرسائل',
    lastChat: 'آخر محادثة',
    never: 'لا يوجد بعد',
    tutorChart: 'الوقت مع المعلم الذكي يوميًا',
    minutes: 'دقائق',
    last7: 'آخر 7 أيام',
    chatsPerDay: 'المحادثات يوميًا',
    topicsExplored: 'مواضيع المحادثة',
    noTutor: 'لا وقت مع المعلم الذكي في آخر 7 أيام',
    noTutorHint: 'المعلم الذكي هو المحادثة في مميّز، حيث يسأل طفلك بالعربية أو الإنجليزية. تظهر المحادثات هنا.',
    insights: 'اتجاهات',
    topics: 'المواضيع',
    topicsCaption: 'نسبة ما تعلّمه من كل موضوع',
    testsTitle: 'الاختبارات',
    noTests: 'لا اختبارات بعد',
    noTestsHint: 'اختبار قصير في قسم اختبر نفسك يبيّن ما بقي في الذاكرة. تظهر الدرجات هنا.',
    learningScore: 'درجة التعلّم',
    scoreMeta: 'من انتظام التعلّم وتقدّم المواضيع ودرجات آخر الاختبارات والشارات',
    focusAreas: 'مجالات التركيز',
    noConcerns: 'لا شيء يحتاج إلى متابعة الآن',
    recommendations: 'التوصيات',
    noRecs: 'تظهر التوصيات كلما سُجّل مزيد من التعلّم',
    priority: { high: 'ابدأ بهذا', medium: 'مفيد', low: 'عند توفّر الوقت' },
    noBadges: 'لا توجد شارات بعد',
    noBadgesHint: 'تأتي الشارات مع الدروس والاختبارات المكتملة والأيام المتتالية، وتظهر هنا عندما يحصل عليها طفلك.',
    addChildTitle: 'إضافة طفل',
    addChildInfo: 'يجب أن يكون لدى طفلك حساب طالب بهذا البريد أولًا',
    childEmail: 'بريد الطفل الإلكتروني',
    displayName: 'الاسم المعروض (اختياري)',
    displayNameHelp: 'اتركه فارغًا لاستخدام الاسم في حسابه',
    cancel: 'إلغاء',
    add: 'إضافة',
    settingsTitle: 'الإعدادات',
    allowedHours: 'ساعات المعلم الذكي',
    allowedHoursHint: 'تُسجَّل لهذه اللوحة المحادثات مع المعلم الذكي بين هذين الوقتين',
    start: 'البداية',
    end: 'النهاية',
    endBeforeStart: 'يجب أن يكون وقت النهاية بعد وقت البداية',
    save: 'حفظ',
    confirmRemoveTitle: 'إزالة طفل',
    confirmRemoveBody: (name) => `سيُزال ${name} من لوحتك ويُمسح وقت المعلم الذكي المسجّل هنا. تبقى دروسه واختباراته وشاراته في حسابه، ويمكنك إضافته مرة أخرى لاحقًا.`,
    removeAction: 'إزالة',
    childAdded: 'تمت إضافة الطفل',
    addFailed: 'تعذّرت إضافة الطفل',
    childRemoved: 'تمت إزالة الطفل',
    removeFailed: 'تعذّرت إزالة الطفل',
    settingsSaved: 'تم حفظ الإعدادات',
    saveFailed: 'تعذّر حفظ الإعدادات',
    errNotFound: 'لا يوجد حساب طالب بهذا البريد. يجب أن يسجّل طفلك أولًا',
    errNotStudent: 'هذا البريد لحساب معلم أو ولي أمر، وليس لطالب',
    errOtherParent: 'هذا الطفل مرتبط بحساب ولي أمر آخر',
    errAlready: 'هذا الطفل موجود في لوحتك بالفعل',
    h: 'س',
    m: 'د',
    tutorBadges: {
      first_chat: ['أول محادثة', 'أنهى أول محادثة مع المعلم الذكي'],
      hour_explorer: ['ساعة من التعلّم', 'قضى ساعة مع المعلم الذكي'],
      chatty_learner: ['متعلّم محاور', 'أرسل 50 رسالة إلى المعلم الذكي'],
      curious_mind: ['عقل فضولي', 'تحدّث عن 5 مواضيع مختلفة']
    }
  }
};

const LangContext = createContext({ t: STRINGS.en, isRtl: false });
const useLang = () => useContext(LangContext);

/* parentTrackingUtils answers in English; say it in the parent's language */
const friendlyError = (error, t, fallback) => {
  const e = (error || '').toLowerCase();
  if (e.includes('child not found')) return t.errNotFound;
  if (e.includes('not registered as a student')) return t.errNotStudent;
  if (e.includes('different parent')) return t.errOtherParent;
  if (e.includes('already linked')) return t.errAlready;
  return fallback;
};

// '1h 26m' in English; '1 س 26 د' in Arabic, spaced so it reads right to left
const formatTime = (minutes, t = STRINGS.en) => {
  const sep = t.lang === 'ar' ? ' ' : '';
  const mins = Math.max(0, Math.round(minutes || 0));
  if (mins < 60) return `${mins}${sep}${t.m}`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}${sep}${t.h} ${m}${sep}${t.m}` : `${h}${sep}${t.h}`;
};

/* "2026-12-17" is a calendar day: read it as local midnight, not UTC, so the
   weekday is right in every time zone. */
const dayDate = (value) => {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(value);
};

const formatDate = (value, t, opts) => {
  try { return dayDate(value).toLocaleDateString(t.locale, opts || { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return String(value); }
};

const weekday = (d, t) => {
  try { return dayDate(d).toLocaleDateString(t.locale, { weekday: 'short' }); } catch { return d; }
};

const initial = (name) => (name || '?').charAt(0).toUpperCase();

/** Read the live chart colors from the tokens; refresh when the theme class changes. */
const readChartTokens = () => {
  const cs = getComputedStyle(document.documentElement);
  const read = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  return {
    accent: read('--mz-accent', '#4f46e5'),
    neutral: read('--mz-border-strong', '#cfc8bb'),
    grid: read('--mz-border', '#e1e4ee'),
    label: read('--mz-text-3', '#676d85'),
    text: read('--mz-text', '#161a2b'),
    surface: read('--mz-surface', '#ffffff')
  };
};

const useChartTokens = () => {
  const [tokens, setTokens] = useState(readChartTokens);
  useEffect(() => {
    const obs = new MutationObserver(() => setTokens(readChartTokens()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
    return () => obs.disconnect();
  }, []);
  return tokens;
};

const tooltipProps = (k) => ({
  cursor: { stroke: k.grid, fill: 'transparent' },
  contentStyle: {
    background: 'var(--mz-surface)',
    border: '1px solid var(--mz-border)',
    borderRadius: 10,
    boxShadow: 'var(--mz-shadow-md)',
    color: 'var(--mz-text)',
    fontSize: 13,
    fontVariantNumeric: 'tabular-nums'
  },
  labelStyle: { color: 'var(--mz-text-2)', marginBottom: 4 },
  itemStyle: { color: 'var(--mz-text)' }
});

const axisProps = (k) => ({
  stroke: k.grid,
  tick: { fill: k.label, fontSize: 12, style: { fontVariantNumeric: 'tabular-nums' } },
  tickLine: false,
  axisLine: { stroke: k.grid }
});

const EmptyState = ({ icon: Icon, title, hint, action }) => (
  <Box sx={emptySx}>
    <Icon size={28} strokeWidth={1.5} style={{ marginBottom: 12 }} aria-hidden="true" />
    <Typography variant="body1" sx={{ color: C.text, fontWeight: 500 }}>{title}</Typography>
    {hint && (
      <Typography variant="body2" sx={{ color: C.text2, mt: 0.5, maxWidth: 440, mx: 'auto' }}>{hint}</Typography>
    )}
    {action && <Box sx={{ mt: 2.5 }}>{action}</Box>}
  </Box>
);

const StatusDot = ({ status, size = 10 }) => (
  <Box
    component="span"
    aria-hidden="true"
    sx={{ display: 'inline-block', width: size, height: size, borderRadius: '50%', flexShrink: 0 }}
    style={{ background: STATUS_COLORS[status] || C.text3 }}
  />
);

/** A thin bar in the lesson's colour; inline so high contrast keeps the data */
const TopicBar = ({ id, value, label }) => (
  <Box
    role="progressbar"
    aria-label={label}
    aria-valuenow={value}
    aria-valuemin={0}
    aria-valuemax={100}
    sx={{ height: 6, borderRadius: '3px', overflow: 'hidden' }}
    style={{ background: 'var(--mz-surface-3)' }}
  >
    <Box sx={{ height: '100%', borderRadius: '3px' }} style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: TOPIC_COLORS[id] || 'var(--mz-accent)' }} />
  </Box>
);

/* ---------------------------------------------------------------------------
   Dashboard
   --------------------------------------------------------------------------- */
const ParentDashboard = ({
  userEmail,
  onClose,
  onSignOut,
  language = 'en'
}) => {
  const t = STRINGS[language] || STRINGS.en;
  const isRtl = language === 'ar';

  const [parentData, setParentData] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [childStats, setChildStats] = useState({});
  const [tutorTwoWeeks, setTutorTwoWeeks] = useState({});
  const [snaps, setSnaps] = useState({});
  const [selectedChildEmail, setSelectedChildEmail] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [showAddChild, setShowAddChild] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
  const [searchQuery, setSearchQuery] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [reportEmail, setReportEmail] = useState(null);

  const selectedChildEmailRef = useRef(null);
  useEffect(() => { selectedChildEmailRef.current = selectedChildEmail; }, [selectedChildEmail]);

  const reload = useCallback(() => {
    if (!userEmail) { setLoaded(true); return; }
    // The signed-in parent's own record — created on the fly if it is missing,
    // never another parent's (see utils/staffAccounts.js)
    const data = ensureParentRecord(userEmail);

    setParentData(data);
    setLoaded(true);
    if (!data) return;

    const stats = {};
    const twoWeeks = {};
    const learning = {};
    (data.children || []).forEach(child => {
      // Today and the 6 days before it: exactly the "last 7 days" the page says
      stats[child.email] = getChildStatistics(child.email, 6);
      twoWeeks[child.email] = getChildStatistics(child.email, 13);
      learning[child.email] = getLearnerSnapshot(child.email);
    });
    setChildStats(stats);
    setTutorTwoWeeks(twoWeeks);
    setSnaps(learning);

    const list = data.children || [];
    if ((!selectedChildEmailRef.current || !list.some((c) => c.email === selectedChildEmailRef.current)) && list.length > 0) {
      setSelectedChildEmail(list[0].email);
    }
  }, [userEmail]);

  // Single interval, not re-created on every child selection
  useEffect(() => {
    reload();
    const interval = setInterval(reload, 30000);
    return () => clearInterval(interval);
  }, [reload]);

  const showSnackbar = (message, severity = 'info') =>
    setSnackbar({ open: true, message, severity });

  const handleAddChild = (childEmail, childName) => {
    if (!parentData) return false;
    const result = linkChildToParent(childEmail, childName, parentData.email);
    if (result.success) {
      setShowAddChild(false);
      selectedChildEmailRef.current = childEmail.toLowerCase();
      setSelectedChildEmail(childEmail.toLowerCase());
      setActiveTab(0);
      reload();
      showSnackbar(t.childAdded, 'success');
      return true;
    }
    showSnackbar(friendlyError(result.error, t, t.addFailed), 'error');
    return false;
  };

  const handleRemoveChild = (childEmail, childName) => {
    setConfirm({
      title: t.confirmRemoveTitle,
      body: t.confirmRemoveBody(childName),
      action: t.removeAction,
      onConfirm: () => {
        const result = removeChildFromParent(childEmail, userEmail);
        if (result.success) {
          if (selectedChildEmailRef.current === childEmail) {
            selectedChildEmailRef.current = null;
            setSelectedChildEmail(null);
          }
          setActiveTab(0);
          reload();
          showSnackbar(t.childRemoved, 'success');
        } else {
          showSnackbar(t.removeFailed, 'error');
        }
      }
    });
  };

  const handleSaveSettings = (settings) => {
    const result = updateParentSettings(settings, userEmail);
    if (result.success) {
      setShowSettings(false);
      reload();
      showSnackbar(t.settingsSaved, 'success');
    } else {
      showSnackbar(t.saveFailed, 'error');
    }
  };

  const filteredChildren = (parentData?.children || []).filter(child => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (child.name || '').toLowerCase().includes(q) || (child.email || '').toLowerCase().includes(q);
  });

  const selectedChild = selectedChildEmail
    ? (parentData?.children || []).find(c => c.email === selectedChildEmail) || null
    : null;

  const backIconStyle = isRtl ? { transform: 'scaleX(-1)' } : undefined;

  if (!loaded) return null;

  if (!parentData) {
    return (
      <Box dir={isRtl ? 'rtl' : 'ltr'} sx={{ minHeight: '100vh', background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
        <Card sx={{ ...cardSx, maxWidth: 420, p: 4, textAlign: 'center' }}>
          <Box sx={{ color: C.text3, mb: 1.5 }}><Shield size={28} strokeWidth={1.5} aria-hidden="true" /></Box>
          <Typography variant="h6" component="h1" gutterBottom sx={{ color: C.text, fontWeight: 600 }}>
            {t.notFoundTitle}
          </Typography>
          <Typography variant="body2" sx={{ color: C.text2, mb: 3 }}>
            {t.notFoundBody}
          </Typography>
          <Button variant="contained" onClick={onSignOut || onClose} sx={primaryBtnSx} fullWidth>
            {t.backToSignIn}
          </Button>
        </Card>
      </Box>
    );
  }

  const childSnap = selectedChild ? snaps[selectedChild.email] : null;
  const childTutor = selectedChild ? childStats[selectedChild.email] : null;
  const openReport = () => selectedChild && setReportEmail(selectedChild.email);

  const tabPanels = [
    () => <OverviewTab child={selectedChild} snap={childSnap} stats={childTutor} onReport={openReport} />,
    () => <ProgressTab snap={childSnap} />,
    () => <TutorTab stats={childTutor} twoWeeks={tutorTwoWeeks[selectedChild.email]} />,
    () => <ImprovementsTab child={selectedChild} stats={childTutor} snap={childSnap} />,
    () => <AchievementsTab child={selectedChild} snap={childSnap} />
  ];

  const childLine = (child) => {
    const snap = snaps[child.email];
    const status = getLearnerStatus(snap);
    if (status === 'new' || !snap || snap.idleDays === null) return { status, text: t.status.new };
    return { status, text: t.seen(snap.idleDays) };
  };

  return (
    <LangContext.Provider value={{ t, isRtl }}>
      <Box dir={isRtl ? 'rtl' : 'ltr'} sx={{ minHeight: '100vh', background: C.bg, color: C.text, p: { xs: 2, md: 4 }, pb: { xs: 12, md: 12 } }}>
        <Container maxWidth="xl" disableGutters>
          {/* Header */}
          <Box component="header" sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
              {onClose && (
                <Tooltip title={t.back}>
                  <IconButton onClick={onClose} sx={iconBtnSx} aria-label={t.back}>
                    <ArrowLeft {...ICON} style={backIconStyle} />
                  </IconButton>
                </Tooltip>
              )}
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h5" component="h1" sx={{ color: C.text, fontWeight: 600, lineHeight: 1.25, fontSize: '1.5rem' }}>
                  {t.title}
                </Typography>
                <Typography variant="body2" sx={{ color: C.text2 }}>
                  <bdi>{parentData.name}</bdi>
                </Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <Tooltip title={t.settings}>
                <IconButton onClick={() => setShowSettings(true)} sx={iconBtnSx} aria-label={t.settings}>
                  <Settings {...ICON} />
                </IconButton>
              </Tooltip>
              <Button
                variant="contained"
                startIcon={<UserPlus {...ICON} />}
                onClick={() => setShowAddChild(true)}
                sx={{ ...primaryBtnSx, ...startIconSx(8) }}
              >
                {t.addChild}
              </Button>
            </Box>
          </Box>

          <Grid container spacing={3}>
            {/* Children list */}
            <Grid size={{ xs: 12, md: 3 }}>
              <Card sx={cardSx} component="nav" aria-label={t.children}>
                <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1, mb: 1 }}>
                    <Typography variant="subtitle2" component="h2" sx={{ color: C.text, fontWeight: 600 }}>
                      {t.children}
                    </Typography>
                    <Typography variant="body2" sx={{ color: C.text3, ...NUM }}>
                      {filteredChildren.length}
                    </Typography>
                  </Box>

                  {parentData.children.length > 3 && (
                    <TextField
                      fullWidth
                      size="small"
                      placeholder={t.search}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      inputProps={{ 'aria-label': t.search }}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start" sx={{ color: C.text3, marginInlineEnd: 1 }}>
                            <Search size={16} strokeWidth={1.75} />
                          </InputAdornment>
                        )
                      }}
                      sx={{ ...fieldSx, mb: 1 }}
                    />
                  )}

                  {parentData.children.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 4, px: 1, color: C.text3 }}>
                      <Users size={24} strokeWidth={1.5} style={{ marginBottom: 8 }} aria-hidden="true" />
                      <Typography variant="body2" sx={{ color: C.text, fontWeight: 500 }}>
                        {t.noChildren}
                      </Typography>
                    </Box>
                  ) : (
                    <List dense sx={{ p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      {filteredChildren.map(child => {
                        const isSelected = selectedChildEmail === child.email;
                        const line = childLine(child);
                        return (
                          <ListItem key={child.email} disablePadding>
                            <ListItemButton
                              selected={isSelected}
                              onClick={() => setSelectedChildEmail(child.email)}
                              aria-current={isSelected ? 'true' : undefined}
                              sx={{
                                borderRadius: '10px',
                                minHeight: 56,
                                px: 1.5,
                                gap: 1.5,
                                '&:hover': { background: C.surface2 },
                                '&.Mui-selected': {
                                  background: C.accentSoft,
                                  '&:hover': { background: C.accentSoft }
                                },
                                ...focusSx
                              }}
                            >
                              <Avatar sx={avatarSx(32)}>{initial(child.name)}</Avatar>
                              <ListItemText
                                sx={{ textAlign: 'start', my: 0 }}
                                primary={
                                  <Typography variant="body2" sx={{ color: C.text, fontWeight: isSelected ? 600 : 500 }}>
                                    <bdi>{child.name}</bdi>
                                  </Typography>
                                }
                                secondary={
                                  <Typography variant="body2" component="span" sx={{ color: C.text3, fontSize: '0.8125rem', display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                    <StatusDot status={line.status} size={8} />
                                    {line.text}
                                  </Typography>
                                }
                              />
                            </ListItemButton>
                          </ListItem>
                        );
                      })}
                    </List>
                  )}
                </CardContent>
              </Card>
            </Grid>

            {/* Main */}
            <Grid size={{ xs: 12, md: 9 }}>
              <Card sx={cardSx}>
                <CardContent sx={{ p: { xs: 2, md: 3 }, '&:last-child': { pb: { xs: 2, md: 3 } } }}>
                  {!selectedChild ? (
                    parentData.children.length === 0 ? (
                      <Box sx={{ ...emptySx, py: 8 }}>
                        <Users size={28} strokeWidth={1.5} style={{ marginBottom: 12 }} aria-hidden="true" />
                        <Typography variant="body1" sx={{ color: C.text, fontWeight: 500 }}>{t.noChildren}</Typography>
                        <Typography variant="body2" sx={{ color: C.text2, mt: 0.5, mb: 2.5, maxWidth: 420, mx: 'auto' }}>{t.noChildrenHint}</Typography>
                        <Button variant="contained" startIcon={<UserPlus {...ICON} />} onClick={() => setShowAddChild(true)} sx={{ ...primaryBtnSx, ...startIconSx(8) }}>
                          {t.addChild}
                        </Button>
                      </Box>
                    ) : (
                      <EmptyState icon={BarChart3} title={t.selectChild} hint={t.selectChildHint} />
                    )
                  ) : (
                    <>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 2 }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="h6" component="h2" sx={{ color: C.text, fontWeight: 600, fontSize: '1.25rem' }}>
                            <bdi>{selectedChild.name}</bdi>
                          </Typography>
                          <Typography variant="body2" sx={{ color: C.text2, ...NUM }}>
                            {t.linked(formatDate(selectedChild.linkedAt, t))}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                          <Button
                            onClick={openReport}
                            startIcon={<FileText {...ICON} />}
                            sx={{ ...secondaryBtnSx, ...startIconSx(8) }}
                          >
                            {t.viewReport}
                          </Button>
                          <Tooltip title={t.remove}>
                            <IconButton
                              onClick={() => handleRemoveChild(selectedChild.email, selectedChild.name)}
                              aria-label={t.remove}
                              sx={{ ...iconBtnSx, '&:hover': { background: C.dangerSoft, color: C.danger } }}
                            >
                              <Trash2 {...ICON} />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>

                      <Tabs
                        value={activeTab}
                        onChange={(e, v) => setActiveTab(v)}
                        variant="scrollable"
                        scrollButtons={false}
                        sx={tabsSx}
                      >
                        {t.tabs.map(label => <Tab key={label} label={label} />)}
                      </Tabs>

                      {tabPanels[activeTab]()}
                    </>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          <AddChildModal open={showAddChild} onClose={() => setShowAddChild(false)} onAddChild={handleAddChild} />
          <SettingsModal open={showSettings} onClose={() => setShowSettings(false)} parentData={parentData} onSave={handleSaveSettings} />
          <ConfirmDialog
            open={!!confirm}
            title={confirm?.title}
            body={confirm?.body}
            action={confirm?.action}
            onCancel={() => setConfirm(null)}
            onConfirm={() => { const run = confirm?.onConfirm; setConfirm(null); if (run) run(); }}
          />

          {reportEmail && (
            <StudentProgressReport
              userEmail={parentData.email}
              initialEmail={reportEmail}
              language={language}
              onClose={() => setReportEmail(null)}
            />
          )}

          <Snackbar
            open={snackbar.open}
            autoHideDuration={3000}
            onClose={() => setSnackbar({ ...snackbar, open: false })}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          >
            {/* Logical margins, so the icon and close button sit right in Arabic too */}
          <Alert
              onClose={() => setSnackbar({ ...snackbar, open: false })}
              severity={snackbar.severity}
              variant="filled"
              sx={{ borderRadius: '10px', boxShadow: 'var(--mz-shadow-md)', '& .MuiAlert-icon': { marginLeft: 0, marginRight: 0, marginInlineEnd: '12px' }, '& .MuiAlert-action': { marginLeft: 0, marginRight: 0, paddingLeft: 0, marginInlineStart: 'auto', marginInlineEnd: '-8px', paddingInlineStart: '16px' } }}
            >
              {snackbar.message}
            </Alert>
          </Snackbar>
        </Container>
      </Box>
    </LangContext.Provider>
  );
};

/* ---------------------------------------------------------------------------
   Overview — how it is going, and what to do next, at a glance
   --------------------------------------------------------------------------- */
const Figure = ({ label, value, meta, star }) => (
  <Box>
    <Typography variant="body2" sx={{ color: C.text2 }}>{label}</Typography>
    <Typography component="div" sx={{ color: C.text, fontSize: '1.75rem', fontWeight: 500, lineHeight: 1.15, mt: 0.75, display: 'flex', alignItems: 'center', gap: 0.75, ...NUM }}>
      {star !== undefined && (
        <Box component="span" sx={{ display: 'inline-flex', color: star ? C.star : C.text3, opacity: star ? 1 : 0.5 }}>
          <StarMark size={18} />
        </Box>
      )}
      <bdi>{value}</bdi>
    </Typography>
    {meta && <Typography variant="body2" sx={{ color: C.text3, mt: 0.5, fontSize: '0.8125rem' }}>{meta}</Typography>}
  </Box>
);

const OverviewTab = ({ child, snap, stats, onReport }) => {
  const { t } = useLang();
  if (!snap) return null;
  const status = getLearnerStatus(snap);
  const nextId = snap.next?.id || 'alphabet';
  const topicName = TOPIC_NAMES[t.lang][nextId];
  const recs = generateLearningRecommendations(stats, child, t.lang, snap).slice(0, 2);

  const strip = (i) => ({
    p: 2.5,
    borderInlineStart: { xs: i % 2 === 1 ? `1px solid ${C.border}` : 'none', md: i === 0 ? 'none' : `1px solid ${C.border}` },
    borderTop: { xs: i >= 2 ? `1px solid ${C.border}` : 'none', md: 'none' }
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Status: one line that says how things stand */}
      <Card sx={cardSx}>
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
            <StatusDot status={status} />
            <Typography sx={{ color: C.text, fontWeight: 600, fontSize: '1.0625rem' }}>{t.status[status]}</Typography>
            {status !== 'new' && snap.idleDays !== null && (
              <Typography variant="body2" sx={{ color: C.text2 }}>· {t.seen(snap.idleDays)}</Typography>
            )}
          </Box>
          {status === 'new' && (
            <Typography variant="body2" sx={{ color: C.text2 }}>{t.newHint}</Typography>
          )}
          {status !== 'new' && (
            <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
              <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
                <Typography variant="body2" sx={{ color: C.text, fontWeight: 500, mb: 0.75 }}>
                  {snap.allDone ? t.allDone : <>{t.learningNow(topicName)} · <Box component="span" sx={{ color: C.text2, fontWeight: 400 }}>{t.learnedPct(snap.next?.percent || 0)}</Box></>}
                </Typography>
                {!snap.allDone && <Box sx={{ maxWidth: 360 }}><TopicBar id={nextId} value={snap.next?.percent || 0} label={topicName} /></Box>}
              </Box>
              <Typography variant="body2" sx={{ color: snap.today.reached ? C.success : C.text2, ...NUM }}>
                {snap.today.reached ? t.todayDone : t.today(snap.today.count, snap.today.goal)}
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* The figures */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
          border: `1px solid ${C.border}`,
          borderRadius: '16px',
          background: C.surface,
          overflow: 'hidden'
        }}
      >
        <Box sx={strip(0)}><Figure label={t.topicsDone} value={<>{snap.topicsDone} <Box component="span" sx={{ fontSize: '0.9375rem', color: C.text3 }}>{t.ofFour}</Box></>} meta={t.allTime} /></Box>
        <Box sx={strip(1)}><Figure label={t.recentTests} value={snap.recentAvg === null ? '—' : `${snap.recentAvg}%`} meta={t.recentTestsMeta(snap.testsCount)} /></Box>
        <Box sx={strip(2)}>
          <Figure
            label={t.streak}
            star={snap.currentStreak > 0}
            value={<>{snap.currentStreak} <Box component="span" sx={{ fontSize: '0.9375rem', color: C.text3 }}>{t.days(snap.currentStreak)}</Box></>}
            meta={snap.longestStreak > snap.currentStreak ? t.best(snap.longestStreak) : null}
          />
        </Box>
        <Box sx={strip(3)}><Figure label={t.points} star={snap.points > 0} value={snap.points} meta={`${t.badges}: ${snap.badges.length}`} /></Box>
      </Box>

      {/* What to do next */}
      <Card sx={cardSx}>
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 1 }}>
            <Typography component="h3" sx={sectionTitleSx}>{t.whatNext}</Typography>
            <Button onClick={onReport} startIcon={<FileText size={16} strokeWidth={1.75} />} sx={{ ...quietBtnSx, color: C.accentText, ...startIconSx(6) }}>
              {t.viewReport}
            </Button>
          </Box>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {recs.map((rec, i) => (
              <Box component="li" key={rec.title} sx={{ display: 'flex', gap: 1.5, py: 1.5, borderTop: i === 0 ? 'none' : `1px solid ${C.border}` }}>
                <Box sx={{ color: i === 0 ? C.accentText : C.text3, pt: 0.25, flexShrink: 0 }}><Lightbulb {...ICON} aria-hidden="true" /></Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ color: C.text, fontWeight: 500 }}>{rec.title}</Typography>
                  <Typography variant="body2" sx={{ color: C.text2 }}>{rec.description}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* The AI tutor, in brief */}
      <Card sx={cardSx}>
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <Typography variant="body2" sx={{ color: C.text2, mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
            <MessageCircle size={16} strokeWidth={1.75} aria-hidden="true" />
            {t.tutorWeek}
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' }, gap: 2 }}>
            {[
              [t.tutorTime, formatTime(stats?.totalTimeSpent || 0, t)],
              [t.chats, stats?.totalSessions || 0],
              [t.messages, stats?.totalMessages || 0],
              [t.lastChat, child.lastActivity
                ? new Date(child.lastActivity).toLocaleDateString(t.locale, { day: 'numeric', month: 'short' })
                : t.never]
            ].map(([label, value]) => (
              <Box key={label}>
                <Typography variant="body2" sx={{ color: C.text3, fontSize: '0.8125rem' }}>{label}</Typography>
                <Typography sx={{ color: C.text, fontWeight: 500, fontSize: '1.125rem', ...NUM }}><bdi>{value}</bdi></Typography>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};

/* ---------------------------------------------------------------------------
   Progress — the topics and the tests
   --------------------------------------------------------------------------- */
const ProgressTab = ({ snap }) => {
  const { t } = useLang();
  if (!snap) return null;
  const tests = snap.quizzes.slice(0, 6);
  const scoreTone = (s) => (s >= 90 ? C.success : s < 60 ? C.warning : C.text);

  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, md: 5 }}>
        <Card sx={{ ...cardSx, height: '100%' }}>
          <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
            <Typography component="h3" sx={sectionTitleSx}>{t.topics}</Typography>
            <Typography variant="body2" sx={{ color: C.text3, mb: 2 }}>{t.topicsCaption}</Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {snap.topics.map((topic) => {
                const name = TOPIC_NAMES[t.lang][topic.id];
                return (
                  <Box key={topic.id}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="body2" sx={{ color: C.text }}>{name}</Typography>
                      <Typography variant="body2" sx={{ color: C.text2, display: 'inline-flex', alignItems: 'center', gap: 0.5, ...NUM }}>
                        {topic.percent >= 100 && <Box component="span" sx={{ color: C.star, display: 'inline-flex' }}><StarMark size={14} /></Box>}
                        {topic.percent}%
                      </Typography>
                    </Box>
                    <TopicBar id={topic.id} value={topic.percent} label={name} />
                  </Box>
                );
              })}
            </Box>
          </CardContent>
        </Card>
      </Grid>
      <Grid size={{ xs: 12, md: 7 }}>
        <Card sx={{ ...cardSx, height: '100%' }}>
          <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2 } }}>
            <Typography component="h3" sx={{ ...sectionTitleSx, mb: 1 }}>{t.testsTitle}</Typography>
            {tests.length === 0 ? (
              <Box sx={{ display: 'flex', gap: 1.5, py: 1.5 }}>
                <Box sx={{ color: C.text3, flexShrink: 0 }}><ClipboardList {...ICON} aria-hidden="true" /></Box>
                <Box>
                  <Typography variant="body2" sx={{ color: C.text, fontWeight: 500 }}>{t.noTests}</Typography>
                  <Typography variant="body2" sx={{ color: C.text2 }}>{t.noTestsHint}</Typography>
                </Box>
              </Box>
            ) : (
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {tests.map((q, i) => (
                  <Box
                    component="li"
                    key={`${quizDate(q)}-${i}`}
                    sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto 3.5em', alignItems: 'center', gap: 2, minHeight: 48, py: 0.75, borderTop: i === 0 ? 'none' : `1px solid ${C.border}` }}
                  >
                    <Typography variant="body2" sx={{ color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <bdi>{translateQuizName(q.quizName, t.lang)}</bdi>
                    </Typography>
                    <Typography variant="body2" sx={{ color: C.text3, fontSize: '0.8125rem', ...NUM }}>
                      {new Date(quizDate(q)).toLocaleDateString(t.locale, { day: 'numeric', month: 'short' })}
                    </Typography>
                    <Typography variant="body2" sx={{ color: scoreTone(q.score || 0), fontWeight: 500, textAlign: 'end', ...NUM }}>
                      {q.score || 0}%
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );
};

/* ---------------------------------------------------------------------------
   AI tutor — time per day (today in the accent), chats per day, trends
   --------------------------------------------------------------------------- */
const insightIcon = (type) => {
  if (type === 'positive') return { Icon: Check, color: C.success };
  if (type === 'concern') return { Icon: AlertCircle, color: C.warning };
  return { Icon: Info, color: C.text3 };
};

const TutorTab = ({ stats, twoWeeks }) => {
  const { t } = useLang();
  const k = useChartTokens();
  const data = stats?.dailyActivity ? stats.dailyActivity.slice(-7) : [];
  const hasData = data.some(d => d.timeSpent > 0 || d.sessions > 0);
  const insights = hasData ? getLearningInsights(twoWeeks || stats, t.lang) : [];

  if (!hasData) {
    return <EmptyState icon={MessageCircle} title={t.noTutor} hint={t.noTutorHint} />;
  }

  const maxSessions = Math.max(1, ...data.map(d => d.sessions || 0));

  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, md: 8 }}>
        <Card sx={{ ...cardSx, height: '100%' }}>
          <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2 } }}>
            <Typography component="h3" sx={sectionTitleSx}>{t.tutorChart}</Typography>
            <Typography variant="body2" sx={{ color: C.text3, mb: 2 }}>{t.minutes} · {t.last7}</Typography>
            <Box sx={{ width: '100%', height: 260 }} dir="ltr" role="img" aria-label={`${t.tutorChart}, ${t.last7}: ${data.map(d => `${weekday(d.date, t)} ${d.timeSpent}`).join(', ')}`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid vertical={false} stroke={k.grid} />
                  <XAxis dataKey="date" {...axisProps(k)} tickFormatter={(d) => weekday(d, t)} />
                  <YAxis {...axisProps(k)} axisLine={false} allowDecimals={false} width={44} />
                  <RechartsTooltip {...tooltipProps(k)} cursor={{ fill: k.grid, opacity: 0.5 }} labelFormatter={(d) => formatDate(d, t, { weekday: 'long', day: 'numeric', month: 'short' })} formatter={(v) => [`${v} ${t.minutes}`, t.tutorTime]} />
                  <Bar dataKey="timeSpent" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}>
                    {data.map((d, i) => (
                      <Cell key={d.date} fill={i === data.length - 1 ? k.accent : k.neutral} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </CardContent>
        </Card>
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>
        <Card sx={{ ...cardSx, height: '100%' }}>
          <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
            <Typography component="h3" sx={sectionTitleSx}>{t.chatsPerDay}</Typography>
            <Typography variant="body2" sx={{ color: C.text3, mb: 2 }}>{t.last7}</Typography>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {data.map(d => (
                <Box component="li" key={d.date} sx={{ display: 'grid', gridTemplateColumns: '56px 1fr 24px', alignItems: 'center', gap: 1.5 }}>
                  <Typography variant="body2" sx={{ color: C.text2 }}>{weekday(d.date, t)}</Typography>
                  {/* Inline backgrounds: the bar is data, so high contrast keeps it */}
                  <Box sx={{ height: 6, borderRadius: '3px', overflow: 'hidden' }} style={{ background: 'var(--mz-surface-3)' }}>
                    <Box sx={{ height: '100%', borderRadius: '3px' }} style={{ width: `${((d.sessions || 0) / maxSessions) * 100}%`, background: 'var(--mz-text-3)' }} />
                  </Box>
                  <Typography variant="body2" sx={{ color: C.text, textAlign: 'end', ...NUM }}>{d.sessions || 0}</Typography>
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
      </Grid>

      {stats.topicsExplored?.length > 0 && (
        <Grid size={{ xs: 12, md: insights.length > 0 ? 5 : 12 }}>
          <Card sx={{ ...cardSx, height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Typography component="h3" sx={{ ...sectionTitleSx, mb: 1.5 }}>{t.topicsExplored}</Typography>
              <Box component="ul" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, listStyle: 'none', m: 0, p: 0 }}>
                {stats.topicsExplored.map((topic) => (
                  <Box
                    component="li"
                    key={topic}
                    sx={{ px: 1.5, py: 0.5, borderRadius: '8px', background: C.surface2, border: `1px solid ${C.border}`, color: C.text, fontSize: '0.875rem' }}
                  >
                    <bdi>{TOPIC_NAMES[t.lang][String(topic).toLowerCase()] || topic}</bdi>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      )}

      {insights.length > 0 && (
        <Grid size={{ xs: 12, md: stats.topicsExplored?.length > 0 ? 7 : 12 }}>
          <Card sx={{ ...cardSx, height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Typography component="h3" sx={{ ...sectionTitleSx, mb: 1 }}>{t.insights}</Typography>
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {insights.map((insight, i) => {
                  const { Icon, color } = insightIcon(insight.type);
                  return (
                    <Box component="li" key={insight.title} sx={{ display: 'flex', gap: 1.5, py: 1.5, borderTop: i === 0 ? 'none' : `1px solid ${C.border}` }}>
                      <Box sx={{ color, pt: 0.25, flexShrink: 0 }}><Icon {...ICON} aria-hidden="true" /></Box>
                      <Box>
                        <Typography variant="body2" sx={{ color: C.text, fontWeight: 500 }}>{insight.title}</Typography>
                        <Typography variant="body2" sx={{ color: C.text2 }}>{insight.description}</Typography>
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      )}
    </Grid>
  );
};

/* ---------------------------------------------------------------------------
   Focus areas
   --------------------------------------------------------------------------- */
const ImprovementsTab = ({ child, stats, snap }) => {
  const { t } = useLang();
  const improvements = analyzeAreasForImprovement(stats, child, t.lang, snap);
  const score = calculateImprovementScore(stats, child, snap);
  const recommendations = generateLearningRecommendations(stats, child, t.lang, snap);

  const rowSx = (i) => ({ display: 'flex', gap: 1.5, py: 1.5, borderTop: i === 0 ? 'none' : `1px solid ${C.border}` });
  const severityColor = { high: C.warning, medium: C.text3, low: C.text3 };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card sx={cardSx}>
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
          <Typography variant="body2" sx={{ color: C.text2 }}>{t.learningScore}</Typography>
          <Typography sx={{ color: C.text, fontSize: '2.25rem', fontWeight: 500, lineHeight: 1.15, mt: 0.75, ...NUM }}>
            <bdi>{score}<Box component="span" sx={{ color: C.text3, fontSize: '1rem', marginInlineStart: '4px' }}>/100</Box></bdi>
          </Typography>
          <LinearProgress
            variant="determinate"
            value={score}
            aria-label={t.learningScore}
            sx={{
              mt: 1.5,
              height: 6,
              borderRadius: '3px',
              background: C.surface3,
              '& .MuiLinearProgress-bar': { background: C.accent, borderRadius: '3px' },
              // Fill from the start edge in either direction
              '[dir="rtl"] &': { transform: 'scaleX(-1)' }
            }}
          />
          <Typography variant="body2" sx={{ color: C.text3, mt: 1, fontSize: '0.8125rem' }}>{t.scoreMeta}</Typography>
        </CardContent>
      </Card>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ ...cardSx, height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2 } }}>
              <Typography component="h3" sx={{ ...sectionTitleSx, mb: 1 }}>{t.focusAreas}</Typography>
              {improvements.length === 0 ? (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.5, color: C.text2 }}>
                  <Check {...ICON} style={{ color: 'var(--mz-success)' }} aria-hidden="true" />
                  <Typography variant="body2" sx={{ color: C.text2 }}>{t.noConcerns}</Typography>
                </Box>
              ) : (
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                  {improvements.map((imp, i) => (
                    <Box component="li" key={imp.issue} sx={rowSx(i)}>
                      <Box sx={{ color: severityColor[imp.severity], pt: 0.25, flexShrink: 0 }}><Target {...ICON} aria-hidden="true" /></Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ color: C.text, fontWeight: 500 }}>{imp.issue}</Typography>
                        <Typography variant="body2" sx={{ color: C.text2, my: 0.25 }}>{imp.description}</Typography>
                        <Typography variant="body2" sx={{ color: C.text3, fontSize: '0.8125rem' }}>{imp.suggestion}</Typography>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ ...cardSx, height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2 } }}>
              <Typography component="h3" sx={{ ...sectionTitleSx, mb: 1 }}>{t.recommendations}</Typography>
              {recommendations.length === 0 ? (
                <Typography variant="body2" sx={{ color: C.text2, py: 1.5 }}>{t.noRecs}</Typography>
              ) : (
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                  {recommendations.map((rec, i) => (
                    <Box component="li" key={rec.title} sx={rowSx(i)}>
                      <Box sx={{ color: rec.priority === 'high' ? C.accentText : C.text3, pt: 0.25, flexShrink: 0 }}><Lightbulb {...ICON} aria-hidden="true" /></Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ color: C.text, fontWeight: 500 }}>{rec.title}</Typography>
                        <Typography variant="body2" sx={{ color: C.text2, my: 0.25 }}>{rec.description}</Typography>
                        {t.priority[rec.priority] && (
                          <Typography variant="body2" sx={{ color: C.text3, fontSize: '0.8125rem' }}>{t.priority[rec.priority]}</Typography>
                        )}
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

/* ---------------------------------------------------------------------------
   Badges — earned, so each carries the star
   --------------------------------------------------------------------------- */
const AchievementsTab = ({ child, snap }) => {
  const { t } = useLang();
  // Badges from lessons and tests, then the tutor's own
  const learning = (snap?.badges || []).map((b) => ({
    key: `l-${b.id}`,
    name: badgeName(b, t.lang),
    description: badgeDescription(b, t.lang),
    date: b.unlockedAt || b.earnedAt
  }));
  const tutor = (child?.progressData?.achievements || []).map((b) => {
    const known = t.tutorBadges[b.id];
    return {
      key: `t-${b.id}`,
      name: known ? known[0] : b.name,
      description: known ? known[1] : b.description,
      date: b.earnedAt
    };
  });
  const all = [...learning, ...tutor]
    .filter((b) => b.name)
    .sort((a, b) => (new Date(b.date || 0)) - (new Date(a.date || 0)));

  if (all.length === 0) {
    return <EmptyState icon={Award} title={t.noBadges} hint={t.noBadgesHint} />;
  }
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, border: `1px solid ${C.border}`, borderRadius: '12px', overflow: 'hidden' }}>
      {all.map((ach, i) => (
        <Box
          component="li"
          key={ach.key}
          sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.5, minHeight: 64, borderTop: i === 0 ? 'none' : `1px solid ${C.border}` }}
        >
          <Box sx={{ width: 36, height: 36, borderRadius: '10px', background: 'var(--mz-star-soft)', color: C.star, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <StarMark size={18} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" sx={{ color: C.text, fontWeight: 500 }}>{ach.name}</Typography>
            {ach.description && <Typography variant="body2" sx={{ color: C.text2 }}>{ach.description}</Typography>}
          </Box>
          {ach.date && (
            <Typography variant="body2" sx={{ color: C.text3, fontSize: '0.8125rem', flexShrink: 0, ...NUM }}>
              {formatDate(ach.date, t, { day: 'numeric', month: 'short' })}
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
};

/* ---------------------------------------------------------------------------
   Dialogs
   --------------------------------------------------------------------------- */
const DialogShell = ({ open, onClose, title, children, maxWidth = 'sm' }) => {
  const { isRtl } = useLang();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={maxWidth}
      fullWidth
      PaperProps={{ sx: dialogPaperSx, dir: isRtl ? 'rtl' : 'ltr' }}
      slotProps={{ backdrop: { sx: { background: 'var(--mz-scrim)' } } }}
    >
      <DialogTitle sx={{ color: C.text, fontWeight: 600, fontSize: '1.125rem', pt: 3, px: 3 }}>{title}</DialogTitle>
      {children}
    </Dialog>
  );
};

const actionsSx = { px: 3, pb: 3, pt: 1, gap: 1 };

/** A calm in-app "are you sure", in the parent's language */
const ConfirmDialog = ({ open, title, body, action, onCancel, onConfirm }) => {
  const { t } = useLang();
  return (
    <DialogShell open={open} onClose={onCancel} title={title} maxWidth="xs">
      <DialogContent sx={{ px: 3 }}>
        <Typography variant="body2" sx={{ color: C.text2, lineHeight: 1.6 }}>{body}</Typography>
      </DialogContent>
      <DialogActions sx={actionsSx}>
        <Button onClick={onCancel} sx={quietBtnSx} autoFocus>{t.cancel}</Button>
        <Button onClick={onConfirm} variant="contained" sx={dangerBtnSx}>{action}</Button>
      </DialogActions>
    </DialogShell>
  );
};

// Add Child modal
const AddChildModal = ({ open, onClose, onAddChild }) => {
  const { t } = useLang();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  useEffect(() => { if (open) { setEmail(''); setName(''); } }, [open]);
  const submit = (e) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    // On failure the dialog stays open with what was typed, so a typo can be fixed
    if (clean) onAddChild(clean, name.trim() || clean);
  };
  return (
    <DialogShell open={open} onClose={onClose} title={t.addChildTitle}>
      <form onSubmit={submit}>
        <DialogContent sx={{ px: 3 }}>
          <Typography variant="body2" sx={{ color: C.text2, mb: 2 }}>{t.addChildInfo}</Typography>
          <TextField margin="dense" autoFocus label={t.childEmail} type="email" fullWidth required value={email} onChange={(e) => setEmail(e.target.value)} inputProps={{ dir: 'ltr', autoComplete: 'off' }} sx={{ ...fieldSx, mb: 2 }} />
          <TextField margin="dense" label={t.displayName} fullWidth value={name} onChange={(e) => setName(e.target.value)} helperText={t.displayNameHelp} inputProps={{ maxLength: 40 }} sx={fieldSx} />
        </DialogContent>
        <DialogActions sx={actionsSx}>
          <Button onClick={onClose} sx={quietBtnSx}>{t.cancel}</Button>
          <Button type="submit" variant="contained" sx={primaryBtnSx}>{t.add}</Button>
        </DialogActions>
      </form>
    </DialogShell>
  );
};

// Settings modal
const DEFAULT_SETTINGS = { allowedHours: { start: '09:00', end: '21:00' } };

const SettingsModal = ({ open, onClose, parentData, onSave }) => {
  const { t } = useLang();
  const [settings, setSettings] = useState(parentData?.settings || DEFAULT_SETTINGS);

  useEffect(() => {
    if (open) setSettings(parentData?.settings || DEFAULT_SETTINGS);
  }, [open, parentData]);

  const start = settings.allowedHours?.start || '09:00';
  const end = settings.allowedHours?.end || '21:00';
  const invalid = end <= start;

  return (
    <DialogShell open={open} onClose={onClose} title={t.settingsTitle}>
      <DialogContent sx={{ px: 3 }}>
        <Typography variant="body2" sx={{ color: C.text, fontWeight: 500, mb: 0.5 }}>{t.allowedHours}</Typography>
        <Typography variant="body2" sx={{ color: C.text2, mb: 2.5 }}>
          {t.allowedHoursHint}
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <TextField
            label={t.start}
            type="time"
            fullWidth
            value={start}
            onChange={(e) => setSettings({ ...settings, allowedHours: { ...settings.allowedHours, start: e.target.value } })}
            InputLabelProps={{ shrink: true }}
            inputProps={{ dir: 'ltr' }}
            sx={fieldSx}
          />
          <TextField
            label={t.end}
            type="time"
            fullWidth
            value={end}
            error={invalid}
            onChange={(e) => setSettings({ ...settings, allowedHours: { ...settings.allowedHours, end: e.target.value } })}
            InputLabelProps={{ shrink: true }}
            inputProps={{ dir: 'ltr' }}
            sx={fieldSx}
          />
        </Box>
        {invalid && (
          <Typography variant="body2" role="alert" sx={{ color: C.danger, mt: 1.5 }}>{t.endBeforeStart}</Typography>
        )}
      </DialogContent>
      <DialogActions sx={actionsSx}>
        <Button onClick={onClose} sx={quietBtnSx}>{t.cancel}</Button>
        <Button onClick={() => onSave(settings)} variant="contained" disabled={invalid} sx={{ ...primaryBtnSx, '&.Mui-disabled': { background: C.surface3, color: C.text3 } }}>
          {t.save}
        </Button>
      </DialogActions>
    </DialogShell>
  );
};

export default ParentDashboard;
