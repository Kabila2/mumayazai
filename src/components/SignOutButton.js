import React, { useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';
import './SignOutButton.css';

/**
 * The nav's sign-out button, with a small "Sign out?" confirmation.
 *
 * It used to sign out on the first tap. For a child, one stray tap meant
 * losing their place and needing a grown-up to type the password again, so
 * the button now asks once. "Stay" has focus, so Enter or Escape keeps the
 * learner where they are; a click outside closes it the same way.
 */
const SignOutButton = ({ language = 'en', onSignOut }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const stayRef = useRef(null);
  const triggerRef = useRef(null);
  const tr = (en, ar) => (language === 'ar' ? ar : en);

  useEffect(() => {
    if (!open) return undefined;
    stayRef.current?.focus();

    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointer = (event) => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <div className="sign-out-wrap" ref={wrapRef}>
      <button
        type="button"
        ref={triggerRef}
        className="sign-out-btn"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={tr('Sign out of account', 'تسجيل الخروج من الحساب')}
        title={tr('Sign out', 'تسجيل الخروج')}
      >
        <LogOut size={18} aria-hidden="true" />
        <span className="sign-out-label">{tr('Sign out', 'خروج')}</span>
      </button>

      {open && (
        <div
          className="sign-out-confirm"
          role="dialog"
          aria-modal="false"
          aria-labelledby="sign-out-confirm-title"
          dir={language === 'ar' ? 'rtl' : 'ltr'}
        >
          <p className="sign-out-confirm-title" id="sign-out-confirm-title">
            {tr('Sign out?', 'تسجيل الخروج؟')}
          </p>
          <p className="sign-out-confirm-text">
            {tr('Your progress is saved', 'تقدّمك محفوظ')}
          </p>
          <div className="sign-out-confirm-actions">
            <button
              type="button"
              ref={stayRef}
              className="sign-out-confirm-stay"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
            >
              {tr('Stay', 'البقاء')}
            </button>
            <button
              type="button"
              className="sign-out-confirm-go"
              onClick={() => {
                setOpen(false);
                onSignOut?.();
              }}
            >
              {tr('Sign out', 'خروج')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SignOutButton;
