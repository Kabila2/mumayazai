import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Compass, X, ListChecks, MessageSquareText, Mic, ChevronRight, ChevronLeft, User, LogOut } from "lucide-react";
import DailyTasksModal from './DailyTasksModal';
import SavedChatsModal from './SavedChatsModal';
import ConfirmDialog from './ConfirmDialog';
import "./ExploreModal.css";

const EASE = [0.22, 1, 0.36, 1];

export default function ExploreModal({ isOpen, onClose, currentUserEmail, t, language, onSignOut, onLoadVoiceChat, onLoadChat }) {
  const [activeModal, setActiveModal] = useState(null);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);

  // Anything that is not Arabic is English (an undefined language used to
  // fall through to the Arabic strings).
  const en = language !== 'ar';
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const Chevron = en ? ChevronRight : ChevronLeft;

  // No leaderboard card here: the leaderboard lives on the platform home
  // page (HomeLeaderboard), and the chat/voice Explore menu is for things
  // specific to the conversation screens.
  const exploreItems = [
    {
      id: 'tasks',
      title: en ? 'Daily tasks' : 'المهام اليومية',
      description: en ? 'Complete challenges and earn points' : 'أكمل التحديات واكسب النقاط',
      Icon: ListChecks
    },
    {
      id: 'savedChats',
      title: en ? 'Saved chats' : 'المحادثات المحفوظة',
      description: en ? 'Your saved text conversations' : 'محادثاتك النصية المحفوظة',
      Icon: MessageSquareText
    },
    {
      id: 'savedVoiceChats',
      title: en ? 'Saved voice chats' : 'المحادثات الصوتية المحفوظة',
      description: en ? 'Your saved voice conversations' : 'محادثاتك الصوتية المحفوظة',
      Icon: Mic
    }
  ];

  // One short fade and rise. The old modal flew in through a 3D tumble with
  // blur and overshoot, which is the opposite of what these learners need.
  const fadeRise = {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: 8 },
    transition: { duration: 0.24, ease: EASE }
  };

  const handleItemClick = (itemId) => {
    setActiveModal(itemId);
  };

  const handleModalClose = () => {
    setActiveModal(null);
  };

  const handleSignOutClick = () => {
    setShowSignOutConfirm(true);
  };

  const handleSignOutConfirm = () => {
    if (onSignOut) {
      onSignOut();
    }
    setShowSignOutConfirm(false);
    onClose();
  };

  const handleSignOutCancel = () => {
    setShowSignOutConfirm(false);
  };

  // Escape closes the menu (a sub-list or the sign-out question handles its
  // own Escape first), and focus moves into it on open and back out after.
  const mainOpen = isOpen && !activeModal && !showSignOutConfirm;
  useEffect(() => {
    if (!mainOpen) return undefined;
    const opener = document.activeElement;
    const raf = requestAnimationFrame(() => closeRef.current?.focus());
    const onKey = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      if (opener && typeof opener.focus === 'function' && document.contains(opener) && !opener.closest?.('.explore-modal')) opener.focus();
    };
  }, [mainOpen]);

  if (!isOpen) return null;

  return (
    <>
      {/* Main Explore modal, hidden while a sub-modal is open */}
      <AnimatePresence mode="wait">
        {!activeModal && isOpen && (
          <motion.div
            className="explore-overlay"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <motion.div
              className="explore-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="explore-title"
              dir={en ? 'ltr' : 'rtl'}
              onClick={(e) => e.stopPropagation()}
              {...fadeRise}
            >
              <div className="explore-header">
                <div className="explore-title">
                  <span className="explore-icon" aria-hidden="true">
                    <Compass size={20} strokeWidth={1.75} />
                  </span>
                  <h2 id="explore-title">{en ? 'Explore' : 'استكشف'}</h2>
                </div>
                <button type="button" ref={closeRef} className="explore-close" onClick={onClose} aria-label={en ? 'Close' : 'إغلاق'}>
                  <X size={20} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              <div className="explore-content">
                <p className="explore-subtitle">
                  {en
                    ? 'Your tasks and saved conversations'
                    : 'مهامك ومحادثاتك المحفوظة'}
                </p>

                <div className="explore-grid">
                  {exploreItems.map((item) => (
                    <motion.button
                      type="button"
                      key={item.id}
                      className="explore-item"
                      onClick={() => handleItemClick(item.id)}
                      whileTap={{ scale: 0.98 }}
                    >
                      <span className="explore-item-icon" aria-hidden="true">
                        <item.Icon size={20} strokeWidth={1.75} />
                      </span>
                      <span className="explore-item-content">
                        <span className="explore-item-title">{item.title}</span>
                        <span className="explore-item-description">{item.description}</span>
                      </span>
                      <span className="explore-item-arrow" aria-hidden="true">
                        <Chevron size={18} strokeWidth={1.75} />
                      </span>
                    </motion.button>
                  ))}
                </div>

                <div className="explore-footer">
                  <div className="user-info">
                    {currentUserEmail && (
                      <div className="current-user">
                        <User size={16} strokeWidth={1.75} aria-hidden="true" />
                        <bdi className="user-email">{currentUserEmail}</bdi>
                      </div>
                    )}
                  </div>
                  <div className="explore-actions">
                    <motion.button
                      type="button"
                      className="sign-out-button"
                      onClick={handleSignOutClick}
                      whileTap={{ scale: 0.97 }}
                    >
                      <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                      <span>{en ? 'Sign out' : 'تسجيل الخروج'}</span>
                    </motion.button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sub-modals */}
      <DailyTasksModal
        isOpen={activeModal === 'tasks'}
        onClose={handleModalClose}
        userEmail={currentUserEmail}
        t={t}
        language={language}
      />

      <SavedChatsModal
        isOpen={activeModal === 'savedChats'}
        onClose={handleModalClose}
        t={t}
        language={language}
        chatType="text"
        // FIX: without this handler the Load and Continue buttons of a
        // saved text chat closed the list and loaded nothing
        onLoadChat={onLoadChat}
      />

      <SavedChatsModal
        isOpen={activeModal === 'savedVoiceChats'}
        onClose={handleModalClose}
        t={t}
        language={language}
        chatType="voice"
        onLoadVoiceChat={onLoadVoiceChat}
      />

      {/* Sign-out confirmation: the shared in-app dialog (Cancel focused
          first, Escape cancels, focus returns to the menu). */}
      <ConfirmDialog
        open={showSignOutConfirm}
        icon={<LogOut size={20} strokeWidth={1.75} />}
        title={en ? 'Sign out?' : 'تسجيل الخروج؟'}
        message={en
          ? 'Your progress is saved. You will need your email and password to sign in again.'
          : 'تقدّمك محفوظ. ستحتاج إلى بريدك الإلكتروني وكلمة المرور لتسجيل الدخول مرة أخرى.'}
        confirmLabel={en ? 'Sign out' : 'تسجيل الخروج'}
        cancelLabel={en ? 'Stay' : 'البقاء'}
        onConfirm={handleSignOutConfirm}
        onCancel={handleSignOutCancel}
        language={en ? 'en' : 'ar'}
      />
    </>
  );
}
