import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import './ConfirmDialog.css';

/**
 * One in-app "are you sure?" for every destructive action in the learner's
 * settings: deleting data, replacing it from a file, removing a photo,
 * signing out.
 *
 * These used to be `window.prompt("Type DELETE")` / `window.confirm()`: a
 * grey browser box, always in English, that a child cannot read and a screen
 * reader announces out of context. This is the app's own dialog, in the
 * learner's language, with the safe choice focused first so a stray Enter
 * never destroys anything.
 *
 * Keyboard: focus starts on Cancel, Tab stays inside the two buttons, Escape
 * cancels, and focus goes back to whatever opened it.
 */
const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  icon = null,
  tone = 'default', // 'default' | 'danger'
  language = 'en'
}) => {
  const titleId = useId();
  const messageId = useId();
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const returnFocusRef = useRef(null);
  // Kept in a ref so a parent passing a fresh arrow function on every render
  // does not re-run the open effect (which would steal focus back to Cancel).
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    if (!open) return undefined;
    returnFocusRef.current = document.activeElement;
    // After the enter animation has started, so the element is focusable.
    const raf = requestAnimationFrame(() => cancelRef.current?.focus());

    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancelRef.current?.();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const buttons = [...dialogRef.current.querySelectorAll('button:not([disabled])')];
      if (!buttons.length) return;
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    // Capture phase, so an Escape here does not also close the panel behind.
    document.addEventListener('keydown', onKey, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey, true);
      const target = returnFocusRef.current;
      if (target && typeof target.focus === 'function' && document.contains(target)) {
        target.focus();
      }
    };
  }, [open]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="mz-confirm-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onCancel}
        >
          <motion.div
            ref={dialogRef}
            className={`mz-confirm mz-confirm--${tone}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={message ? messageId : undefined}
            dir={language === 'ar' ? 'rtl' : 'ltr'}
            lang={language === 'ar' ? 'ar' : 'en'}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mz-confirm-head">
              {icon && <span className="mz-confirm-icon" aria-hidden="true">{icon}</span>}
              <h2 className="mz-confirm-title" id={titleId}>{title}</h2>
            </div>
            {message && <p className="mz-confirm-message" id={messageId}>{message}</p>}
            <div className="mz-confirm-actions">
              <button
                type="button"
                ref={cancelRef}
                className="mz-confirm-btn mz-confirm-btn--cancel"
                onClick={onCancel}
              >
                {cancelLabel || (language === 'ar' ? 'إلغاء' : 'Cancel')}
              </button>
              <button
                type="button"
                className="mz-confirm-btn mz-confirm-btn--confirm"
                onClick={onConfirm}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default ConfirmDialog;
