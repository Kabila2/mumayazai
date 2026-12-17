import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { playClickSound, playSuccessSound, playErrorSound } from '../utils/soundEffects';
import { exportUserData, importUserData, clearAllUserData } from '../utils/dataExport';
import { toast } from '../hooks/useToast';
import ConfirmDialog from './ConfirmDialog';
import {
  FONTS,
  getFont,
  getTextSize,
  setFont,
  stepTextSize,
  TEXT_SIZE_MIN,
  TEXT_SIZE_MAX
} from '../utils/appearanceSettings';
import {
  Settings, X, User, Lock, Image as ImageIcon, HardDrive, Palette, Save, Upload, Smile,
  Trash2, Download, AArrowDown, AArrowUp
} from 'lucide-react';
import './ProfileSettings.css';

const DEFAULT_AVATARS = [
  '👤', '🧑‍🎓', '👨‍🏫', '👩‍🏫', '🧑‍💼', '👨‍💻', '👩‍💻',
  '🦁', '🐯', '🐻', '🐼', '🐨', '🐱', '🐶', '🦊', '🐮',
  '🌟', '⭐', '🌙', '☀️', '🌈', '🔥', '💎', '👑', '🎨'
];

const ProfileSettings = ({ userEmail, onClose, onUpdate, language = 'en' }) => {
  const [activeTab, setActiveTab] = useState('profile');
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(false);

  // Profile fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Profile picture
  const [profilePicture, setProfilePicture] = useState(null);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const fileInputRef = useRef(null);

  // Data management
  const [importing, setImporting] = useState(false);
  const dataFileInputRef = useRef(null);

  // Appearance — the same font list and text-size steps as the Comfort panel
  // (utils/appearanceSettings.js), so the setting moves the same way from both.
  const [selectedFont, setSelectedFont] = useState(getFont);
  const [textSize, setTextSize] = useState(getTextSize);

  // Which "are you sure?" is open: null | 'clear' | 'import' | 'removePhoto'.
  const [confirming, setConfirming] = useState(null);
  // A backup file that has been read and checked, waiting for the learner to
  // confirm that it should replace what is on this device.
  const [pendingImport, setPendingImport] = useState(null);

  const modalRef = useRef(null);
  const closeRef = useRef(null);
  const tabRefs = useRef({});
  // Kept in a ref so the keyboard effect below does not re-run (and re-steal
  // focus) every time the parent re-renders with a new onClose function.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const confirmingRef = useRef(confirming);
  confirmingRef.current = confirming;

  const translations = {
    en: {
      title: 'Profile settings',
      profile: 'Profile',
      security: 'Security',
      picture: 'Picture',
      data: 'Data',
      preferences: 'Preferences',
      name: 'Full name',
      email: 'Email address',
      phone: 'Phone number',
      bio: 'Bio',
      currentPassword: 'Current password',
      newPassword: 'New password',
      confirmPassword: 'Confirm password',
      changePassword: 'Change password',
      uploadPhoto: 'Upload photo',
      chooseAvatar: 'Choose avatar',
      removePhoto: 'Remove photo',
      save: 'Save changes',
      cancel: 'Cancel',
      success: 'Settings saved',
      error: 'Please check all fields',
      passwordMismatch: 'Passwords do not match',
      passwordWeak: 'Password must be at least 6 characters',
      invalidEmail: 'Invalid email address',
      role: 'Account type',
      joinedDate: 'Member since',
      accountInfo: 'Account information',
      close: 'Close',
      exportTitle: 'Export your data',
      exportDesc: 'Download everything: progress, points, streaks, achievements, quizzes, certificates, chats and settings',
      exportButton: 'Download data',
      importTitle: 'Import data',
      importDesc: 'Restore everything from a previously exported file (replaces your current data)',
      importButton: 'Choose file',
      clearTitle: 'Clear all data',
      clearDesc: 'Permanently delete all your data on this device. Your account and password are kept so you can sign back in and re-import. Cannot be undone.',
      clearButton: 'Delete all data',
      importSuccess: 'Data imported',
      importError: 'Failed to import data',
      exportSuccess: 'Data exported',
      exportError: 'Failed to export data',
      clearSuccess: 'All data deleted',
      clearError: 'Failed to delete data',
      entries: 'entries',
      appearance: 'Appearance',
      fontLabel: 'Font',
      textSizeLabel: 'Text size',
      appearanceSaved: 'Appearance saved',
      notSet: 'Not recorded',
      emailLocked: 'Your email address is your sign-in, so it cannot be changed',
      pictureAlt: 'Your profile picture',
      currentPicture: 'Current picture',
      importing: 'Loading',
      passwordWrong: 'Current password is incorrect',
      passwordChanged: 'Password changed',
      fileTooBig: 'Pick a picture smaller than 5 MB',
      notImage: 'Pick a picture file (PNG, JPG or GIF)',
      pictureError: 'That picture could not be opened. Try another one',
      pictureSaved: 'Picture saved',
      pictureRemoved: 'Picture removed',
      notBackup: 'This is not a Stellar backup file',
      clearConfirmTitle: 'Delete all your data?',
      clearConfirmMessage:
        'Your progress, points, streak, badges, chats and settings on this device will be deleted. Your account stays, so you can sign in and import a backup.\nThis cannot be undone.',
      clearConfirmButton: 'Delete everything',
      importConfirmTitle: 'Replace your data with this backup?',
      importConfirmMessage: (date) =>
        `Everything saved on this device now will be replaced by the backup${date ? ` from ${date}` : ''}.`,
      importForeign: (fileEmail) =>
        `This backup belongs to ${fileEmail}, not to this account.`,
      importConfirmButton: 'Replace my data',
      removeConfirmTitle: 'Remove your picture?',
      removeConfirmMessage: 'Your photo will be removed from this device. You can upload it again at any time.',
      removeConfirmButton: 'Remove picture',
      dialogLabel: 'Profile settings'
    },
    ar: {
      title: 'إعدادات الملف الشخصي',
      profile: 'الملف الشخصي',
      security: 'الأمان',
      picture: 'الصورة',
      data: 'البيانات',
      preferences: 'التفضيلات',
      name: 'الاسم الكامل',
      email: 'البريد الإلكتروني',
      phone: 'رقم الهاتف',
      bio: 'نبذة',
      currentPassword: 'كلمة المرور الحالية',
      newPassword: 'كلمة المرور الجديدة',
      confirmPassword: 'تأكيد كلمة المرور',
      changePassword: 'تغيير كلمة المرور',
      uploadPhoto: 'تحميل صورة',
      chooseAvatar: 'اختر أفاتار',
      removePhoto: 'إزالة الصورة',
      save: 'حفظ التغييرات',
      cancel: 'إلغاء',
      success: 'تم حفظ الإعدادات',
      error: 'يرجى التحقق من جميع الحقول',
      passwordMismatch: 'كلمات المرور غير متطابقة',
      passwordWeak: 'يجب أن تكون كلمة المرور 6 أحرف على الأقل',
      invalidEmail: 'عنوان بريد إلكتروني غير صالح',
      role: 'نوع الحساب',
      joinedDate: 'عضو منذ',
      accountInfo: 'معلومات الحساب',
      close: 'إغلاق',
      exportTitle: 'تصدير البيانات',
      exportDesc: 'تحميل كل شيء: التقدم والنقاط والسلاسل والإنجازات والاختبارات والشهادات والمحادثات والإعدادات',
      exportButton: 'تحميل البيانات',
      importTitle: 'استيراد البيانات',
      importDesc: 'استعادة كل شيء من ملف محفوظ سابقاً (يستبدل بياناتك الحالية)',
      importButton: 'اختر ملفًا',
      clearTitle: 'مسح جميع البيانات',
      clearDesc: 'حذف جميع بياناتك على هذا الجهاز نهائياً. يتم الاحتفاظ بحسابك وكلمة المرور حتى تتمكن من تسجيل الدخول وإعادة الاستيراد. لا يمكن التراجع.',
      clearButton: 'حذف جميع البيانات',
      importSuccess: 'تم استيراد البيانات',
      importError: 'فشل استيراد البيانات',
      exportSuccess: 'تم تصدير البيانات',
      exportError: 'فشل تصدير البيانات',
      clearSuccess: 'تم حذف جميع البيانات',
      clearError: 'فشل حذف البيانات',
      entries: 'عنصر',
      appearance: 'المظهر',
      fontLabel: 'الخط العام',
      textSizeLabel: 'حجم النص',
      appearanceSaved: 'تم حفظ المظهر',
      notSet: 'غير مسجّل',
      emailLocked: 'بريدك الإلكتروني هو اسم الدخول، لذا لا يمكن تغييره',
      pictureAlt: 'صورتك الشخصية',
      currentPicture: 'الصورة الحالية',
      importing: 'جارٍ التحميل',
      passwordWrong: 'كلمة المرور الحالية غير صحيحة',
      passwordChanged: 'تم تغيير كلمة المرور',
      fileTooBig: 'اختر صورة أصغر من 5 ميغابايت',
      notImage: 'اختر ملف صورة (PNG أو JPG أو GIF)',
      pictureError: 'تعذّر فتح هذه الصورة. جرّب صورة أخرى',
      pictureSaved: 'تم حفظ الصورة',
      pictureRemoved: 'تمت إزالة الصورة',
      notBackup: 'هذا ليس ملف نسخة احتياطية من مميّز',
      clearConfirmTitle: 'هل تريد حذف كل بياناتك؟',
      clearConfirmMessage:
        'سيُحذف تقدّمك ونقاطك وسلسلتك وشاراتك ومحادثاتك وإعداداتك على هذا الجهاز. يبقى حسابك، فتستطيع تسجيل الدخول واستيراد نسخة احتياطية.\nلا يمكن التراجع عن ذلك.',
      clearConfirmButton: 'احذف كل شيء',
      importConfirmTitle: 'هل تستبدل بياناتك بهذه النسخة؟',
      importConfirmMessage: (date) =>
        `سيُستبدل كل ما هو محفوظ على هذا الجهاز الآن بالنسخة الاحتياطية${date ? ` المحفوظة في ${date}` : ''}.`,
      importForeign: (fileEmail) =>
        `هذه النسخة تخص ${fileEmail}، وليس هذا الحساب.`,
      importConfirmButton: 'استبدل بياناتي',
      removeConfirmTitle: 'هل تريد إزالة صورتك؟',
      removeConfirmMessage: 'ستُزال صورتك من هذا الجهاز. يمكنك تحميلها مرة أخرى في أي وقت.',
      removeConfirmButton: 'أزل الصورة',
      dialogLabel: 'إعدادات الملف الشخصي'
    }
  };

  const t = translations[language] || translations.en;
  const isAr = language === 'ar';

  // Dates in the learner's language, with Western digits like the rest of the
  // Arabic UI (and the Gregorian calendar, which plain 'ar' does not promise).
  const formatDate = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(isAr ? 'ar-u-nu-latn-ca-gregory' : 'en-GB', {
      day: 'numeric', month: 'long', year: 'numeric'
    });
  };

  useEffect(() => {
    loadUserData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userEmail]);

  // A real dialog: focus moves in on open (to the close button), Escape
  // closes, Tab stays inside, and focus goes back to the nav avatar after.
  useEffect(() => {
    const opener = document.activeElement;
    const raf = requestAnimationFrame(() => closeRef.current?.focus());

    const onKey = (event) => {
      // A confirmation on top handles its own keys.
      if (confirmingRef.current) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab' || !modalRef.current) return;
      const focusable = [...modalRef.current.querySelectorAll(
        'button:not([disabled]), input:not([disabled]):not([type="file"]), textarea, [tabindex="0"]'
      )].filter((el) => el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus();
    };
  }, []);

  const TABS = [
    { id: 'profile', Icon: User, label: t.profile },
    { id: 'security', Icon: Lock, label: t.security },
    { id: 'picture', Icon: ImageIcon, label: t.picture },
    { id: 'data', Icon: HardDrive, label: t.data },
    { id: 'appearance', Icon: Palette, label: t.appearance }
  ];

  const selectTab = (id, focus = false) => {
    playClickSound();
    setActiveTab(id);
    if (focus) tabRefs.current[id]?.focus();
  };

  // Arrow keys move between tabs (mirrored in Arabic), Home/End jump to the ends.
  const onTabKeyDown = (event) => {
    const ids = TABS.map((tab) => tab.id);
    const index = ids.indexOf(activeTab);
    const forward = isAr ? 'ArrowLeft' : 'ArrowRight';
    const back = isAr ? 'ArrowRight' : 'ArrowLeft';
    let next = null;
    if (event.key === forward) next = ids[(index + 1) % ids.length];
    else if (event.key === back) next = ids[(index - 1 + ids.length) % ids.length];
    else if (event.key === 'Home') next = ids[0];
    else if (event.key === 'End') next = ids[ids.length - 1];
    if (!next) return;
    event.preventDefault();
    selectTab(next, true);
  };

  const loadUserData = () => {
    try {
      const users = JSON.parse(localStorage.getItem('stellar_users') || '{}');
      const user = users[userEmail.toLowerCase()];

      if (user) {
        setUserData(user);
        setName(user.name || '');
        setEmail(userEmail);
        setPhone(user.phone || '');
        setBio(user.bio || '');
        setProfilePicture(user.profilePicture || null);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const handleSaveProfile = () => {
    try {
      if (!name.trim()) {
        toast.error(t.error);
        return;
      }

      setLoading(true);
      playClickSound();

      const users = JSON.parse(localStorage.getItem('stellar_users') || '{}');
      const userKey = userEmail.toLowerCase();

      if (users[userKey]) {
        users[userKey] = {
          ...users[userKey],
          name: name.trim(),
          phone: phone.trim(),
          bio: bio.trim(),
          updatedAt: new Date().toISOString()
        };

        localStorage.setItem('stellar_users', JSON.stringify(users));

        // Update session
        const session = JSON.parse(localStorage.getItem('stellar_session') || '{}');
        if (session.email && session.email.toLowerCase() === userKey) {
          session.name = name.trim();
          localStorage.setItem('stellar_session', JSON.stringify(session));
        }

        playSuccessSound();
        toast.success(t.success);
        loadUserData();

        if (onUpdate) onUpdate();
        window.dispatchEvent(new Event('userDataUpdated'));
      }
    } catch (error) {
      console.error('Error saving profile:', error);
      toast.error(t.error);
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = () => {
    try {
      if (!currentPassword || !newPassword || !confirmPassword) {
        toast.error(t.error);
        return;
      }

      if (newPassword !== confirmPassword) {
        toast.error(t.passwordMismatch);
        return;
      }

      if (newPassword.length < 6) {
        toast.warning(t.passwordWeak);
        return;
      }

      setLoading(true);
      playClickSound();

      const users = JSON.parse(localStorage.getItem('stellar_users') || '{}');
      const userKey = userEmail.toLowerCase();

      if (users[userKey]) {
        // Verify current password
        if (users[userKey].password !== currentPassword) {
          toast.error(t.passwordWrong);
          setLoading(false);
          return;
        }

        users[userKey].password = newPassword;
        users[userKey].passwordUpdatedAt = new Date().toISOString();
        localStorage.setItem('stellar_users', JSON.stringify(users));

        playSuccessSound();
        toast.success(t.passwordChanged);

        // Clear password fields
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (error) {
      console.error('Error changing password:', error);
      toast.error(t.error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (event) => {
    const input = event.target;
    const file = input.files[0];
    // Reset straight away, so picking the same file again still fires.
    input.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      playErrorSound();
      toast.error(t.notImage);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      playErrorSound();
      toast.error(t.fileTooBig);
      return;
    }

    playClickSound();
    const failed = () => {
      playErrorSound();
      toast.error(t.pictureError);
    };
    const reader = new FileReader();
    reader.onerror = failed;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = failed;
      img.onload = () => {
        // A square, centre-cropped 300px picture: the avatar is a circle, so
        // a tall or wide photo is cropped to fill it rather than shrunk into
        // a white letterbox.
        const size = 300;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        if (updateProfilePicture(canvas.toDataURL('image/jpeg', 0.85))) {
          toast.success(t.pictureSaved);
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarSelect = (avatar) => {
    playClickSound();
    if (updateProfilePicture(avatar)) toast.success(t.pictureSaved);
    setShowAvatarPicker(false);
  };

  /** Save the picture (a data URL, an emoji avatar, or null). Returns success. */
  const updateProfilePicture = (imageData) => {
    try {
      const users = JSON.parse(localStorage.getItem('stellar_users') || '{}');
      const userKey = userEmail.toLowerCase();

      if (!users[userKey]) return false;
      users[userKey].profilePicture = imageData;
      localStorage.setItem('stellar_users', JSON.stringify(users));
      setProfilePicture(imageData);
      playSuccessSound();
      window.dispatchEvent(new Event('profilePictureUpdated'));
      if (onUpdate) onUpdate();
      return true;
    } catch (error) {
      // Most likely storage is full (a photo is the biggest thing we keep).
      console.error('Error updating profile picture:', error);
      playErrorSound();
      toast.error(t.pictureError);
      return false;
    }
  };

  // An uploaded photo cannot be got back without the original file, so
  // removing one asks first. An emoji avatar is one tap to re-pick: no ask.
  const handleRemovePhoto = () => {
    playClickSound();
    if (profilePicture && profilePicture.startsWith('data:')) {
      setConfirming('removePhoto');
      return;
    }
    if (updateProfilePicture(null)) toast.info(t.pictureRemoved);
  };

  const confirmRemovePhoto = () => {
    setConfirming(null);
    if (updateProfilePicture(null)) toast.info(t.pictureRemoved);
  };

  // Data Management handlers
  const handleExport = () => {
    const result = exportUserData(userEmail);

    if (result.success) {
      playSuccessSound();
      toast.success(`${t.exportSuccess} (${result.entryCount} ${t.entries})`);
    } else {
      playErrorSound();
      toast.error(t.exportError);
    }
  };

  const handleImportClick = () => {
    playClickSound();
    dataFileInputRef.current?.click();
  };

  // Step 1: read the chosen file and check it is a Stellar backup, so the
  // confirmation can say whose backup it is and when it was made. Nothing on
  // the device changes until the learner confirms.
  const handleDataFileSelect = async (event) => {
    const input = event.target;
    const file = input.files[0];
    input.value = '';
    if (!file) return;

    try {
      const data = JSON.parse(await file.text());
      if (!data || !data.exportVersion) throw new Error('not a backup');
      setPendingImport({
        file,
        fileEmail: data.profile?.email || null,
        date: formatDate(data.exportDate)
      });
      setConfirming('import');
    } catch (error) {
      playErrorSound();
      toast.error(t.notBackup);
    }
  };

  // Step 2: the learner said yes.
  const runImport = async () => {
    const pending = pendingImport;
    setConfirming(null);
    setPendingImport(null);
    if (!pending) return;

    setImporting(true);
    try {
      // The "this belongs to someone else" question was already part of the
      // confirmation the learner just accepted.
      const result = await importUserData(pending.file, userEmail, { onForeignData: () => true });
      playSuccessSound();
      toast.success(`${t.importSuccess} (${result.restoredCount} ${t.entries})`);

      // Reload so every screen picks up the restored data
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (error) {
      console.error('Import error:', error);
      playErrorSound();
      toast.error(t.importError);
      setImporting(false);
    }
  };

  const cancelConfirm = () => {
    setConfirming(null);
    setPendingImport(null);
  };

  const handleClearData = () => {
    playClickSound();
    setConfirming('clear');
  };

  const runClear = () => {
    setConfirming(null);
    // Already confirmed in the app's own dialog above.
    const result = clearAllUserData(userEmail, { confirm: () => true });

    if (!result.success) {
      playErrorSound();
      toast.error(t.clearError);
      return;
    }

    playSuccessSound();
    toast.success(`${t.clearSuccess} (${result.removedCount} ${t.entries})`);

    // Reload so every screen drops the data it had in memory
    setTimeout(() => {
      window.location.reload();
    }, 1000);
  };

  const handleFontChange = (fontValue) => {
    playClickSound();
    setSelectedFont(setFont(fontValue));
    toast.success(t.appearanceSaved);
  };

  const handleTextSizeChange = (direction) => {
    if ((direction < 0 && textSize <= TEXT_SIZE_MIN) || (direction > 0 && textSize >= TEXT_SIZE_MAX)) return;
    playClickSound();
    setTextSize(stepTextSize(direction));
  };

  const getRoleLabel = (role) => {
    const roles = {
      student: isAr ? 'طالب' : 'Student',
      teacher: isAr ? 'معلم' : 'Teacher',
      parent: isAr ? 'ولي أمر' : 'Parent',
      child: isAr ? 'طفل' : 'Child'
    };
    return roles[role] || role || t.notSet;
  };

  const tabPanelProps = (id) => ({
    className: 'settings-section',
    role: 'tabpanel',
    id: `ps-panel-${id}`,
    'aria-labelledby': `ps-tab-${id}`,
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    transition: { duration: 0.2 }
  });

  const joined = formatDate(userData?.createdAt);
  const isPhoto = !!profilePicture && profilePicture.startsWith('data:');
  const importIsForeign = !!pendingImport?.fileEmail &&
    pendingImport.fileEmail.toLowerCase() !== (userEmail || '').toLowerCase();

  return (
    <motion.div
      className="profile-settings-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        ref={modalRef}
        className="profile-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ps-title"
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 8, opacity: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        dir={isAr ? 'rtl' : 'ltr'}
        lang={isAr ? 'ar' : 'en'}
      >
        <div className="profile-settings-header">
          <h2 id="ps-title"><Settings size={20} strokeWidth={1.75} aria-hidden="true" />{t.title}</h2>
          <button type="button" ref={closeRef} className="close-button" onClick={onClose} aria-label={t.close}>
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="profile-settings-tabs" role="tablist" aria-label={t.dialogLabel} onKeyDown={onTabKeyDown}>
          {TABS.map(({ id, Icon, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`ps-tab-${id}`}
              ref={(el) => { tabRefs.current[id] = el; }}
              aria-selected={activeTab === id}
              aria-controls={`ps-panel-${id}`}
              tabIndex={activeTab === id ? 0 : -1}
              className={`tab-btn ${activeTab === id ? 'active' : ''}`}
              onClick={() => selectTab(id)}
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />{label}
            </button>
          ))}
        </div>

        <div className="profile-settings-content">
          {activeTab === 'profile' && (
            <motion.div {...tabPanelProps('profile')}>
              {/* Account Info */}
              <div className="account-info-section">
                <h3>{t.accountInfo}</h3>
                <dl className="info-grid">
                  <div className="info-item">
                    <dt>{t.role}</dt>
                    <dd className="info-value">{getRoleLabel(userData?.role)}</dd>
                  </div>
                  <div className="info-item">
                    <dt>{t.joinedDate}</dt>
                    <dd className="info-value">{joined || t.notSet}</dd>
                  </div>
                </dl>
              </div>

              {/* Profile Form */}
              <form
                className="form-section"
                onSubmit={(event) => { event.preventDefault(); handleSaveProfile(); }}
              >
                <div className="form-group">
                  <label htmlFor="ps-name">{t.name}</label>
                  <input
                    id="ps-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.name}
                    autoComplete="name"
                    maxLength={60}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="ps-email">{t.email}</label>
                  <input
                    id="ps-email"
                    type="email"
                    value={email}
                    disabled
                    className="disabled-input"
                    dir="ltr"
                    aria-describedby="ps-email-hint"
                  />
                  <p className="form-hint" id="ps-email-hint">{t.emailLocked}</p>
                </div>

                <div className="form-group">
                  <label htmlFor="ps-phone">{t.phone}</label>
                  <input
                    id="ps-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t.phone}
                    autoComplete="tel"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="ps-bio">{t.bio}</label>
                  <textarea
                    id="ps-bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder={t.bio}
                    rows="4"
                    maxLength={300}
                  />
                </div>

                <button type="submit" className="save-btn" disabled={loading}>
                  <Save size={18} strokeWidth={1.75} aria-hidden="true" />{t.save}
                </button>
              </form>
            </motion.div>
          )}

          {activeTab === 'security' && (
            <motion.div {...tabPanelProps('security')}>
              <h3>{t.changePassword}</h3>

              <form
                className="form-section"
                onSubmit={(event) => { event.preventDefault(); handleChangePassword(); }}
              >
                {/* Lets password managers pair the new password with the account. */}
                <input type="text" value={email} autoComplete="username" readOnly hidden />
                <div className="form-group">
                  <label htmlFor="ps-current-password">{t.currentPassword}</label>
                  <input
                    id="ps-current-password"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="ps-new-password">{t.newPassword}</label>
                  <input
                    id="ps-new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    aria-describedby="ps-password-hint"
                  />
                  <p className="form-hint" id="ps-password-hint">{t.passwordWeak}</p>
                </div>

                <div className="form-group">
                  <label htmlFor="ps-confirm-password">{t.confirmPassword}</label>
                  <input
                    id="ps-confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                </div>

                <button type="submit" className="save-btn security-btn" disabled={loading}>
                  <Lock size={18} strokeWidth={1.75} aria-hidden="true" />{t.changePassword}
                </button>
              </form>
            </motion.div>
          )}

          {activeTab === 'picture' && (
            <motion.div {...tabPanelProps('picture')}>
              <div className="picture-section">
                <div className="current-picture-display">
                  <h3>{t.currentPicture}</h3>
                  <div className="picture-preview-large">
                    {profilePicture ? (
                      isPhoto ? (
                        <img src={profilePicture} alt={t.pictureAlt} />
                      ) : (
                        <div className="emoji-avatar-large" role="img" aria-label={t.pictureAlt}>{profilePicture}</div>
                      )
                    ) : (
                      <div className="no-picture-large"><User size={48} strokeWidth={1.75} aria-hidden="true" /></div>
                    )}
                  </div>
                </div>

                <div className="picture-actions">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                    tabIndex={-1}
                    aria-hidden="true"
                  />

                  <button
                    type="button"
                    className="picture-btn upload-btn"
                    onClick={() => {
                      playClickSound();
                      fileInputRef.current?.click();
                    }}
                  >
                    <Upload size={18} strokeWidth={1.75} aria-hidden="true" />{t.uploadPhoto}
                  </button>

                  <button
                    type="button"
                    className="picture-btn avatar-btn"
                    aria-expanded={showAvatarPicker}
                    aria-controls="ps-avatar-picker"
                    onClick={() => {
                      playClickSound();
                      setShowAvatarPicker(!showAvatarPicker);
                    }}
                  >
                    <Smile size={18} strokeWidth={1.75} aria-hidden="true" />{t.chooseAvatar}
                  </button>

                  {profilePicture && (
                    <button
                      type="button"
                      className="picture-btn remove-btn"
                      onClick={handleRemovePhoto}
                    >
                      <Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />{t.removePhoto}
                    </button>
                  )}
                </div>

                {showAvatarPicker && (
                  <motion.div
                    id="ps-avatar-picker"
                    className="avatar-picker-section"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                  >
                    <h4>{t.chooseAvatar}</h4>
                    <div className="avatars-grid" role="group" aria-label={t.chooseAvatar}>
                      {DEFAULT_AVATARS.map((avatar) => (
                        <motion.button
                          type="button"
                          key={avatar}
                          className={`avatar-option ${profilePicture === avatar ? 'selected' : ''}`}
                          aria-pressed={profilePicture === avatar}
                          onClick={() => handleAvatarSelect(avatar)}
                          whileTap={{ scale: 0.97 }}
                        >
                          {avatar}
                        </motion.button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'data' && (
            <motion.div {...tabPanelProps('data')}>
              <div className="data-management-section">
                <div className="data-option-card export-card">
                  <div className="data-card-icon" aria-hidden="true"><Download size={20} strokeWidth={1.75} /></div>
                  <h3>{t.exportTitle}</h3>
                  <p className="data-card-description">{t.exportDesc}</p>
                  <button type="button" className="data-action-btn export-btn" onClick={handleExport}>
                    {t.exportButton}
                  </button>
                </div>

                <div className="data-option-card import-card">
                  <div className="data-card-icon" aria-hidden="true"><Upload size={20} strokeWidth={1.75} /></div>
                  <h3>{t.importTitle}</h3>
                  <p className="data-card-description">{t.importDesc}</p>
                  <input
                    type="file"
                    ref={dataFileInputRef}
                    accept=".json,application/json"
                    onChange={handleDataFileSelect}
                    style={{ display: 'none' }}
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    className="data-action-btn import-btn"
                    onClick={handleImportClick}
                    disabled={importing}
                  >
                    {importing ? t.importing : t.importButton}
                  </button>
                </div>

                <div className="data-option-card clear-card">
                  <div className="data-card-icon" aria-hidden="true"><Trash2 size={20} strokeWidth={1.75} /></div>
                  <h3>{t.clearTitle}</h3>
                  <p className="data-card-description danger-text">{t.clearDesc}</p>
                  <button type="button" className="data-action-btn clear-btn" onClick={handleClearData}>
                    {t.clearButton}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'appearance' && (
            <motion.div {...tabPanelProps('appearance')}>
              <div className="appearance-section">
                <h3 id="ps-font-title">{t.fontLabel}</h3>
                <div className="font-options" role="group" aria-labelledby="ps-font-title">
                  {FONTS.map((font) => (
                    <button
                      type="button"
                      key={font.value}
                      className={`font-option-btn ${selectedFont === font.value ? 'active' : ''}`}
                      aria-pressed={selectedFont === font.value}
                      onClick={() => handleFontChange(font.value)}
                    >
                      <span className="font-option-label">{isAr && font.labelAr ? font.labelAr : font.label}</span>
                      <span className="font-preview" style={{ fontFamily: font.value }} aria-hidden="true">
                        <span className="font-preview-arabic">أَبْجَد</span>
                        <span className="font-preview-english">The quick fox</span>
                      </span>
                    </button>
                  ))}
                </div>

                {/* Text Size */}
                <h3 className="appearance-subtitle" id="ps-size-title">{t.textSizeLabel}</h3>
                <div className="text-size-control" role="group" aria-labelledby="ps-size-title">
                  <button
                    type="button"
                    className="size-btn"
                    onClick={() => handleTextSizeChange(-1)}
                    aria-disabled={textSize <= TEXT_SIZE_MIN}
                    aria-label={isAr ? 'نص أصغر' : 'Smaller text'}
                  ><AArrowDown size={20} strokeWidth={1.75} aria-hidden="true" /></button>
                  <div className="size-display">
                    <span className="size-value" role="status" aria-live="polite"><bdi dir="ltr">{textSize}%</bdi></span>
                    <div className="size-bar" aria-hidden="true">
                      <div
                        className="size-bar-fill"
                        style={{ width: `${((textSize - TEXT_SIZE_MIN) / (TEXT_SIZE_MAX - TEXT_SIZE_MIN)) * 100}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="size-btn size-btn-large"
                    onClick={() => handleTextSizeChange(1)}
                    aria-disabled={textSize >= TEXT_SIZE_MAX}
                    aria-label={isAr ? 'نص أكبر' : 'Bigger text'}
                  ><AArrowUp size={20} strokeWidth={1.75} aria-hidden="true" /></button>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>

      <ConfirmDialog
        open={confirming === 'clear'}
        tone="danger"
        icon={<Trash2 size={20} strokeWidth={1.75} />}
        title={t.clearConfirmTitle}
        message={t.clearConfirmMessage}
        confirmLabel={t.clearConfirmButton}
        cancelLabel={t.cancel}
        onConfirm={runClear}
        onCancel={cancelConfirm}
        language={language}
      />
      <ConfirmDialog
        open={confirming === 'import'}
        tone="danger"
        icon={<Upload size={20} strokeWidth={1.75} />}
        title={t.importConfirmTitle}
        message={[
          importIsForeign ? t.importForeign(pendingImport.fileEmail) : null,
          t.importConfirmMessage(pendingImport?.date)
        ].filter(Boolean).join('\n')}
        confirmLabel={t.importConfirmButton}
        cancelLabel={t.cancel}
        onConfirm={runImport}
        onCancel={cancelConfirm}
        language={language}
      />
      <ConfirmDialog
        open={confirming === 'removePhoto'}
        icon={<ImageIcon size={20} strokeWidth={1.75} />}
        title={t.removeConfirmTitle}
        message={t.removeConfirmMessage}
        confirmLabel={t.removeConfirmButton}
        cancelLabel={t.cancel}
        onConfirm={confirmRemovePhoto}
        onCancel={cancelConfirm}
        language={language}
      />
    </motion.div>
  );
};

export default ProfileSettings;
