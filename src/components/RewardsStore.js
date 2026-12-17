import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Lock, Check, Palette, Image, PartyPopper, CircleUser, Play } from 'lucide-react';
import StarMark from './StarMark';
import CelebrationPopup from './CelebrationPopup';
import {
  getRewardsOverview,
  selectReward,
  applyRewards
} from '../utils/rewardsStore';
import { POINTS_CHANGED_EVENT } from '../utils/leaderboardUtils';
import { arCount } from '../utils/arabicCounts';
import { playClickSound } from '../utils/soundEffects';
import './RewardsStore.css';

/**
 * What points are FOR.
 *
 * Points were previously write-only: eleven modules awarded them, three
 * leaderboards ranked them, and there was nothing a learner could ever do with
 * one. This screen is the answer — reach a total and you unlock a way to change
 * how the app looks, then pick whichever unlocked reward you like.
 *
 * Rewards unlock at a threshold and are never deducted (see rewardsStore.js for
 * why: a child who saves up for the gold theme should not drop down the
 * leaderboard for using it). So a locked row shows how many more points are
 * needed, never a "buy" button — it is a goal, not a shop.
 *
 * The previews are small drawings of the reward itself (the real background
 * pattern, the real ring), not emoji: an emoji is a different picture on every
 * device and says nothing about what the learner will actually get.
 */
const CATEGORY_ORDER = ['accent', 'background', 'celebration', 'avatarFrame'];

const RewardsStore = ({ userEmail, language = 'en', onClose }) => {
  const [overview, setOverview] = useState(() => getRewardsOverview(userEmail));
  // One short line under the total: what just happened, or why a locked
  // reward did nothing. Announced politely.
  const [note, setNote] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const closeRef = useRef(null);
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const previewingRef = useRef(previewing);
  previewingRef.current = previewing;

  const tr = (en, ar) => (language === 'ar' ? ar : en);
  const isAr = language === 'ar';

  const refresh = useCallback(() => {
    setOverview(getRewardsOverview(userEmail));
  }, [userEmail]);

  useEffect(() => {
    // Apply on open as well as refresh: if points landed elsewhere since the
    // last visit, a reward may have just become available.
    applyRewards(userEmail);
    refresh();
    window.addEventListener(POINTS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(POINTS_CHANGED_EVENT, refresh);
  }, [userEmail, refresh]);

  // A real dialog: focus in on open, Escape closes, Tab stays inside, and
  // focus returns to the tile that opened it.
  useEffect(() => {
    const opener = document.activeElement;
    const raf = requestAnimationFrame(() => closeRef.current?.focus());
    const onKey = (event) => {
      if (previewingRef.current) {
        // The preview popup is on top: Escape closes just the preview.
        if (event.key === 'Escape') setPreviewing(false);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll('button:not([disabled])')];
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

  const closePreview = useCallback(() => setPreviewing(false), []);

  const name = (item) => (isAr ? item.nameAr : item.nameEn);
  const points = (n) => (isAr ? arCount(n, 'point') : `${n} ${n === 1 ? 'point' : 'points'}`);

  const choose = (category, item) => {
    if (!item.unlocked) {
      // A locked card still answers when tapped, so it never feels broken.
      setNote(tr(
        `${name(item)} unlocks at ${item.cost} points. ${item.remaining} to go`,
        `يُفتح ${name(item)} عند ${item.cost} نقطة. بقي ${arCount(item.remaining, 'point')}`
      ));
      return;
    }
    if (item.active) return;
    playClickSound();
    selectReward(userEmail, category, item.id);
    refresh();
    setNote(tr(`${name(item)} is on`, `تم تفعيل ${name(item)}`));
  };

  // The nearest reward still locked, across every category: the one goal to
  // show at the top, with how far there is to go.
  const allItems = CATEGORY_ORDER.flatMap((key) => overview[key] || []);
  const nextReward = allItems
    .filter((item) => !item.unlocked)
    .sort((a, b) => a.cost - b.cost)[0] || null;
  const previousCost = nextReward
    ? Math.max(0, ...allItems.filter((item) => item.cost < nextReward.cost).map((item) => item.cost))
    : 0;
  const nextPercent = nextReward
    ? Math.min(100, Math.max(0, ((overview.totalPoints - previousCost) / (nextReward.cost - previousCost)) * 100))
    : 100;
  const unlockedCount = allItems.filter((item) => item.cost > 0 && item.unlocked).length;
  const paidCount = allItems.filter((item) => item.cost > 0).length;

  const renderPreview = (key, item) => {
    if (key === 'accent') {
      return <span className="rewards-swatch" style={{ background: item.swatch }} aria-hidden="true" />;
    }
    if (key === 'background') {
      return <span className={`rewards-bg-preview rewards-bg-preview--${item.id}`} aria-hidden="true" />;
    }
    if (key === 'celebration') {
      return (
        <span className={`rewards-cel-preview rewards-cel-preview--${item.id}`} aria-hidden="true">
          <StarMark size={22} />
          <i /><i /><i /><i /><i /><i />
        </span>
      );
    }
    return (
      <span
        className="rewards-frame"
        style={{ background: item.ring === 'transparent' ? 'var(--mz-surface-3)' : item.ring }}
        aria-hidden="true"
      />
    );
  };

  /** One row of choices. */
  const renderGroup = ({ key, icon, title, blurb, action = null }) => (
    <section className="rewards-group" key={key} aria-labelledby={`rewards-${key}`}>
      <div className="rewards-group-head">
        <h3 className="rewards-group-title" id={`rewards-${key}`}>
          {React.createElement(icon, { size: 18, strokeWidth: 1.75, 'aria-hidden': true })}
          {title}
        </h3>
        {action}
      </div>
      <p className="rewards-group-blurb">{blurb}</p>

      <div className="rewards-options">
        {(overview[key] || []).map((item) => (
          <button
            key={item.id}
            type="button"
            className={`rewards-option ${item.active ? 'is-active' : ''} ${item.unlocked ? '' : 'is-locked'}`}
            onClick={() => choose(key, item)}
            // aria-disabled, not disabled: a locked card can still be focused
            // and tapped, and says how far away it is.
            aria-disabled={!item.unlocked}
            aria-pressed={item.unlocked ? item.active : undefined}
            aria-label={
              item.unlocked
                ? name(item)
                : tr(
                    `${name(item)}, locked, ${item.remaining} more points needed`,
                    `${name(item)}، مقفل، يحتاج ${arCount(item.remaining, 'point')} أخرى`
                  )
            }
          >
            <span className="rewards-option-preview">{renderPreview(key, item)}</span>
            <span className="rewards-option-name">{name(item)}</span>

            {item.unlocked ? (
              item.active ? (
                <span className="rewards-option-badge">
                  <Check size={14} strokeWidth={2} aria-hidden="true" />
                  {tr('In use', 'مستخدم')}
                </span>
              ) : (
                <span className="rewards-option-ready">{tr('Ready', 'جاهز')}</span>
              )
            ) : (
              <span className="rewards-option-cost">
                <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
                <bdi>{tr(`${item.remaining} to go`, `بقي ${item.remaining}`)}</bdi>
              </span>
            )}
          </button>
        ))}
      </div>
    </section>
  );

  return (
    <motion.div
      className="rewards-store-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        ref={dialogRef}
        className="rewards-store"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rewards-store-title"
        dir={isAr ? 'rtl' : 'ltr'}
        lang={isAr ? 'ar' : 'en'}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="rewards-store-header">
          <div>
            <h2 className="rewards-store-title" id="rewards-store-title">
              {tr('Rewards', 'المكافآت')}
            </h2>
            <p className="rewards-store-subtitle">
              {tr(
                'Rewards unlock as your points grow. Nothing is spent, and they stay yours',
                'تُفتح المكافآت مع نمو نقاطك. لا تُصرف أي نقطة، وتبقى لك'
              )}
            </p>
          </div>
          <button
            type="button"
            ref={closeRef}
            className="rewards-store-close"
            onClick={onClose}
            aria-label={tr('Close rewards', 'إغلاق المكافآت')}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {/* The headline of this screen: what has been earned, and the next
            goal with how far there is to go. Earned progress, so star gold. */}
        <div className="rewards-total">
          <div className="rewards-total-row">
            <StarMark size={22} className="earned-star" />
            <span className="rewards-total-value">{overview.totalPoints}</span>
            <span className="rewards-total-label">
              {tr('points earned so far', 'نقطة مكتسبة حتى الآن')}
            </span>
            <span className="rewards-total-count">
              {tr(`${unlockedCount} of ${paidCount} unlocked`, `${unlockedCount} من ${paidCount} مفتوحة`)}
            </span>
          </div>
          {nextReward ? (
            <div className="rewards-next">
              <div className="rewards-next-text">
                <span>
                  {tr('Next: ', 'التالي: ')}
                  <strong>{name(nextReward)}</strong>
                </span>
                <span className="rewards-next-gap">
                  {tr(`${points(nextReward.remaining)} to go`, `بقي ${points(nextReward.remaining)}`)}
                </span>
              </div>
              <div
                className="rewards-next-track rewards-next-progress-track"
                role="progressbar"
                aria-label={tr(`Progress to ${name(nextReward)}`, `التقدم نحو ${name(nextReward)}`)}
                aria-valuemin={previousCost}
                aria-valuemax={nextReward.cost}
                aria-valuenow={Math.min(overview.totalPoints, nextReward.cost)}
              >
                <span className="rewards-next-progress-fill" style={{ width: `${nextPercent}%` }} />
              </div>
            </div>
          ) : (
            <p className="rewards-next rewards-next--done">
              {tr('Every reward is unlocked. Pick your favorites', 'فتحت كل المكافآت. اختر ما تحب')}
            </p>
          )}
        </div>

        <p className="rewards-note" role="status" aria-live="polite">{note}</p>

        <div className="rewards-store-body">
          {renderGroup({
            key: 'accent',
            icon: Palette,
            title: tr('App color', 'لون التطبيق'),
            blurb: tr(
              'Recolours every button, link and progress bar in the app',
              'يعيد تلوين كل زر ورابط وشريط تقدم في التطبيق'
            )
          })}

          {renderGroup({
            key: 'background',
            icon: Image,
            title: tr('Background', 'الخلفية'),
            blurb: tr(
              'A still pattern in the margins of the page. It hides itself with reduced motion, focus mode or high contrast',
              'نقش ثابت في هوامش الصفحة. يختفي تلقائيًا مع تقليل الحركة أو وضع التركيز أو التباين العالي'
            )
          })}

          {renderGroup({
            key: 'celebration',
            icon: PartyPopper,
            title: tr('Celebration style', 'نمط الاحتفال'),
            blurb: tr(
              'How big the moment is when you finish something. Calm is the default on purpose. Quiet celebrations in Comfort always wins',
              'حجم اللحظة عندما تُنهي شيئًا. الهادئ هو الافتراضي عن قصد. الاحتفالات الهادئة في إعدادات الراحة لها الأولوية دائمًا'
            ),
            action: (
              <button
                type="button"
                className="rewards-try-btn"
                onClick={() => { playClickSound(); setPreviewing(true); }}
              >
                <Play size={14} strokeWidth={2} aria-hidden="true" />
                {tr('Try it', 'جرّبه')}
              </button>
            )
          })}

          {renderGroup({
            key: 'avatarFrame',
            icon: CircleUser,
            title: tr('Avatar frame', 'إطار الصورة'),
            blurb: tr(
              'A ring around your picture in the top bar',
              'حلقة حول صورتك في الشريط العلوي'
            )
          })}
        </div>
      </motion.div>

      {/* "Try it": the real popup, in the style that is switched on now.
          It is portalled, but React still bubbles its clicks up this tree,
          so they are stopped here or a click on it would close the store. */}
      <div className="rewards-preview-host" onClick={(event) => event.stopPropagation()}>
        <CelebrationPopup
          show={previewing}
          message={tr('This is how finishing a lesson looks', 'هكذا يبدو إنهاء الدرس')}
          onClose={closePreview}
          language={language}
          userEmail={userEmail}
        />
      </div>
    </motion.div>
  );
};

export default RewardsStore;
