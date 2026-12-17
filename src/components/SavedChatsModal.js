// src/components/SavedChatsModal.js - Saved Chats Management Modal

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChartColumn, Download, Upload, FolderOpen, CornerDownRight, Pencil, Trash2, Check, CircleAlert } from 'lucide-react';
import './ChatModals.css';
import {
  getSavedChats,
  deleteSavedChat,
  updateSavedChat,
  searchSavedChats,
  getAllTags,
  exportSavedChats,
  importSavedChats,
  getChatStatistics
} from '../utils/savedChatsUtils';
import {
  getSavedVoiceChats,
  deleteSavedVoiceChat,
  updateSavedVoiceChat,
  searchSavedVoiceChats,
  getAllVoiceTags,
  exportSavedVoiceChats,
  importSavedVoiceChats,
  getVoiceChatStatistics
} from '../utils/savedVoiceChatsUtils';

// One set of functions per store, so the voice list never reads, imports
// into or reports on the text list (or the other way round)
const STORES = {
  text: {
    list: getSavedChats,
    remove: deleteSavedChat,
    update: updateSavedChat,
    search: searchSavedChats,
    tags: getAllTags,
    exportAll: exportSavedChats,
    importAll: importSavedChats,
    stats: () => {
      const s = getChatStatistics();
      return s && { chats: s.totalChats, messages: s.totalMessages, average: s.averageMessagesPerChat };
    }
  },
  voice: {
    list: getSavedVoiceChats,
    remove: deleteSavedVoiceChat,
    update: updateSavedVoiceChat,
    search: searchSavedVoiceChats,
    tags: getAllVoiceTags,
    exportAll: exportSavedVoiceChats,
    importAll: importSavedVoiceChats,
    stats: () => {
      const s = getVoiceChatStatistics();
      return s && { chats: s.totalVoiceChats, messages: s.totalVoiceMessages, average: s.averageMessagesPerVoiceChat };
    }
  }
};

/** Arabic counted nouns: 1 رسالة واحدة, 2 رسالتان, 3–10 رسائل, 11+ رسالة */
const arabicCount = (n, one, two, few, many) =>
  n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;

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

const SavedChatsModal = ({
  isOpen,
  onClose,
  onLoadChat,
  onLoadVoiceChat,
  chatType = "text", // "text" or "voice"
  t = {},
  language = "en",
  reducedMotion = false
}) => {
  const [savedChats, setSavedChats] = useState([]);
  const [filteredChats, setFilteredChats] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [allTags, setAllTags] = useState([]);
  const [editingChat, setEditingChat] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [showStats, setShowStats] = useState(false);
  const [stats, setStats] = useState(null);
  const [notice, setNotice] = useState(null);
  const searchRef = useRef(null);
  const returnFocusRef = useRef(null);

  const ar = language === 'ar';
  const isVoice = chatType === "voice";
  const store = isVoice ? STORES.voice : STORES.text;

  // Load saved chats
  const loadChats = useCallback(() => {
    try {
      const chats = store.list();
      setSavedChats(chats);
      setAllTags(store.tags());
      setStats(store.stats());
    } catch (error) {
      console.error('Error loading chats:', error);
    }
  }, [store]);

  // Each opening starts from the stored list, with the cursor in Search
  useEffect(() => {
    if (!isOpen) return undefined;
    returnFocusRef.current = document.activeElement;
    loadChats();
    setNotice(null);
    setPendingDelete(null);
    setEditingChat(null);
    const timer = setTimeout(() => searchRef.current?.focus(), 0);
    return () => {
      clearTimeout(timer);
      const back = returnFocusRef.current;
      if (back && typeof back.focus === 'function' && document.contains(back)) back.focus();
    };
  }, [isOpen, loadChats]);

  // Filter chats based on search and tag
  useEffect(() => {
    let filtered = savedChats;
    if (searchQuery.trim()) {
      filtered = store.search(searchQuery);
    }
    if (selectedTag) {
      filtered = filtered.filter(chat => chat.tags.includes(selectedTag));
    }
    setFilteredChats(filtered);
  }, [searchQuery, selectedTag, savedChats, store]);

  // A tag that no longer exists (its last chat was deleted) stops filtering
  useEffect(() => {
    if (selectedTag && !allTags.includes(selectedTag)) setSelectedTag('');
  }, [allTags, selectedTag]);

  // Escape backs out one step: a rename or delete question first, then the dialog
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      if (editingChat) setEditingChat(null);
      else if (pendingDelete) setPendingDelete(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, editingChat, pendingDelete, onClose]);

  const confirmDelete = (chatId) => {
    const result = store.remove(chatId);
    setPendingDelete(null);
    if (result.success) {
      loadChats();
      setNotice({ type: 'success', text: ar ? 'تم حذف المحادثة' : 'Conversation deleted' });
    } else {
      setNotice({ type: 'error', text: ar ? 'تعذّر حذف المحادثة. حاول مرة أخرى.' : "Couldn't delete the conversation. Try again." });
    }
  };

  const handleRenameChat = (chatId, newTitle) => {
    const title = (newTitle || '').trim().slice(0, 120);
    setEditingChat(null);
    // An empty name keeps the old one
    if (!title) return;
    const current = savedChats.find((chat) => chat.id === chatId);
    if (current && current.title === title) return;
    const result = store.update(chatId, { title });
    if (result.success) loadChats();
  };

  const handleLoadChat = (chat, mode = 'replace') => {
    // Each screen hands over the loader it has; a voice chat can open in the
    // text tutor and a text chat in the voice tutor
    const loadVoice = onLoadVoiceChat ? () => onLoadVoiceChat(chat.messages, mode) : null;
    const loadText = onLoadChat ? () => onLoadChat(chat, mode) : null;
    const load = isVoice ? (loadVoice || loadText) : (loadText || loadVoice);
    if (load) load();
    onClose();
  };

  const handleExport = () => {
    if (savedChats.length === 0) {
      setNotice({ type: 'error', text: ar ? 'لا توجد محادثات لتصديرها بعد.' : 'There are no conversations to export yet.' });
      return;
    }
    const result = store.exportAll();
    setNotice(result.success
      ? { type: 'success', text: ar ? 'تم تنزيل ملف المحادثات.' : 'The conversations file was downloaded.' }
      : { type: 'error', text: ar ? 'تعذّر التصدير. حاول مرة أخرى.' : "Couldn't export. Try again." });
  };

  const handleImport = (event) => {
    const file = event.target.files[0];
    event.target.value = ''; // so choosing the same file again still imports
    if (!file) return;
    const invalid = { type: 'error', text: ar ? 'هذا الملف ليس ملف محادثات من مميّز.' : "This file isn't a Stellar conversations file." };
    if (file.size > 5 * 1024 * 1024) {
      setNotice(invalid);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = store.importAll(String(e.target.result || ''));
      if (result.success) {
        loadChats();
        const n = result.imported;
        setNotice({
          type: 'success',
          text: n === 0
            ? (ar ? 'هذه المحادثات موجودة بالفعل.' : 'These conversations are already here.')
            : ar
              ? `تم استيراد ${arabicCount(n, 'محادثة واحدة', 'محادثتين', 'محادثات', 'محادثة')}.`
              : `Imported ${n} ${n === 1 ? 'conversation' : 'conversations'}.`
        });
      } else {
        setNotice(result.error === 'storage'
          ? { type: 'error', text: ar ? 'لا توجد مساحة كافية على هذا الجهاز للاستيراد.' : "There isn't enough space on this device to import." }
          : invalid);
      }
    };
    reader.onerror = () => setNotice(invalid);
    reader.readAsText(file);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '';
    const startOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffInDays = Math.round((startOf(new Date()) - startOf(date)) / (1000 * 60 * 60 * 24));

    if (diffInDays <= 0) return ar ? 'اليوم' : 'Today';
    if (diffInDays === 1) return ar ? 'أمس' : 'Yesterday';
    if (diffInDays < 7) {
      return ar ? (diffInDays === 2 ? 'منذ يومين' : `منذ ${diffInDays} أيام`) : `${diffInDays} days ago`;
    }
    return date.toLocaleDateString(ar ? 'ar-u-nu-latn' : 'en', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const messagesText = (n) => (ar
    ? arabicCount(n, 'رسالة واحدة', 'رسالتان', 'رسائل', 'رسالة')
    : `${n} ${n === 1 ? 'message' : 'messages'}`);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="saved-chats-overlay mz-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.15 }}
          onClick={onClose}
        >
          <motion.div
            className="saved-chats-modal mz-modal is-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mz-saved-chats-title"
            dir={ar ? 'rtl' : 'ltr'}
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={trapTab}
          >
            <div className="mz-modal-head">
              <h2 id="mz-saved-chats-title" className="mz-modal-title">
                {isVoice
                  ? (ar ? 'المحادثات الصوتية المحفوظة' : 'Saved voice chats')
                  : (ar ? 'المحادثات المحفوظة' : 'Saved chats')}
              </h2>

              <div className="mz-head-actions">
                <button
                  type="button"
                  className={`mz-icon-btn ${showStats ? 'is-on' : ''}`}
                  onClick={() => setShowStats(!showStats)}
                  aria-pressed={showStats}
                  aria-label={ar ? 'الإحصاءات' : 'Statistics'}
                  title={ar ? 'الإحصاءات' : 'Statistics'}
                >
                  <ChartColumn size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="mz-icon-btn"
                  onClick={handleExport}
                  aria-label={ar ? 'تصدير المحادثات إلى ملف' : 'Export conversations to a file'}
                  title={ar ? 'تصدير' : 'Export'}
                >
                  <Download size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <label className="mz-icon-btn" title={ar ? 'استيراد' : 'Import'}>
                  <Upload size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span className="mz-visually-hidden">{ar ? 'استيراد المحادثات من ملف' : 'Import conversations from a file'}</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImport}
                    className="mz-visually-hidden"
                  />
                </label>
                <button
                  type="button"
                  className="mz-icon-btn"
                  onClick={onClose}
                  aria-label={ar ? 'إغلاق' : 'Close'}
                >
                  <X size={20} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>

            {notice && (
              <p className={`mz-notice is-${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
                {notice.type === 'error'
                  ? <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />
                  : <Check size={18} strokeWidth={1.75} aria-hidden="true" />}
                <span>{notice.text}</span>
                <button
                  type="button"
                  className="mz-notice-close"
                  onClick={() => setNotice(null)}
                  aria-label={ar ? 'إغلاق الرسالة' : 'Dismiss'}
                >
                  <X size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </p>
            )}

            {showStats && stats && (
              <div className="mz-stats">
                <div>
                  <div className="mz-stat-value">{stats.chats}</div>
                  <div className="mz-stat-label">{ar ? 'المحادثات' : 'Chats'}</div>
                </div>
                <div>
                  <div className="mz-stat-value">{stats.messages}</div>
                  <div className="mz-stat-label">{ar ? 'الرسائل' : 'Messages'}</div>
                </div>
                <div>
                  <div className="mz-stat-value">{stats.average}</div>
                  <div className="mz-stat-label">{ar ? 'متوسط الرسائل لكل محادثة' : 'Messages per chat'}</div>
                </div>
              </div>
            )}

            <div className="mz-filters">
              <input
                ref={searchRef}
                type="search"
                className="mz-input"
                dir="auto"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={ar ? 'بحث' : 'Search'}
                aria-label={ar ? 'بحث في المحادثات' : 'Search chats'}
              />
              {allTags.length > 0 && (
                <select
                  className="mz-select"
                  value={selectedTag}
                  onChange={(e) => setSelectedTag(e.target.value)}
                  aria-label={ar ? 'تصفية حسب الوسم' : 'Filter by tag'}
                >
                  <option value="">{ar ? 'كل الوسوم' : 'All tags'}</option>
                  {allTags.map(tag => (
                    <option key={tag} value={tag}>{tag}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="mz-list">
              {filteredChats.length === 0 ? (
                <div className="mz-empty">
                  {searchQuery || selectedTag
                    ? (ar ? 'لا توجد محادثات مطابقة' : 'No matching chats')
                    : isVoice
                      ? (ar ? 'لا توجد محادثات صوتية محفوظة بعد. احفظ محادثة صوتية بزر «حفظ» لتجدها هنا.' : 'No saved voice chats yet. Use Save in the voice tutor to keep one here.')
                      : (ar ? 'لا توجد محادثات محفوظة بعد. احفظ محادثة بزر «حفظ» لتجدها هنا.' : 'No saved chats yet. Use Save in the tutor to keep a conversation here.')}
                </div>
              ) : (
                filteredChats.map((chat) => (
                  <div key={chat.id} className="saved-chat-item">
                    {editingChat === chat.id ? (
                      <input
                        type="text"
                        className="mz-input"
                        dir="auto"
                        defaultValue={chat.title}
                        maxLength={120}
                        onBlur={(e) => handleRenameChat(chat.id, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={ar ? 'عنوان المحادثة' : 'Chat title'}
                        autoFocus
                      />
                    ) : (
                      <h3 className="mz-item-title"><bdi>{chat.title || (ar ? 'محادثة بلا عنوان' : 'Untitled conversation')}</bdi></h3>
                    )}

                    {chat.summary && <p className="mz-item-summary" dir="auto">{chat.summary}</p>}

                    <div className="mz-item-meta">
                      <span>
                        {messagesText(chat.messageCount)} · {formatDate(chat.createdAt)}
                      </span>
                      {chat.tags.slice(0, 3).map(tag => (
                        <span key={tag} className="mz-tag is-static"><bdi>{tag}</bdi></span>
                      ))}
                    </div>

                    <div className="mz-item-actions">
                      {pendingDelete === chat.id ? (
                        <div className="mz-inline-confirm" role="group" aria-label={ar ? 'تأكيد الحذف' : 'Confirm delete'}>
                          <span>{ar ? 'حذف هذه المحادثة؟' : 'Delete this conversation?'}</span>
                          <button
                            type="button"
                            className="mz-btn mz-btn-secondary is-small"
                            onClick={() => setPendingDelete(null)}
                            autoFocus
                          >
                            {ar ? 'إلغاء' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            className="mz-btn mz-btn-danger is-small"
                            onClick={() => confirmDelete(chat.id)}
                          >
                            <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                            <span>{ar ? 'حذف' : 'Delete'}</span>
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="mz-btn mz-btn-primary is-small"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLoadChat(chat, 'replace');
                            }}
                            title={ar ? 'فتح (تستبدل المحادثة الحالية)' : 'Open (replaces the current chat)'}
                          >
                            <FolderOpen size={16} strokeWidth={1.75} aria-hidden="true" />
                            <span>{ar ? 'فتح' : 'Open'}</span>
                          </button>
                          <button
                            type="button"
                            className="mz-btn mz-btn-secondary is-small"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleLoadChat(chat, 'continue');
                            }}
                            title={ar ? 'متابعة (تُضاف إلى المحادثة الحالية)' : 'Continue (adds to the current chat)'}
                          >
                            <CornerDownRight size={16} strokeWidth={1.75} className="mz-icon-dir" aria-hidden="true" />
                            <span>{ar ? 'متابعة' : 'Continue'}</span>
                          </button>
                          <button
                            type="button"
                            className="mz-icon-btn mz-push"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPendingDelete(null);
                              setEditingChat(chat.id);
                            }}
                            aria-label={ar ? `إعادة تسمية ${chat.title}` : `Rename ${chat.title}`}
                            title={ar ? 'إعادة تسمية' : 'Rename'}
                          >
                            <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="mz-icon-btn is-danger"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingChat(null);
                              setPendingDelete(chat.id);
                            }}
                            aria-label={ar ? `حذف ${chat.title}` : `Delete ${chat.title}`}
                            title={ar ? 'حذف' : 'Delete'}
                          >
                            <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SavedChatsModal;
