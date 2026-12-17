// src/components/ClassManagement.js - Student-only "My Classes" / join-by-code view

import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  Container,
  Typography,
  TextField,
  Button,
  Grid,
  IconButton,
  Alert,
  Snackbar,
  Divider
} from '@mui/material';
import { ArrowLeft, BookOpen, KeyRound, LayoutDashboard, School, Users } from 'lucide-react';
import { joinClassByCode, getStudentClasses } from '../utils/teacherUtils';
import StarMark from './StarMark';

// Theme tokens (theme.css), so light, dark and high contrast all follow.
const ACCENT = 'var(--mz-accent)';
const TEXT = 'var(--mz-text)';
const TEXT_2 = 'var(--mz-text-2)';
const TEXT_MUTED = 'var(--mz-text-3)';
const BORDER = 'var(--mz-border)';
const SURFACE = 'var(--mz-surface)';
const BG = 'var(--mz-bg)';

const cardSx = {
  borderRadius: 'var(--mz-radius-lg)',
  border: `1px solid ${BORDER}`,
  boxShadow: 'none',
  background: SURFACE,
  color: TEXT
};

const contentSx = { p: 2.5, '&:last-child': { pb: 2.5 } };

// A quiet tile for empty-state icons, instead of a big colored glyph
const iconTileSx = {
  width: 44,
  height: 44,
  borderRadius: 'var(--mz-radius-md)',
  background: 'var(--mz-surface-3)',
  color: TEXT_2,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  mb: 2
};

const ClassManagement = ({ userEmail, userRole, language = 'en', onClose, onNavigate }) => {
  const [codeInput, setCodeInput] = useState('');
  const [classes, setClasses] = useState([]);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'info' });
  const [isJoining, setIsJoining] = useState(false);

  const t = language === 'ar'
    ? {
        title: 'صفوفي',
        subtitle: 'انضم إلى صف باستخدام الرمز الذي شاركه معك معلمك',
        codeLabel: 'رمز الصف',
        codePlaceholder: 'ABC123',
        join: 'انضم',
        myClasses: 'الصفوف المسجلة',
        empty: 'لم تنضم إلى أي صف بعد',
        emptyHint: 'اطلب من معلمك رمز الصف',
        studentCount: (n) => (n === 1 ? 'طالب واحد' : n === 2 ? 'طالبان' : n >= 3 && n <= 10 ? `${n} طلاب` : `${n} طالبًا`),
        pointCount: (n) => (n === 1 ? 'نقطة واحدة' : n === 2 ? 'نقطتان' : n >= 3 && n <= 10 ? `${n} نقاط` : `${n} نقطة`),
        grade: 'الصف',
        joined: (name) => `انضممت إلى «${name}»`,
        joinFailed: 'تعذّر الانضمام إلى الصف',
        invalidCode: 'هذا الرمز لا يطابق أي صف. تأكّد منه مع معلمك',
        alreadyJoined: 'أنت في هذا الصف بالفعل',
        notStudent: 'يمكن لحسابات الطلاب فقط الانضمام إلى الصفوف',
        teacher: (name) => `المعلم: ${name}`,
        teacherTitle: 'الصفوف',
        teacherOnly: 'يدير المعلمون الصفوف من لوحة المعلم',
        teacherHint: 'أنشئ صفًا هناك وشارك رمزه مع طلابك',
        openDashboard: 'فتح لوحة المعلم',
        back: 'رجوع'
      }
    : {
        title: 'My classes',
        subtitle: 'Enter the code your teacher shared with you to join a class',
        codeLabel: 'Class code',
        codePlaceholder: 'ABC123',
        join: 'Join',
        myClasses: 'Joined classes',
        empty: 'No classes yet',
        emptyHint: 'Ask your teacher for the class code',
        studentCount: (n) => (n === 1 ? '1 student' : `${n} students`),
        pointCount: (n) => (n === 1 ? '1 point' : `${n} points`),
        grade: 'Grade',
        joined: (name) => `Joined “${name}”`,
        joinFailed: 'Could not join the class',
        invalidCode: 'That code does not match a class. Check it with your teacher',
        alreadyJoined: 'You are already in this class',
        notStudent: 'Only student accounts can join a class',
        teacher: (name) => `Teacher: ${name}`,
        teacherTitle: 'Classes',
        teacherOnly: 'Teachers manage classes from the teacher dashboard',
        teacherHint: 'Create a class there and share its code with your students',
        openDashboard: 'Open teacher dashboard',
        back: 'Back'
      };

  // teacherUtils answers in English; say the same thing in the learner's language
  const joinError = (error) => {
    const e = (error || '').toLowerCase();
    if (e.includes('invalid class code')) return t.invalidCode;
    if (e.includes('already')) return t.alreadyJoined;
    if (e.includes('not registered as a student') || e.includes('student not found')) return t.notStudent;
    return t.joinFailed;
  };

  const reload = useCallback(() => {
    if (!userEmail) return;
    setClasses(getStudentClasses(userEmail));
  }, [userEmail]);

  useEffect(() => {
    reload();
  }, [reload]);

  const showSnackbar = (message, severity = 'info') =>
    setSnackbar({ open: true, message, severity });

  const handleJoin = () => {
    const code = codeInput.trim();
    if (!code) return;
    setIsJoining(true);
    const result = joinClassByCode(userEmail, code);
    setIsJoining(false);
    if (result.success) {
      setCodeInput('');
      reload();
      showSnackbar(t.joined(result.className), 'success');
    } else {
      showSnackbar(joinError(result.error), result.error?.toLowerCase().includes('already') ? 'info' : 'error');
    }
  };

  const isTeacher = userRole === 'teacher';

  return (
    <Box
      sx={{ minHeight: '100vh', background: BG, px: { xs: 2, md: 4 }, py: { xs: 2, md: 3 } }}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      <Container maxWidth="md" disableGutters>
        {/* Header */}
        <Box sx={{ mb: 3, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          {onClose && (
            <IconButton
              onClick={onClose}
              aria-label={t.back}
              sx={{
                width: 44,
                height: 44,
                marginInlineStart: '-10px',
                borderRadius: 'var(--mz-radius-md)',
                color: TEXT_2,
                '&:hover': { background: 'var(--mz-surface-2)', color: TEXT },
                '[dir="rtl"] & svg': { transform: 'scaleX(-1)' }
              }}
            >
              <ArrowLeft size={20} strokeWidth={1.75} />
            </IconButton>
          )}
          <Box sx={{ pt: 0.75 }}>
            <Typography component="h2" sx={{ color: TEXT, fontWeight: 600, fontSize: '1.5rem', lineHeight: 1.25 }}>
              {isTeacher ? t.teacherTitle : t.title}
            </Typography>
            {!isTeacher && (
              <Typography sx={{ color: TEXT_2, fontSize: '0.9375rem', mt: 0.5 }}>
                {t.subtitle}
              </Typography>
            )}
          </Box>
        </Box>

        {isTeacher ? (
          // Teachers shouldn't be here — guide them to the Teacher Dashboard
          <Card sx={cardSx}>
            <CardContent sx={{ ...contentSx, p: 3, '&:last-child': { pb: 3 } }}>
              <Box sx={iconTileSx} aria-hidden="true">
                <School size={20} strokeWidth={1.75} />
              </Box>
              <Typography sx={{ color: TEXT, fontWeight: 600, fontSize: '1.0625rem', mb: 0.5 }}>
                {t.teacherOnly}
              </Typography>
              <Typography sx={{ color: TEXT_2, fontSize: '0.9375rem', mb: onClose || onNavigate ? 2.5 : 0 }}>
                {t.teacherHint}
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
              {onNavigate && (
                <Button
                  onClick={() => onNavigate('teacherdashboard')}
                  variant="contained"
                  startIcon={<LayoutDashboard size={18} strokeWidth={1.75} aria-hidden="true" />}
                  sx={{
                    minHeight: 44,
                    px: 2.5,
                    borderRadius: 'var(--mz-radius-md)',
                    background: ACCENT,
                    color: 'var(--mz-accent-contrast)',
                    fontWeight: 500,
                    textTransform: 'none',
                    boxShadow: 'none',
                    '& .MuiButton-startIcon': { margin: 0, marginInlineEnd: '8px' },
                    '&:hover': { background: 'var(--mz-accent-hover)', boxShadow: 'none' }
                  }}
                >
                  {t.openDashboard}
                </Button>
              )}
              {onClose && (
                <Button
                  onClick={onClose}
                  variant="outlined"
                  sx={{
                    minHeight: 44,
                    px: 2.5,
                    borderRadius: 'var(--mz-radius-md)',
                    borderColor: BORDER,
                    background: 'var(--mz-surface-2)',
                    color: TEXT,
                    fontWeight: 500,
                    textTransform: 'none',
                    '&:hover': { borderColor: 'var(--mz-border-strong)', background: 'var(--mz-surface-3)' }
                  }}
                >
                  {t.back}
                </Button>
              )}
              </Box>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Join by code */}
            <Card sx={{ ...cardSx, mb: 4 }}>
              <CardContent sx={contentSx}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, color: TEXT }}>
                  <KeyRound size={18} strokeWidth={1.75} color="var(--mz-text-2)" aria-hidden="true" />
                  <Typography component="label" htmlFor="class-code-input" sx={{ fontWeight: 600, fontSize: '1rem' }}>
                    {t.codeLabel}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                  <TextField
                    id="class-code-input"
                    fullWidth
                    size="small"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleJoin(); }}
                    placeholder={t.codePlaceholder}
                    inputProps={{ maxLength: 8, dir: 'ltr', style: { letterSpacing: '0.2em', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontWeight: 500, textTransform: 'uppercase' } }}
                    sx={{
                      flex: 1,
                      minWidth: 200,
                      '& .MuiOutlinedInput-root': {
                        minHeight: 44,
                        borderRadius: 'var(--mz-radius-md)',
                        background: 'var(--mz-surface-2)',
                        color: TEXT,
                        '& fieldset': { borderColor: 'var(--mz-border-strong)' },
                        '&.Mui-focused fieldset': { borderColor: ACCENT }
                      },
                      '& input::placeholder': { color: TEXT_MUTED, opacity: 1 }
                    }}
                  />
                  <Button
                    variant="contained"
                    onClick={handleJoin}
                    disabled={!codeInput.trim() || isJoining}
                    sx={{
                      minHeight: 44,
                      px: 3,
                      borderRadius: 'var(--mz-radius-md)',
                      background: ACCENT,
                      color: 'var(--mz-accent-contrast)',
                      fontWeight: 500,
                      textTransform: 'none',
                      boxShadow: 'none',
                      '&:hover': { background: 'var(--mz-accent-hover)', boxShadow: 'none' },
                      '&.Mui-disabled': { background: 'var(--mz-surface-3)', color: TEXT_MUTED }
                    }}
                  >
                    {t.join}
                  </Button>
                </Box>
              </CardContent>
            </Card>

            {/* Joined classes */}
            <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', mb: 1.5 }}>
              <Typography component="h3" sx={{ color: TEXT, fontWeight: 600, fontSize: '1rem' }}>
                {t.myClasses}
              </Typography>
              <Typography sx={{ color: TEXT_MUTED, fontSize: '0.8125rem', fontVariantNumeric: 'tabular-nums' }}>
                {classes.length}
              </Typography>
            </Box>
            <Divider sx={{ mb: 2, borderColor: BORDER }} />

            {classes.length === 0 ? (
              <Card sx={cardSx}>
                <CardContent sx={{ ...contentSx, p: 3, '&:last-child': { pb: 3 } }}>
                  <Box sx={iconTileSx} aria-hidden="true">
                    <BookOpen size={20} strokeWidth={1.75} />
                  </Box>
                  <Typography sx={{ color: TEXT, fontWeight: 600, fontSize: '1rem', mb: 0.5 }}>
                    {t.empty}
                  </Typography>
                  <Typography sx={{ color: TEXT_2, fontSize: '0.9375rem' }}>
                    {t.emptyHint}
                  </Typography>
                </CardContent>
              </Card>
            ) : (
              <Grid container spacing={2}>
                {classes.map(cls => {
                  const me = (cls.students || []).find(s =>
                    typeof s === 'string'
                      ? s.toLowerCase() === userEmail.toLowerCase()
                      : (s.email || '').toLowerCase() === userEmail.toLowerCase()
                  );
                  const myPoints = me && typeof me === 'object' ? (me.totalPoints || 0) : 0;
                  return (
                    <Grid size={{ xs: 12, sm: 6 }} key={cls.id}>
                      <Card sx={cardSx}>
                        <CardContent sx={contentSx}>
                          <Typography sx={{ color: TEXT, fontWeight: 600, fontSize: '1rem' }}>
                            <bdi>{cls.name}</bdi>
                          </Typography>
                          <Typography sx={{ color: TEXT_MUTED, fontSize: '0.8125rem', display: 'block', mb: 2 }}>
                            <bdi>{cls.subject || ''}</bdi>
                            {cls.gradeLevel ? <> · {t.grade} <bdi>{cls.gradeLevel}</bdi></> : null}
                            {cls.teacherName ? <> · <bdi>{t.teacher(cls.teacherName)}</bdi></> : null}
                          </Typography>
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: TEXT_2, fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums' }}>
                              <Users size={16} strokeWidth={1.75} aria-hidden="true" />
                              <span>{t.studentCount((cls.students || []).length)}</span>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: TEXT, fontSize: '0.875rem', fontVariantNumeric: 'tabular-nums' }}>
                              <Box component="span" sx={{ display: 'inline-flex', color: myPoints > 0 ? 'var(--mz-star)' : TEXT_MUTED }}><StarMark size={14} /></Box>
                              <span>{t.pointCount(myPoints)}</span>
                            </Box>
                          </Box>
                        </CardContent>
                      </Card>
                    </Grid>
                  );
                })}
              </Grid>
            )}
          </>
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
            sx={{ borderRadius: 1.5, '& .MuiAlert-icon': { marginLeft: 0, marginRight: 0, marginInlineEnd: '12px' }, '& .MuiAlert-action': { marginLeft: 0, marginRight: 0, paddingLeft: 0, marginInlineStart: 'auto', marginInlineEnd: '-8px', paddingInlineStart: '16px' } }}
          >
            {snackbar.message}
          </Alert>
        </Snackbar>
      </Container>
    </Box>
  );
};

export default ClassManagement;
