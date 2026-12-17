// src/components/TeacherDashboard.js - Teacher dashboard: classes, students,
// leaderboard and class analytics. Colors come from the --mz-* tokens so the
// page follows light, dark and high-contrast modes like the rest of the app.

import React, { useState, useEffect, useCallback, useRef, createContext, useContext } from 'react';
import {
  Box,
  Card,
  CardContent,
  Grid,
  Typography,
  Button,
  IconButton,
  Tab,
  Tabs,
  Avatar,
  Alert,
  Snackbar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Tooltip,
  Container,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  InputAdornment
} from '@mui/material';
import {
  Users,
  UserPlus,
  ArrowLeft,
  BookOpen,
  Award,
  Plus,
  Trash2,
  School,
  BarChart3,
  Trophy,
  Target,
  Clock,
  ThumbsUp,
  ThumbsDown,
  Gift,
  Copy,
  Check,
  Search,
  Pencil,
  FileText,
  AlertCircle
} from 'lucide-react';
import StarMark from './StarMark';
import StudentProgressReport from './StudentProgressReport';
import {
  createClass,
  getTeacherClasses,
  enrollStudent,
  removeStudentFromClass,
  awardPoints,
  getClassLeaderboard,
  getClassStatistics,
  deleteClass
} from '../utils/teacherUtils';
import { ensureTeacherRecord } from '../utils/staffAccounts';
import { updateClassDetails } from '../utils/classDetails';
import {
  getLearnerSnapshot,
  getLearnerStatus,
  testsAreHard,
  TOPIC_NAMES
} from '../utils/learnerSnapshot';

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
  danger: 'var(--mz-danger)',
  dangerSoft: 'var(--mz-danger-soft)',
  ring: 'var(--mz-ring)'
};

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
  '&.Mui-disabled': { background: C.surface3, color: C.text3 },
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

const dangerIconBtnSx = {
  ...iconBtnSx,
  '&:hover': { background: C.dangerSoft, color: C.danger }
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
  '& input::placeholder, & textarea::placeholder': { color: C.text3, opacity: 1 },
  // MUI places the floating label and its notch with physical left offsets
  // (the app has no RTL style plugin), so in Arabic the label sat on the left
  // with the border running through it. Mirror both to the right.
  '[dir="rtl"] & .MuiInputLabel-root': { left: 'auto', right: 28, transformOrigin: 'top right' },
  '[dir="rtl"] & .MuiOutlinedInput-notchedOutline': { textAlign: 'right' },
  '[dir="rtl"] & .MuiFormHelperText-root': { textAlign: 'right' },
  '& input[type="number"]': NUM,
  // Native controls (the number spinner) follow the page theme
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

const avatarSx = (size = 36) => ({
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
  '& .MuiTabs-indicator': { background: C.accent, height: 2, borderRadius: 0 }
};

const emptySx = {
  textAlign: 'center',
  py: 6,
  px: 3,
  border: `1px dashed ${C.borderStrong}`,
  borderRadius: '16px',
  color: C.text3
};

/* ---------------------------------------------------------------------------
   Copy (EN / AR)
   --------------------------------------------------------------------------- */
/* Arabic counted nouns: 1 and 2 have their own forms, 3–10 take the plural,
   11 and up the singular. */
const arCount = (n, one, two, few, many) => {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
};

const STRINGS = {
  en: {
    title: 'Teacher dashboard',
    back: 'Back to home',
    notFoundTitle: 'Teacher account not found',
    notFoundBody: 'Your teacher data could not be loaded. Sign in again to continue.',
    backToSignIn: 'Back to sign in',
    newClass: 'New class',
    classes: 'Classes',
    noClasses: 'No classes yet',
    noClassesHint: 'Create a class, then share its join code with your students',
    students: (n) => `${n} ${n === 1 ? 'student' : 'students'}`,
    selectClass: 'Select a class',
    selectClassHint: 'Choose a class on the side, or create your first one',
    grade: 'Grade',
    copyCode: 'Copy join code',
    copied: 'Copied',
    joinCode: 'Join code',
    addStudent: 'Add student',
    deleteClass: 'Delete class',
    tabStudents: 'Students',
    tabLeaderboard: 'Leaderboard',
    tabAnalytics: 'Analytics',
    search: 'Search',
    noStudents: 'No students yet',
    noStudentsHint: 'Add students by email, or share the join code with them',
    noMatches: 'No students match your search',
    points: 'Points',
    pointsShort: 'pts',
    award: 'Award',
    removeStudent: (name) => `Remove ${name}`,
    noLeaderboard: 'No rankings yet',
    noLeaderboardHint: 'Award points to a student and the ranking appears here',
    rank: 'Rank',
    student: 'Student',
    badges: 'Badges',
    noAnalytics: 'No analytics yet',
    noAnalyticsHint: 'Analytics appear once the class has students and points',
    statStudents: 'Students',
    statAwarded: 'Points awarded',
    statDeducted: 'Points deducted',
    statAverage: 'Average points',
    statAverageMeta: 'per student',
    statAllTime: 'all time',
    topStudent: 'Top student',
    pointsCount: (n) => `${n} points`,
    created: 'Class created',
    createFailed: 'Could not create the class',
    enrolled: 'Student added',
    enrollFailed: 'Could not add the student',
    awardFailed: 'Could not update points',
    removed: 'Student removed',
    removeFailed: 'Could not remove the student',
    deleted: 'Class deleted',
    deleteFailed: 'Could not delete the class',
    pointsToast: (p) => `${p > 0 ? '+' : '−'}${Math.abs(p)} ${Math.abs(p) === 1 ? 'point' : 'points'}`,
    // Create class
    newClassTitle: 'New class',
    className: 'Class name',
    subject: 'Subject',
    gradeLabel: 'Grade',
    gradePlaceholder: 'For example 5, K-2, 10-12',
    cancel: 'Cancel',
    create: 'Create',
    // Add student
    addStudentTitle: (cls) => (cls ? `Add a student to ${cls}` : 'Add a student'),
    addStudentInfo: 'The student needs a student account with this email first',
    studentEmail: 'Student email',
    add: 'Add',
    // Award
    awardTitle: (name) => `Award points to ${name}`,
    presets: 'Quick choices',
    presetLabels: {
      excellent: 'Excellent work',
      good: 'Good job',
      participation: 'Took part',
      homework: 'Homework',
      helpingOthers: 'Helped others',
      lateWork: 'Late work',
      disruptive: 'Disruptive',
      incomplete: 'Incomplete'
    },
    pointsLabel: 'Points',
    reason: 'Reason (optional)',
    awarded: 'Points awarded',
    deducted: 'Points deducted',
    awardBtn: (n) => `Award ${n} ${n === 1 ? 'point' : 'points'}`,
    deductBtn: (n) => `Deduct ${n} ${n === 1 ? 'point' : 'points'}`,
    pointsRange: 'Enter a number from −100 to 100, not 0',
    // Edit class
    editClass: 'Edit class',
    editClassTitle: 'Edit class',
    save: 'Save',
    updated: 'Class updated',
    updateFailed: 'Could not update the class',
    // Confirm
    remove: 'Remove',
    delete: 'Delete',
    confirmRemoveTitle: 'Remove student',
    confirmRemoveBody: (name) => `${name} will leave this class and lose the points earned in it.`,
    confirmDeleteTitle: 'Delete class',
    confirmDeleteBody: (name) => `“${name}” and its student list will be deleted. This cannot be undone.`,
    // Learning, per student
    report: 'Report',
    viewReport: (name) => `Progress report for ${name}`,
    learning: (topic, pct) => `${topic} · ${pct}%`,
    allDone: 'All topics finished',
    notStarted: 'Not started yet',
    seen: (d) => (d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`),
    lastSeen: (d) => `last seen ${d}`,
    needsAttention: 'Needs attention',
    needsAttentionHint: 'Students who have not learned for a week, find the tests hard, or have not started',
    nobodyNeedsAttention: 'Everyone is learning regularly',
    reasonAway: (d) => `No learning for ${d} days`,
    reasonHard: (avg) => `Recent tests average ${avg}%`,
    reasonNew: 'Has not started yet',
    // Errors from the data layer, in the teacher's language
    errStudentNotFound: 'No student account uses this email. The student needs to sign up first',
    errNotStudent: 'This email belongs to a teacher or parent account, not a student',
    errAlreadyEnrolled: 'This student is already in the class',
    errNoName: 'Give the class a name',
    copyFailed: 'Copy did not work. Select the code and copy it by hand'
  },
  ar: {
    title: 'لوحة المعلم',
    back: 'العودة إلى الرئيسية',
    notFoundTitle: 'لم يُعثر على حساب المعلم',
    notFoundBody: 'تعذّر تحميل بيانات المعلم. سجّل الدخول مرة أخرى للمتابعة.',
    backToSignIn: 'العودة إلى تسجيل الدخول',
    newClass: 'صف جديد',
    classes: 'الصفوف',
    noClasses: 'لا توجد صفوف بعد',
    noClassesHint: 'أنشئ صفًا، ثم شارك رمز الانضمام مع طلابك',
    students: (n) => arCount(n, 'طالب واحد', 'طالبان', 'طلاب', 'طالبًا'),
    selectClass: 'اختر صفًا',
    selectClassHint: 'اختر صفًا من القائمة الجانبية، أو أنشئ صفك الأول',
    grade: 'الصف',
    copyCode: 'نسخ رمز الانضمام',
    copied: 'تم النسخ',
    joinCode: 'رمز الانضمام',
    addStudent: 'إضافة طالب',
    deleteClass: 'حذف الصف',
    tabStudents: 'الطلاب',
    tabLeaderboard: 'الترتيب',
    tabAnalytics: 'الإحصاءات',
    search: 'بحث',
    noStudents: 'لا يوجد طلاب بعد',
    noStudentsHint: 'أضف الطلاب بالبريد الإلكتروني، أو شارك رمز الانضمام معهم',
    noMatches: 'لا يوجد طلاب يطابقون البحث',
    points: 'النقاط',
    pointsShort: 'نقطة',
    award: 'منح',
    removeStudent: (name) => `إزالة ${name}`,
    noLeaderboard: 'لا يوجد ترتيب بعد',
    noLeaderboardHint: 'امنح نقاطًا لطالب وسيظهر الترتيب هنا',
    rank: 'الترتيب',
    student: 'الطالب',
    badges: 'الشارات',
    noAnalytics: 'لا توجد إحصاءات بعد',
    noAnalyticsHint: 'تظهر الإحصاءات عندما يضم الصف طلابًا ونقاطًا',
    statStudents: 'الطلاب',
    statAwarded: 'النقاط الممنوحة',
    statDeducted: 'النقاط المخصومة',
    statAverage: 'متوسط النقاط',
    statAverageMeta: 'لكل طالب',
    statAllTime: 'منذ البداية',
    topStudent: 'الطالب الأعلى نقاطًا',
    pointsCount: (n) => arCount(n, 'نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة'),
    created: 'تم إنشاء الصف',
    createFailed: 'تعذّر إنشاء الصف',
    enrolled: 'تمت إضافة الطالب',
    enrollFailed: 'تعذّرت إضافة الطالب',
    awardFailed: 'تعذّر تحديث النقاط',
    removed: 'تمت إزالة الطالب',
    removeFailed: 'تعذّرت إزالة الطالب',
    deleted: 'تم حذف الصف',
    deleteFailed: 'تعذّر حذف الصف',
    pointsToast: (p) => `${p > 0 ? '+' : '−'}${arCount(Math.abs(p), '1 نقطة', '2 نقطة', 'نقاط', 'نقطة')}`,
    newClassTitle: 'صف جديد',
    className: 'اسم الصف',
    subject: 'المادة',
    gradeLabel: 'الصف الدراسي',
    gradePlaceholder: 'مثلًا 5 أو 10-12',
    cancel: 'إلغاء',
    create: 'إنشاء',
    addStudentTitle: (cls) => (cls ? `إضافة طالب إلى ${cls}` : 'إضافة طالب'),
    addStudentInfo: 'يجب أن يكون لدى الطالب حساب طالب بهذا البريد أولًا',
    studentEmail: 'بريد الطالب الإلكتروني',
    add: 'إضافة',
    awardTitle: (name) => `منح نقاط إلى ${name}`,
    presets: 'اختيارات سريعة',
    presetLabels: {
      excellent: 'عمل ممتاز',
      good: 'أحسنت',
      participation: 'مشاركة',
      homework: 'الواجب',
      helpingOthers: 'ساعد الآخرين',
      lateWork: 'عمل متأخر',
      disruptive: 'مقاطعة',
      incomplete: 'غير مكتمل'
    },
    pointsLabel: 'النقاط',
    reason: 'السبب (اختياري)',
    awarded: 'نقاط ممنوحة',
    deducted: 'نقاط مخصومة',
    awardBtn: (n) => `منح ${arCount(n, 'نقطة واحدة', 'نقطتين', 'نقاط', 'نقطة')}`,
    deductBtn: (n) => `خصم ${arCount(n, 'نقطة واحدة', 'نقطتين', 'نقاط', 'نقطة')}`,
    pointsRange: 'أدخل رقمًا من −100 إلى 100، غير الصفر',
    editClass: 'تعديل الصف',
    editClassTitle: 'تعديل الصف',
    save: 'حفظ',
    updated: 'تم تحديث الصف',
    updateFailed: 'تعذّر تحديث الصف',
    remove: 'إزالة',
    delete: 'حذف',
    confirmRemoveTitle: 'إزالة طالب',
    confirmRemoveBody: (name) => `سيغادر ${name} هذا الصف ويفقد النقاط التي حصل عليها فيه.`,
    confirmDeleteTitle: 'حذف الصف',
    confirmDeleteBody: (name) => `سيُحذف الصف «${name}» وقائمة طلابه. لا يمكن التراجع عن ذلك.`,
    report: 'التقرير',
    viewReport: (name) => `تقرير تقدّم ${name}`,
    learning: (topic, pct) => `${topic} · ⁦${pct}%⁩`,
    allDone: 'أنهى كل المواضيع',
    notStarted: 'لم يبدأ بعد',
    seen: (d) => (d === 0 ? 'اليوم' : d === 1 ? 'أمس' : d === 2 ? 'قبل يومين' : d <= 10 ? `قبل ${d} أيام` : `قبل ${d} يومًا`),
    lastSeen: (d) => `آخر زيارة ${d}`,
    needsAttention: 'يحتاجون إلى متابعة',
    needsAttentionHint: 'طلاب لم يتعلّموا منذ أسبوع، أو يجدون الاختبارات صعبة، أو لم يبدؤوا بعد',
    nobodyNeedsAttention: 'الجميع يتعلّم بانتظام',
    reasonAway: (d) => (d <= 10 ? `لا تعلّم منذ ${d} أيام` : `لا تعلّم منذ ${d} يومًا`),
    reasonHard: (avg) => `متوسط آخر الاختبارات ⁦${avg}%⁩`,
    reasonNew: 'لم يبدأ بعد',
    errStudentNotFound: 'لا يوجد حساب طالب بهذا البريد. يجب أن يسجّل الطالب أولًا',
    errNotStudent: 'هذا البريد لحساب معلم أو ولي أمر، وليس لطالب',
    errAlreadyEnrolled: 'هذا الطالب في الصف بالفعل',
    errNoName: 'أعطِ الصف اسمًا',
    copyFailed: 'لم ينجح النسخ. حدّد الرمز وانسخه يدويًا'
  }
};

/* teacherUtils answers in English; say it in the teacher's language */
const friendlyError = (error, t, fallback) => {
  const e = (error || '').toLowerCase();
  if (e.includes('student not found') || e.includes('registered with this email')) return t.errStudentNotFound;
  if (e.includes('not registered as a student')) return t.errNotStudent;
  if (e.includes('already enrolled') || e.includes('already in')) return t.errAlreadyEnrolled;
  if (e.includes('name is required')) return t.errNoName;
  return fallback;
};

/* Copy text, falling back to a hidden textarea where the Clipboard API is
   missing (plain http, older browsers). Resolves true when it worked. */
const copyText = async (text) => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (error) {
    // fall through to the textarea route
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch (error) {
    return false;
  }
};

const LangContext = createContext({ t: STRINGS.en, isRtl: false });
const useLang = () => useContext(LangContext);

const initial = (name) => (name || '?').charAt(0).toUpperCase();

/** Points the student earned: the star marks it as earned progress. */
const EarnedPoints = ({ value, size = 14 }) => (
  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, color: C.text, fontWeight: 500, ...NUM }}>
    <Box component="span" sx={{ color: value > 0 ? C.star : C.text3, display: 'inline-flex' }}>
      <StarMark size={size} />
    </Box>
    <bdi>{value}</bdi>
  </Box>
);

const EmptyState = ({ icon: Icon, title, hint, action }) => (
  <Box sx={emptySx}>
    <Icon size={28} strokeWidth={1.5} style={{ marginBottom: 12 }} aria-hidden="true" />
    <Typography variant="body1" sx={{ color: C.text, fontWeight: 500 }}>{title}</Typography>
    {hint && (
      <Typography variant="body2" sx={{ color: C.text2, mt: 0.5, maxWidth: 440, mx: 'auto' }}>{hint}</Typography>
    )}
    {action && <Box sx={{ mt: 2.5, display: 'flex', justifyContent: 'center', gap: 1, flexWrap: 'wrap' }}>{action}</Box>}
  </Box>
);

/* ---------------------------------------------------------------------------
   Dashboard
   --------------------------------------------------------------------------- */
const TeacherDashboard = ({
  userEmail,
  onClose,
  onSignOut,
  language = 'en'
}) => {
  const t = STRINGS[language] || STRINGS.en;
  const isRtl = language === 'ar';

  const [teacherData, setTeacherData] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });

  const [showCreateClass, setShowCreateClass] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [showAwardPoints, setShowAwardPoints] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [codeCopied, setCodeCopied] = useState(false);
  const [confirm, setConfirm] = useState(null); // { title, body, action, onConfirm }
  const [reportEmail, setReportEmail] = useState(null);

  const selectedClassIdRef = useRef(null);

  // Keep ref in sync so the interval reads the latest selected id without re-running
  useEffect(() => {
    selectedClassIdRef.current = selectedClassId;
  }, [selectedClassId]);

  const reload = useCallback(() => {
    // The signed-in teacher's own record — created on the fly if it is missing,
    // never another teacher's (see utils/staffAccounts.js)
    const data = ensureTeacherRecord(userEmail);

    setTeacherData(data);
    setLoaded(true);
    if (!data) return;
    const list = getTeacherClasses(data.email);
    setClasses(list);
    // Auto-select the first class if none is selected (or the selected one is gone)
    if ((!selectedClassIdRef.current || !list.some((c) => c.id === selectedClassIdRef.current)) && list.length > 0) {
      setSelectedClassId(list[0].id);
    }
  }, [userEmail]);

  // Initial load + light auto-refresh (30s). Does NOT depend on selected class
  // so the interval is created once and selecting a class doesn't kill it.
  useEffect(() => {
    reload();
    const interval = setInterval(reload, 30000);
    return () => clearInterval(interval);
  }, [reload]);

  const selectedClass = selectedClassId
    ? classes.find(c => c.id === selectedClassId) || null
    : null;

  const showSnackbar = (message, severity = 'info') => {
    setSnackbar({ open: true, message, severity });
  };

  const handleCreateClass = (className, subject, gradeLevel) => {
    if (!teacherData) return;
    const result = createClass(teacherData.email, className, subject, gradeLevel);
    if (result.success) {
      setShowCreateClass(false);
      setSelectedClassId(result.classId);
      setActiveTab(0);
      reload();
      showSnackbar(t.created, 'success');
    } else {
      showSnackbar(friendlyError(result.error, t, t.createFailed), 'error');
    }
  };

  const handleEditClass = (className, subject, gradeLevel) => {
    if (!teacherData || !editingClass) return;
    const result = updateClassDetails(editingClass.id, teacherData.email, { name: className, subject, gradeLevel });
    if (result.success) {
      setEditingClass(null);
      reload();
      showSnackbar(t.updated, 'success');
    } else {
      showSnackbar(friendlyError(result.error, t, t.updateFailed), 'error');
    }
  };

  const handleAddStudent = (studentEmail) => {
    if (!selectedClass) return false;
    const result = enrollStudent(selectedClass.id, studentEmail);
    if (result.success) {
      setShowAddStudent(false);
      reload();
      showSnackbar(t.enrolled, 'success');
      return true;
    }
    showSnackbar(friendlyError(result.error, t, t.enrollFailed), 'error');
    return false;
  };

  const handleAwardPoints = (studentEmail, points, reason, category) => {
    if (!selectedClass) return;
    const result = awardPoints(selectedClass.id, studentEmail, points, reason, category);
    if (result.success) {
      setShowAwardPoints(false);
      setSelectedStudent(null);
      reload();
      showSnackbar(t.pointsToast(points), points > 0 ? 'success' : 'info');
    } else {
      showSnackbar(t.awardFailed, 'error');
    }
  };

  const handleRemoveStudent = (studentEmail, studentName) => {
    if (!selectedClass) return;
    const classId = selectedClass.id;
    setConfirm({
      title: t.confirmRemoveTitle,
      body: t.confirmRemoveBody(studentName),
      action: t.remove,
      onConfirm: () => {
        const result = removeStudentFromClass(classId, studentEmail);
        if (result.success) {
          reload();
          showSnackbar(t.removed, 'success');
        } else {
          showSnackbar(t.removeFailed, 'error');
        }
      }
    });
  };

  const handleDeleteClass = (classId, className) => {
    if (!teacherData) return;
    setConfirm({
      title: t.confirmDeleteTitle,
      body: t.confirmDeleteBody(className),
      action: t.delete,
      onConfirm: () => {
        const result = deleteClass(classId, teacherData.email);
        if (result.success) {
          if (selectedClassIdRef.current === classId) {
            selectedClassIdRef.current = null;
            setSelectedClassId(null);
          }
          setActiveTab(0);
          reload();
          showSnackbar(t.deleted, 'success');
        } else {
          showSnackbar(t.deleteFailed, 'error');
        }
      }
    });
  };

  const handleCopyCode = async () => {
    if (!selectedClass?.classCode) return;
    const ok = await copyText(selectedClass.classCode);
    if (ok) {
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 1500);
    } else {
      showSnackbar(t.copyFailed, 'info');
    }
  };

  const backIconStyle = isRtl ? { transform: 'scaleX(-1)' } : undefined;

  if (!loaded) return null;

  if (!teacherData) {
    return (
      <Box dir={isRtl ? 'rtl' : 'ltr'} sx={{ minHeight: '100vh', background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
        <Card sx={{ ...cardSx, maxWidth: 420, p: 4, textAlign: 'center' }}>
          <Box sx={{ color: C.text3, mb: 1.5 }}><School size={28} strokeWidth={1.5} aria-hidden="true" /></Box>
          <Typography variant="h6" component="h1" gutterBottom sx={{ color: C.text, fontWeight: 600 }}>{t.notFoundTitle}</Typography>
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

  const classCount = (cls) => cls.totalStudents || cls.students?.length || 0;

  return (
    <LangContext.Provider value={{ t, isRtl }}>
      <Box dir={isRtl ? 'rtl' : 'ltr'} sx={{ minHeight: '100vh', background: C.bg, color: C.text, p: { xs: 2, md: 4 } }}>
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
                  <bdi>{teacherData.name}</bdi>
                </Typography>
              </Box>
            </Box>
            <Button
              variant="contained"
              startIcon={<Plus {...ICON} />}
              onClick={() => setShowCreateClass(true)}
              sx={{ ...primaryBtnSx, ...startIconSx(8) }}
            >
              {t.newClass}
            </Button>
          </Box>

          <Grid container spacing={3}>
            {/* Classes list */}
            <Grid size={{ xs: 12, md: 3 }}>
              <Card sx={cardSx} component="nav" aria-label={t.classes}>
                <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1, mb: 1 }}>
                    <Typography variant="subtitle2" component="h2" sx={{ color: C.text, fontWeight: 600 }}>
                      {t.classes}
                    </Typography>
                    <Typography variant="body2" sx={{ color: C.text3, ...NUM }}>
                      {classes.length}
                    </Typography>
                  </Box>
                  {classes.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 4, px: 1, color: C.text3 }}>
                      <BookOpen size={24} strokeWidth={1.5} style={{ marginBottom: 8 }} aria-hidden="true" />
                      <Typography variant="body2" sx={{ color: C.text, fontWeight: 500 }}>
                        {t.noClasses}
                      </Typography>
                      <Typography variant="body2" sx={{ color: C.text2, mt: 0.5 }}>
                        {t.noClassesHint}
                      </Typography>
                    </Box>
                  ) : (
                    <List dense sx={{ p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      {classes.map(cls => {
                        const isSelected = selectedClassId === cls.id;
                        return (
                          <ListItem key={cls.id} disablePadding>
                            <ListItemButton
                              selected={isSelected}
                              onClick={() => setSelectedClassId(cls.id)}
                              aria-current={isSelected ? 'true' : undefined}
                              sx={{
                                borderRadius: '10px',
                                minHeight: 52,
                                px: 1.5,
                                '&:hover': { background: C.surface2 },
                                '&.Mui-selected': {
                                  background: C.accentSoft,
                                  '&:hover': { background: C.accentSoft }
                                },
                                ...focusSx
                              }}
                            >
                              <ListItemText
                                sx={{ textAlign: 'start', my: 0 }}
                                primary={
                                  <Typography variant="body2" sx={{ color: C.text, fontWeight: isSelected ? 600 : 500 }}>
                                    <bdi>{cls.name}</bdi>
                                  </Typography>
                                }
                                secondary={
                                  <Typography variant="body2" component="span" sx={{ color: C.text3, fontSize: '0.8125rem', ...NUM }}>
                                    {t.students(classCount(cls))}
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
                  {!selectedClass ? (
                    classes.length === 0 ? (
                      <EmptyState
                        icon={School}
                        title={t.noClasses}
                        hint={t.noClassesHint}
                        action={(
                          <Button variant="contained" startIcon={<Plus {...ICON} />} onClick={() => setShowCreateClass(true)} sx={{ ...primaryBtnSx, ...startIconSx(8) }}>
                            {t.newClass}
                          </Button>
                        )}
                      />
                    ) : (
                      <EmptyState icon={BarChart3} title={t.selectClass} hint={t.selectClassHint} />
                    )
                  ) : (
                    <>
                      {/* Class header */}
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 2 }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="h6" component="h2" sx={{ color: C.text, fontWeight: 600, fontSize: '1.25rem' }}>
                            <bdi>{selectedClass.name}</bdi>
                          </Typography>
                          <Typography variant="body2" sx={{ color: C.text2, ...NUM }}>
                            <bdi>{selectedClass.subject || '—'}</bdi> · {t.grade} <bdi>{selectedClass.gradeLevel || '—'}</bdi> · {t.students(classCount(selectedClass))}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                          {selectedClass.classCode && (
                            <Tooltip title={codeCopied ? t.copied : t.copyCode}>
                              <Button
                                onClick={handleCopyCode}
                                aria-label={`${t.copyCode}: ${selectedClass.classCode}`}
                                sx={{ ...secondaryBtnSx, gap: 1, color: C.text2 }}
                              >
                                <Typography component="span" variant="body2" sx={{ color: C.text3 }}>{t.joinCode}</Typography>
                                <Box component="span" dir="ltr" sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', color: C.text, letterSpacing: '0.04em', fontWeight: 500 }}>
                                  {selectedClass.classCode}
                                </Box>
                                {codeCopied ? <Check size={16} strokeWidth={1.75} /> : <Copy size={16} strokeWidth={1.75} />}
                              </Button>
                            </Tooltip>
                          )}
                          <Button
                            startIcon={<UserPlus {...ICON} />}
                            onClick={() => setShowAddStudent(true)}
                            sx={{ ...secondaryBtnSx, ...startIconSx(8) }}
                          >
                            {t.addStudent}
                          </Button>
                          <Tooltip title={t.editClass}>
                            <IconButton
                              onClick={() => setEditingClass(selectedClass)}
                              sx={iconBtnSx}
                              aria-label={t.editClass}
                            >
                              <Pencil {...ICON} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={t.deleteClass}>
                            <IconButton
                              onClick={() => handleDeleteClass(selectedClass.id, selectedClass.name)}
                              sx={dangerIconBtnSx}
                              aria-label={t.deleteClass}
                            >
                              <Trash2 {...ICON} />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>

                      <Tabs value={activeTab} onChange={(e, v) => setActiveTab(v)} sx={tabsSx}>
                        <Tab label={t.tabStudents} />
                        <Tab label={t.tabLeaderboard} />
                        <Tab label={t.tabAnalytics} />
                      </Tabs>

                      {activeTab === 0 && (
                        <StudentsTab
                          selectedClass={selectedClass}
                          onAwardPoints={s => { setSelectedStudent(s); setShowAwardPoints(true); }}
                          onRemoveStudent={handleRemoveStudent}
                          onReport={(s) => setReportEmail(s.email)}
                          onAddStudent={() => setShowAddStudent(true)}
                          classCode={selectedClass.classCode}
                        />
                      )}
                      {activeTab === 1 && (
                        <LeaderboardTab selectedClass={selectedClass} />
                      )}
                      {activeTab === 2 && (
                        <AnalyticsTab selectedClass={selectedClass} onReport={(s) => setReportEmail(s.email)} />
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          <CreateClassModal
            open={showCreateClass}
            onClose={() => setShowCreateClass(false)}
            onCreate={handleCreateClass}
          />

          <CreateClassModal
            open={!!editingClass}
            initial={editingClass}
            onClose={() => setEditingClass(null)}
            onCreate={handleEditClass}
          />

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
              userEmail={teacherData.email}
              initialEmail={reportEmail}
              language={language}
              onClose={() => setReportEmail(null)}
            />
          )}

          <AddStudentModal
            open={showAddStudent}
            onClose={() => setShowAddStudent(false)}
            onAdd={handleAddStudent}
            className={selectedClass?.name}
          />

          <AwardPointsModal
            open={showAwardPoints}
            onClose={() => { setShowAwardPoints(false); setSelectedStudent(null); }}
            onAward={handleAwardPoints}
            student={selectedStudent}
            defaultPoints={teacherData?.settings?.defaultPointValues}
          />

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
   Students — one row per student, points on the end
   --------------------------------------------------------------------------- */
const StudentsTab = ({ selectedClass, onAwardPoints, onRemoveStudent, onReport, onAddStudent, classCode }) => {
  const { t, isRtl } = useLang();
  const [search, setSearch] = useState('');
  const lang = isRtl ? 'ar' : 'en';
  const students = (selectedClass.students || []).filter(s => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (s.name || '').toLowerCase().includes(q) || (s.email || '').toLowerCase().includes(q);
  });

  if ((selectedClass.students || []).length === 0) {
    return (
      <EmptyState
        icon={Users}
        title={t.noStudents}
        hint={t.noStudentsHint}
        action={(
          <>
            <Button variant="contained" startIcon={<UserPlus {...ICON} />} onClick={onAddStudent} sx={{ ...primaryBtnSx, ...startIconSx(8) }}>
              {t.addStudent}
            </Button>
            {classCode && (
              <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 2, minHeight: 44, borderRadius: '10px', border: `1px solid ${C.border}`, background: C.surface2, color: C.text2, fontSize: '0.875rem' }}>
                {t.joinCode}
                <Box component="span" dir="ltr" sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', color: C.text, letterSpacing: '0.04em', fontWeight: 500 }}>{classCode}</Box>
              </Box>
            )}
          </>
        )}
      />
    );
  }

  // One line on how each student is getting on with their lessons
  const learningLine = (student) => {
    const snap = getLearnerSnapshot(student.email);
    if (!snap) return null;
    const status = getLearnerStatus(snap);
    if (status === 'new') return { text: t.notStarted, tone: 'muted' };
    const topic = snap.allDone ? t.allDone : t.learning(TOPIC_NAMES[lang][snap.next?.id] || '', snap.next?.percent || 0);
    const seen = snap.idleDays !== null ? t.lastSeen(t.seen(snap.idleDays)) : '';
    return { text: seen ? `${topic} · ${seen}` : topic, tone: status === 'away' || testsAreHard(snap) ? 'warn' : 'muted' };
  };

  return (
    <Box>
      <TextField
        fullWidth
        size="small"
        placeholder={t.search}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        inputProps={{ 'aria-label': t.search }}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start" sx={{ color: C.text3, marginInlineEnd: 1 }}>
              <Search size={16} strokeWidth={1.75} />
            </InputAdornment>
          )
        }}
        sx={{ ...fieldSx, mb: 2 }}
      />
      {students.length === 0 ? (
        <Typography variant="body2" sx={{ color: C.text2, py: 3, textAlign: 'center' }}>{t.noMatches}</Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, border: `1px solid ${C.border}`, borderRadius: '12px', overflow: 'hidden' }}>
          {students.map((student, i) => {
            const line = learningLine(student);
            return (
              <Box
                component="li"
                key={student.email}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: { xs: 0.5, sm: 1.5 },
                  px: { xs: 1.5, sm: 2 },
                  py: 1,
                  minHeight: 68,
                  borderTop: i === 0 ? 'none' : `1px solid ${C.border}`,
                  '&:hover': { background: C.surface2 }
                }}
              >
                <Avatar sx={{ ...avatarSx(36), display: { xs: 'none', sm: 'flex' } }}>{initial(student.name)}</Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ color: C.text, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <bdi>{student.name}</bdi>
                  </Typography>
                  {line && (
                    <Typography variant="body2" sx={{ color: line.tone === 'warn' ? 'var(--mz-warning)' : C.text3, fontSize: '0.8125rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {line.tone === 'warn' && <AlertCircle size={13} strokeWidth={2} aria-hidden="true" style={{ verticalAlign: '-2px', marginInlineEnd: 4 }} />}
                      {line.text}
                    </Typography>
                  )}
                </Box>
                <Box sx={{ minWidth: { xs: 36, sm: 64 }, textAlign: 'end' }} aria-label={`${t.points}: ${student.totalPoints || 0}`}>
                  <EarnedPoints value={student.totalPoints || 0} />
                </Box>
                <Tooltip title={t.viewReport(student.name)}>
                  <IconButton onClick={() => onReport(student)} sx={iconBtnSx} aria-label={t.viewReport(student.name)}>
                    <FileText size={16} strokeWidth={1.75} />
                  </IconButton>
                </Tooltip>
                <Button
                  onClick={() => onAwardPoints(student)}
                  startIcon={<Plus size={16} strokeWidth={1.75} />}
                  aria-label={`${t.award}: ${student.name}`}
                  sx={{
                    ...quietBtnSx,
                    color: C.accentText,
                    px: 1.5,
                    minWidth: 44,
                    ...startIconSx(6),
                    // Narrow screens keep the icon only, so the name has room
                    '@media (max-width: 600px)': { px: 0, '& .MuiButton-startIcon': { margin: 0 }, '& .award-label': { display: 'none' } }
                  }}
                >
                  <span className="award-label">{t.award}</span>
                </Button>
                <Tooltip title={t.removeStudent(student.name)}>
                  <IconButton
                    onClick={() => onRemoveStudent(student.email, student.name)}
                    sx={dangerIconBtnSx}
                    aria-label={t.removeStudent(student.name)}
                  >
                    <Trash2 size={16} strokeWidth={1.75} />
                  </IconButton>
                </Tooltip>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
};

/* ---------------------------------------------------------------------------
   Leaderboard
   --------------------------------------------------------------------------- */
const LeaderboardTab = ({ selectedClass }) => {
  const { t } = useLang();
  const result = getClassLeaderboard(selectedClass.id);
  const leaderboard = result.success ? result.leaderboard : [];

  if (leaderboard.length === 0) {
    return <EmptyState icon={Trophy} title={t.noLeaderboard} hint={t.noLeaderboardHint} />;
  }

  const headSx = { color: C.text3, fontWeight: 500, fontSize: '0.8125rem', borderColor: C.border, background: C.surface2, py: 1.25 };
  const cellSx = { borderColor: C.border, color: C.text, py: 1.25 };

  return (
    <TableContainer sx={{ border: `1px solid ${C.border}`, borderRadius: '12px', background: C.surface }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell sx={{ ...headSx, width: 72, textAlign: 'start' }}>{t.rank}</TableCell>
            <TableCell sx={{ ...headSx, textAlign: 'start' }}>{t.student}</TableCell>
            <TableCell sx={{ ...headSx, textAlign: 'end' }}>{t.points}</TableCell>
            <TableCell sx={{ ...headSx, textAlign: 'end' }}>{t.badges}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {leaderboard.map((student, i) => (
            <TableRow key={student.email} sx={{ '&:hover': { background: C.surface2 }, '&:last-child td': { borderBottom: 0 } }}>
              <TableCell sx={{ ...cellSx, color: i === 0 ? C.text : C.text3, fontWeight: i === 0 ? 600 : 400, textAlign: 'start', ...NUM }}>{i + 1}</TableCell>
              <TableCell sx={{ ...cellSx, textAlign: 'start' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Avatar sx={avatarSx(28)}>{initial(student.name)}</Avatar>
                  <Typography variant="body2" sx={{ color: C.text }}><bdi>{student.name}</bdi></Typography>
                </Box>
              </TableCell>
              <TableCell sx={{ ...cellSx, textAlign: 'end' }}>
                <EarnedPoints value={student.totalPoints} />
              </TableCell>
              <TableCell sx={{ ...cellSx, color: C.text2, textAlign: 'end', ...NUM }}>
                {student.achievements}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

/* ---------------------------------------------------------------------------
   Analytics — a stat strip (numbers only) and the top student
   --------------------------------------------------------------------------- */
const StatStrip = ({ items }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: `repeat(${items.length}, minmax(0, 1fr))` },
      border: `1px solid ${C.border}`,
      borderRadius: '16px',
      background: C.surface,
      overflow: 'hidden'
    }}
  >
    {items.map((it, i) => (
      <Box
        key={it.label}
        sx={{
          p: 2.5,
          borderInlineStart: { xs: i % 2 === 1 ? `1px solid ${C.border}` : 'none', md: i === 0 ? 'none' : `1px solid ${C.border}` },
          borderTop: { xs: i >= 2 ? `1px solid ${C.border}` : 'none', md: 'none' }
        }}
      >
        <Typography variant="body2" sx={{ color: C.text2 }}>{it.label}</Typography>
        <Typography sx={{ color: C.text, fontSize: '1.75rem', fontWeight: 500, lineHeight: 1.2, mt: 0.75, ...NUM }}>
          <bdi>{it.value}</bdi>
        </Typography>
        {it.meta && (
          <Typography variant="body2" sx={{ color: C.text3, mt: 0.5, fontSize: '0.8125rem' }}>{it.meta}</Typography>
        )}
      </Box>
    ))}
  </Box>
);

const AnalyticsTab = ({ selectedClass, onReport }) => {
  const { t } = useLang();
  const stats = getClassStatistics(selectedClass.id);
  if (!stats || !(selectedClass.students || []).length) {
    return <EmptyState icon={BarChart3} title={t.noAnalytics} hint={t.noAnalyticsHint} />;
  }

  // Who needs a word from the teacher: away a week or more, struggling with
  // tests, or not started. Most urgent first.
  const attention = (selectedClass.students || [])
    .map((student) => {
      const snap = getLearnerSnapshot(student.email);
      if (!snap) return null;
      const status = getLearnerStatus(snap);
      if (status === 'new') return { student, rank: 1, reason: t.reasonNew };
      if (status === 'away') return { student, rank: 3, reason: t.reasonAway(snap.idleDays) };
      if (testsAreHard(snap)) return { student, rank: 2, reason: t.reasonHard(snap.recentAvg) };
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => b.rank - a.rank);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <StatStrip
        items={[
          { label: t.statStudents, value: stats.totalStudents },
          { label: t.statAwarded, value: stats.totalPointsAwarded, meta: t.statAllTime },
          { label: t.statDeducted, value: stats.totalPointsDeducted, meta: t.statAllTime },
          { label: t.statAverage, value: stats.averagePoints, meta: t.statAverageMeta }
        ]}
      />

      <Card sx={cardSx}>
        <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2 } }}>
          <Typography component="h3" sx={{ color: C.text, fontWeight: 600, fontSize: '1rem' }}>{t.needsAttention}</Typography>
          <Typography variant="body2" sx={{ color: C.text3, mb: 1 }}>{t.needsAttentionHint}</Typography>
          {attention.length === 0 ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.5 }}>
              <Check {...ICON} style={{ color: 'var(--mz-success)' }} aria-hidden="true" />
              <Typography variant="body2" sx={{ color: C.text2 }}>{t.nobodyNeedsAttention}</Typography>
            </Box>
          ) : (
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {attention.map(({ student, reason }, i) => (
                <Box
                  component="li"
                  key={student.email}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1, minHeight: 56, borderTop: i === 0 ? 'none' : `1px solid ${C.border}` }}
                >
                  <Avatar sx={avatarSx(32)}>{initial(student.name)}</Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ color: C.text, fontWeight: 500 }}><bdi>{student.name}</bdi></Typography>
                    <Typography variant="body2" sx={{ color: C.text2, fontSize: '0.8125rem' }}>{reason}</Typography>
                  </Box>
                  <Button
                    onClick={() => onReport(student)}
                    startIcon={<FileText size={16} strokeWidth={1.75} />}
                    sx={{ ...quietBtnSx, color: C.accentText, ...startIconSx(6) }}
                    aria-label={t.viewReport(student.name)}
                  >
                    {t.report}
                  </Button>
                </Box>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      {stats.topStudent && (stats.topStudent.totalPoints || 0) > 0 && (
        <Card sx={cardSx}>
          <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
            <Typography variant="body2" sx={{ color: C.text2, mb: 1.5 }}>
              {t.topStudent}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Avatar sx={avatarSx(40)}>{initial(stats.topStudent.name)}</Avatar>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body1" sx={{ color: C.text, fontWeight: 500 }}>
                  <bdi>{stats.topStudent.name}</bdi>
                </Typography>
              </Box>
              <EarnedPoints value={stats.topStudent.totalPoints || 0} size={16} />
            </Box>
          </CardContent>
        </Card>
      )}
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

// The danger colour as a filled button: in dark mode the token is a light
// coral, so the label uses the surface colour (dark there, white in light).
const dangerBtnSx = {
  ...primaryBtnSx,
  background: C.danger,
  color: C.surface,
  '&:hover': { background: C.danger, filter: 'brightness(0.95)', boxShadow: 'none' }
};

/** A calm in-app "are you sure", in the teacher's language (window.confirm
    shows the browser's own English buttons and cannot be styled). */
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

// Create (or edit, with `initial`) a class
const CreateClassModal = ({ open, onClose, onCreate, initial = null }) => {
  const { t } = useLang();
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');

  useEffect(() => {
    if (open) {
      setName(initial?.name || '');
      setSubject(initial?.subject || '');
      setGradeLevel(initial?.gradeLevel || '');
    }
  }, [open, initial]);

  const reset = () => { setName(''); setSubject(''); setGradeLevel(''); };
  const handleClose = () => { reset(); onClose(); };
  const submit = (e) => {
    e.preventDefault();
    if (name.trim() && subject.trim() && gradeLevel.trim()) {
      onCreate(name.trim(), subject.trim(), gradeLevel.trim());
    }
  };

  return (
    <DialogShell open={open} onClose={handleClose} title={initial ? t.editClassTitle : t.newClassTitle}>
      <form onSubmit={submit}>
        <DialogContent sx={{ px: 3 }}>
          <TextField autoFocus margin="dense" label={t.className} fullWidth value={name} onChange={e => setName(e.target.value)} required inputProps={{ maxLength: 60 }} sx={{ ...fieldSx, mb: 2 }} />
          <TextField margin="dense" label={t.subject} fullWidth value={subject} onChange={e => setSubject(e.target.value)} required inputProps={{ maxLength: 60 }} sx={{ ...fieldSx, mb: 2 }} />
          <TextField margin="dense" label={t.gradeLabel} fullWidth value={gradeLevel} onChange={e => setGradeLevel(e.target.value)} required placeholder={t.gradePlaceholder} inputProps={{ maxLength: 20 }} sx={fieldSx} />
        </DialogContent>
        <DialogActions sx={actionsSx}>
          <Button onClick={handleClose} sx={quietBtnSx}>{t.cancel}</Button>
          <Button type="submit" variant="contained" sx={primaryBtnSx}>{initial ? t.save : t.create}</Button>
        </DialogActions>
      </form>
    </DialogShell>
  );
};

// Add Student modal
const AddStudentModal = ({ open, onClose, onAdd, className }) => {
  const { t } = useLang();
  const [email, setEmail] = useState('');
  useEffect(() => { if (open) setEmail(''); }, [open]);
  const submit = (e) => {
    e.preventDefault();
    // Keep what was typed when it did not work, so a typo can be fixed
    if (email.trim() && onAdd(email.trim().toLowerCase()) !== false) setEmail('');
  };
  return (
    <DialogShell open={open} onClose={onClose} title={t.addStudentTitle(className)}>
      <form onSubmit={submit}>
        <DialogContent sx={{ px: 3 }}>
          <Typography variant="body2" sx={{ color: C.text2, mb: 2 }}>
            {t.addStudentInfo}
          </Typography>
          <TextField
            autoFocus
            margin="dense"
            label={t.studentEmail}
            type="email"
            fullWidth
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            inputProps={{ dir: 'ltr', autoComplete: 'off' }}
            sx={fieldSx}
          />
        </DialogContent>
        <DialogActions sx={actionsSx}>
          <Button onClick={onClose} sx={quietBtnSx}>{t.cancel}</Button>
          <Button type="submit" variant="contained" sx={primaryBtnSx}>{t.add}</Button>
        </DialogActions>
      </form>
    </DialogShell>
  );
};

// Award Points modal
const AwardPointsModal = ({ open, onClose, onAward, student, defaultPoints }) => {
  const { t } = useLang();
  // Kept as typed text, so "-" can be typed on the way to a negative number
  const [pointsText, setPointsText] = useState('5');
  const [reason, setReason] = useState('');
  const [category, setCategory] = useState('custom');

  useEffect(() => {
    if (open) { setPointsText('5'); setReason(''); setCategory('custom'); }
  }, [open]);

  const parsed = parseInt(pointsText, 10);
  const points = Number.isNaN(parsed) ? 0 : parsed;
  const valid = points !== 0 && Math.abs(points) <= 100;

  const presets = [
    { value: defaultPoints?.excellent ?? 5, Icon: Award, category: 'excellent' },
    { value: defaultPoints?.good ?? 3, Icon: ThumbsUp, category: 'good' },
    { value: defaultPoints?.participation ?? 2, Icon: Users, category: 'participation' },
    { value: defaultPoints?.homework ?? 4, Icon: BookOpen, category: 'homework' },
    { value: defaultPoints?.helpingOthers ?? 3, Icon: Gift, category: 'helpingOthers' },
    { value: defaultPoints?.lateWork ?? -2, Icon: Clock, category: 'lateWork' },
    { value: defaultPoints?.disruptive ?? -3, Icon: ThumbsDown, category: 'disruptive' },
    { value: defaultPoints?.incomplete ?? -1, Icon: Target, category: 'incomplete' }
  ].map(p => ({ ...p, label: t.presetLabels[p.category] }));

  const submit = (e) => {
    e.preventDefault();
    if (student && valid) {
      onAward(student.email, points, reason.trim() || (points > 0 ? t.awarded : t.deducted), category);
    }
  };

  if (!student) return null;

  return (
    <DialogShell open={open} onClose={onClose} title={t.awardTitle(student.name)}>
      <form onSubmit={submit}>
        <DialogContent sx={{ px: 3 }}>
          <Typography variant="body2" sx={{ color: C.text2, mb: 1.5 }}>{t.presets}</Typography>
          <Grid container spacing={1} sx={{ mb: 2 }}>
            {presets.map(p => {
              const positive = p.value > 0;
              const active = category === p.category && points === p.value;
              return (
                <Grid size={{ xs: 6, sm: 3 }} key={p.category}>
                  <Button
                    fullWidth
                    aria-pressed={active}
                    onClick={() => { setPointsText(String(p.value)); setReason(p.label); setCategory(p.category); }}
                    sx={{
                      flexDirection: 'column',
                      gap: 0.5,
                      py: 1.5,
                      minHeight: 88,
                      textTransform: 'none',
                      border: `1px solid ${active ? C.accent : C.border}`,
                      borderRadius: '10px',
                      background: active ? C.accentSoft : C.surface2,
                      color: C.text2,
                      '&:hover': { background: active ? C.accentSoft : C.surface3, borderColor: active ? C.accent : C.borderStrong },
                      ...focusSx
                    }}
                  >
                    <p.Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                    <Typography component="span" variant="body2" sx={{ color: C.text, fontSize: '0.8125rem', lineHeight: 1.3 }}>{p.label}</Typography>
                    <Typography component="span" variant="body2" sx={{ color: positive ? C.text2 : C.danger, fontWeight: 500, ...NUM }}>
                      <bdi dir="ltr">{positive ? '+' : ''}{p.value}</bdi>
                    </Typography>
                  </Button>
                </Grid>
              );
            })}
          </Grid>
          <Divider sx={{ my: 2, borderColor: C.border }} />
          <TextField
            margin="dense"
            label={t.pointsLabel}
            type="number"
            fullWidth
            value={pointsText}
            onChange={e => { setPointsText(e.target.value); setCategory('custom'); }}
            required
            error={pointsText !== '' && pointsText !== '-' && !valid}
            helperText={pointsText !== '' && pointsText !== '-' && !valid ? t.pointsRange : ' '}
            inputProps={{ min: -100, max: 100, step: 1, dir: 'ltr' }}
            sx={{ ...fieldSx, mb: 1 }}
          />
          <TextField
            margin="dense"
            label={t.reason}
            fullWidth
            value={reason}
            onChange={e => setReason(e.target.value)}
            multiline
            rows={2}
            inputProps={{ maxLength: 120 }}
            sx={fieldSx}
          />
        </DialogContent>
        <DialogActions sx={actionsSx}>
          <Button onClick={onClose} sx={quietBtnSx}>{t.cancel}</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!valid}
            sx={points < 0 ? dangerBtnSx : primaryBtnSx}
          >
            {points >= 0 ? t.awardBtn(Math.abs(points)) : t.deductBtn(Math.abs(points))}
          </Button>
        </DialogActions>
      </form>
    </DialogShell>
  );
};

export default TeacherDashboard;
