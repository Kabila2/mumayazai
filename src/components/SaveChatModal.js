// src/components/SaveChatModal.js - Save Chat Dialog
// Also used for voice conversations through SaveVoiceChatModal, which passes
// the voice store's save and tag functions.

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, LoaderCircle, CircleAlert } from 'lucide-react';
import './ChatModals.css';
import { saveChat, getAllTags } from '../utils/savedChatsUtils';

const MAX_TITLE_LENGTH = 80;
const MAX_TAG_LENGTH = 30;

/** Keeps a dialog's Tab key inside it */
const trapTab = (event) => {
  if (event.key !== 'Tab') return;
  const focusable = event.currentTarget.querySelectorAll('button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])');
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
};

const SaveChatModal = ({
  isOpen,
  onClose,
  onSave,
  messages = [],
  t = {},
  language = "en",
  reducedMotion = false,
  kind = "text",
  saveFn = saveChat,
  getTagsFn = getAllTags
}) => {
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState([]);
  const [newTag, setNewTag] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [existingTags, setExistingTags] = useState([]);
  const titleRef = useRef(null);
  const returnFocusRef = useRef(null);

  const ar = language === 'ar';
  const isVoice = kind === 'voice';
  const ids = isVoice
    ? { title: 'mz-save-voice-title', name: 'mz-save-voice-name', tag: 'mz-save-voice-tag' }
    : { title: 'mz-save-chat-title', name: 'mz-save-chat-name', tag: 'mz-save-chat-tag' };

  // Each opening starts clean, with the tags saved so far (including ones
  // added since the screen loaded), the cursor in the title, and focus
  // handed back to whatever opened the dialog when it closes.
  useEffect(() => {
    if (!isOpen) return undefined;
    returnFocusRef.current = document.activeElement;
    setExistingTags(getTagsFn() || []);
    setError('');
    const timer = setTimeout(() => titleRef.current?.focus(), 0);
    return () => {
      clearTimeout(timer);
      const back = returnFocusRef.current;
      if (back && typeof back.focus === 'function' && document.contains(back)) back.focus();
    };
  }, [isOpen, getTagsFn]);

  const close = () => {
    if (isSaving) return;
    onClose();
  };

  // Escape closes the dialog
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape' && !isSaving) {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isSaving, onClose]);

  const failMessage = isVoice
    ? (ar ? 'تعذّر حفظ المحادثة الصوتية. قد تكون مساحة التخزين ممتلئة.' : "Couldn't save the voice conversation. The device storage may be full.")
    : (ar ? 'تعذّر حفظ المحادثة. قد تكون مساحة التخزين ممتلئة.' : "Couldn't save the conversation. The device storage may be full.");

  const handleSave = () => {
    if (isSaving || messages.length === 0) return;
    setIsSaving(true);
    setError('');

    try {
      // A tag typed but not yet added is kept too
      const pending = newTag.trim().slice(0, MAX_TAG_LENGTH);
      const allTags = pending && !tags.includes(pending) ? [...tags, pending] : tags;
      const result = saveFn(messages, title.trim().slice(0, MAX_TITLE_LENGTH) || null, allTags);

      if (result.success) {
        setTitle('');
        setTags([]);
        setNewTag('');
        setIsSaving(false);
        onSave?.({
          success: true,
          chatId: result.chatId,
          title: result.title
        });
        onClose();
        return;
      }
      setError(failMessage);
    } catch (saveError) {
      console.error('Error saving chat:', saveError);
      setError(failMessage);
    }
    setIsSaving(false);
  };

  const addTag = (tagName) => {
    const trimmedTag = tagName.trim().slice(0, MAX_TAG_LENGTH);
    if (trimmedTag && !tags.includes(trimmedTag)) {
      setTags([...tags, trimmedTag]);
    }
    setNewTag('');
  };

  const removeTag = (tagToRemove) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const handleNewTagKeyDown = (e) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      addTag(newTag);
    }
  };

  const handleTitleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSave();
    }
  };

  const dateText = new Date().toLocaleDateString(ar ? 'ar-u-nu-latn' : 'en', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
  const count = messages.length;
  const countText = ar
    ? (count === 1 ? 'رسالة واحدة' : count === 2 ? 'رسالتان' : count <= 10 ? `${count} رسائل` : `${count} رسالة`)
    : `${count} ${count === 1 ? 'message' : 'messages'}`;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className={`${isVoice ? 'save-voice-chat-overlay' : 'save-chat-overlay'} mz-modal-overlay`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.15 }}
          onClick={close}
        >
          <motion.div
            className={`${isVoice ? 'save-voice-chat-modal' : 'save-chat-modal'} mz-modal`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={ids.title}
            dir={ar ? 'rtl' : 'ltr'}
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={trapTab}
          >
            <div className="mz-modal-head">
              <h2 id={ids.title} className="mz-modal-title">
                {isVoice
                  ? (ar ? 'حفظ المحادثة الصوتية' : 'Save voice conversation')
                  : (ar ? 'حفظ المحادثة' : 'Save conversation')}
              </h2>
              <button
                type="button"
                className="mz-icon-btn"
                onClick={close}
                disabled={isSaving}
                aria-label={ar ? 'إغلاق' : 'Close'}
              >
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <div className="mz-modal-info">
              <p>{countText}</p>
              <p>{dateText}</p>
            </div>

            {error && (
              <p className="mz-notice is-error" role="alert">
                <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{error}</span>
              </p>
            )}

            <div className="mz-field">
              <label className="mz-field-label" htmlFor={ids.name}>
                {ar ? 'العنوان' : 'Title'}
                <span className="mz-optional">{ar ? '(اختياري)' : '(optional)'}</span>
              </label>
              <input
                ref={titleRef}
                id={ids.name}
                className="mz-input"
                type="text"
                dir="auto"
                value={title}
                maxLength={MAX_TITLE_LENGTH}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={handleTitleKeyDown}
                placeholder={ar ? 'يُنشأ تلقائيًا إن تُرك فارغًا' : 'Made for you if left empty'}
                disabled={isSaving}
              />
            </div>

            <div className="mz-field">
              <label className="mz-field-label" htmlFor={ids.tag}>
                {ar ? 'الوسوم' : 'Tags'}
                <span className="mz-optional">{ar ? '(اختياري)' : '(optional)'}</span>
              </label>

              {tags.length > 0 && (
                <div className="mz-tags">
                  {tags.map(tag => (
                    <span key={tag} className="mz-tag">
                      <bdi>{tag}</bdi>
                      <button
                        type="button"
                        className="mz-tag-remove"
                        onClick={() => removeTag(tag)}
                        disabled={isSaving}
                        aria-label={ar ? `إزالة ${tag}` : `Remove ${tag}`}
                      >
                        <X size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="mz-row">
                <input
                  id={ids.tag}
                  className="mz-input"
                  type="text"
                  dir="auto"
                  value={newTag}
                  maxLength={MAX_TAG_LENGTH}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={handleNewTagKeyDown}
                  placeholder={ar ? 'وسم جديد' : 'New tag'}
                  disabled={isSaving}
                />
                <button
                  type="button"
                  className="mz-btn mz-btn-secondary"
                  onClick={() => addTag(newTag)}
                  disabled={!newTag.trim() || isSaving}
                >
                  <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>{ar ? 'إضافة' : 'Add'}</span>
                </button>
              </div>

              {existingTags.filter(tag => !tags.includes(tag)).length > 0 && (
                <>
                  <p className="mz-suggest-label">{ar ? 'وسوم سابقة' : 'Earlier tags'}</p>
                  <div className="mz-tags">
                    {existingTags.filter(tag => !tags.includes(tag)).slice(0, 8).map(tag => (
                      <button
                        type="button"
                        key={tag}
                        className="mz-chip-btn"
                        onClick={() => addTag(tag)}
                        disabled={isSaving}
                      >
                        <bdi>{tag}</bdi>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="mz-actions">
              <button type="button" className="mz-btn mz-btn-secondary" onClick={close} disabled={isSaving}>
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="mz-btn mz-btn-primary"
                onClick={handleSave}
                disabled={isSaving || messages.length === 0}
              >
                {isSaving && <LoaderCircle size={18} strokeWidth={1.75} className="mz-spin" aria-hidden="true" />}
                {isSaving ? (ar ? 'جارٍ الحفظ' : 'Saving') : (ar ? 'حفظ' : 'Save')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SaveChatModal;
